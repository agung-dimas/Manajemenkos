"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import {
  createMidtransSnapTransaction,
  checkMidtransTransactionStatus,
  getMidtransConfig,
  type CreateMidtransSnapResult,
} from "@/src/lib/midtrans"
import { settleTenantPaymentByOrderId } from "@/src/lib/payment-settlement"
import { verifyTenantSession } from "@/src/lib/tenant-auth"
import { getPeriodLabel } from "@/src/lib/period"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import {
  getPlanCyclePricing,
  type SubscriptionBillingCycle,
} from "@/src/lib/subscription-features"

const MAX_MONTHS = 12

/**
 * Memulai checkout pembayaran tagihan sewa kamar penghuni menggunakan Midtrans Snap
 */
export async function createMidtransPaymentCheckout(
  paymentId: string,
  months?: number
): Promise<CreateMidtransSnapResult> {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        tenant: {
          include: {
            room: {
              include: { kost: true },
            },
          },
        },
      },
    })

    if (!payment) {
      return { success: false, error: "Tagihan tidak ditemukan." }
    }

    if (payment.status === "LUNAS") {
      return { success: false, error: "Tagihan ini sudah lunas." }
    }

    let activePayment = payment

    // Jika penghuni memilih jumlah bulan sendiri saat checkout
    if (months !== undefined) {
      const cookieStore = await cookies()
      const sessionTenantId = verifyTenantSession(cookieStore.get("tenant_session")?.value)
      if (!sessionTenantId || sessionTenantId !== payment.tenantId) {
        return { success: false, error: "Sesi tidak valid. Silakan login ulang." }
      }

      const requestedMonths = Math.floor(Number(months))
      if (
        !Number.isFinite(requestedMonths) ||
        requestedMonths < 1 ||
        requestedMonths > MAX_MONTHS
      ) {
        return {
          success: false,
          error: `Jumlah bulan harus antara 1 sampai ${MAX_MONTHS}.`,
        }
      }

      const currentMonths = payment.durationMonth || 1
      if (requestedMonths !== currentMonths) {
        if ((payment.paidAmount || 0) > 0) {
          return {
            success: false,
            error:
              "Tagihan ini sudah memiliki cicilan masuk, jumlah bulan tidak dapat diubah.",
          }
        }

        const joinDay = new Date(payment.tenant.joinDate).getDate() || 1
        const newAmount = (payment.tenant.room?.price || payment.amount) * requestedMonths
        const newPeriodLabel = getPeriodLabel(
          payment.month,
          payment.year,
          requestedMonths,
          joinDay
        )

        const randomString = Math.random().toString(36).substring(2, 6).toUpperCase()
        const monthStr = payment.month.toString().padStart(2, "0")
        const newInvoiceNumber = `INV-${payment.year}${monthStr}-${randomString}`

        activePayment = await prisma.payment.update({
          where: { id: payment.id },
          data: {
            durationMonth: requestedMonths,
            amount: newAmount,
            periodLabel: newPeriodLabel,
            invoiceNumber: newInvoiceNumber,
            invoiceUrl: null,
          },
          include: {
            tenant: {
              include: {
                room: {
                  include: { kost: true },
                },
              },
            },
          },
        })
      }
    }

    const remainingAmount = Math.max(
      0,
      activePayment.amount - (activePayment.paidAmount || 0)
    )

    if (remainingAmount <= 0) {
      return { success: false, error: "Tidak ada sisa tagihan yang harus dibayar." }
    }

    const baseInvoice =
      activePayment.invoiceNumber ||
      `BILL-${activePayment.id.substring(0, 8).toUpperCase()}`

    if (!activePayment.invoiceNumber) {
      await prisma.payment.update({
        where: { id: activePayment.id },
        data: { invoiceNumber: baseInvoice },
      })
    }

    // Gunakan format Order ID ringkas (maksimal 50 karakter di Midtrans):
    // PAY-<8 karakter pertama UUID payment>-<timestamp base36> (~21 karakter)
    const shortPayPrefix = activePayment.id.substring(0, 8).toUpperCase()
    const tsBase36 = Date.now().toString(36).toUpperCase()
    const uniqueOrderId = `PAY-${shortPayPrefix}-${tsBase36}`
    const kostName = activePayment.tenant.room?.kost?.name || "Kost"
    const roomNum = activePayment.tenant.room?.number || "-"

    const res = await createMidtransSnapTransaction({
      orderId: uniqueOrderId,
      amount: remainingAmount,
      customer: {
        first_name: activePayment.tenant.name,
        email: activePayment.tenant.email || undefined,
        phone: activePayment.tenant.phone,
      },
      items: [
        {
          id: `ROOM-${roomNum}`,
          name: `Sewa Kamar ${roomNum} (${kostName})`,
          price: remainingAmount,
          quantity: 1,
        },
      ],
    })

    return res
  } catch (err: any) {
    console.error("[createMidtransPaymentCheckout] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal memulai pembayaran Midtrans.",
    }
  }
}

/**
 * Konfirmasi langsung setelah pembayaran Midtrans Snap selesai (onSuccess callback atau Simulasi)
 */
export async function confirmMidtransPaymentAction(
  paymentId: string,
  orderId: string,
  paymentType?: string
) {
  try {
    const statusCheck = await checkMidtransTransactionStatus(orderId)
    if (!statusCheck.isSettled) {
      return {
        success: false,
        error: `Transaksi belum berstatus lunas di Midtrans (status: ${statusCheck.status}).`,
      }
    }

    const rawType = paymentType || statusCheck.paymentType || "ONLINE"
    const methodLabel = `Midtrans (${String(rawType).replace(/_/g, " ").toUpperCase()})`

    const settled = await settleTenantPaymentByOrderId(orderId || paymentId, methodLabel)
    if (!settled.success) {
      // Fallback pakai paymentId langsung
      await settleTenantPaymentByOrderId(paymentId, methodLabel)
    }

    revalidatePath("/tenant/dashboard")
    revalidatePath("/dashboard/pembayaran")
    revalidatePath("/dashboard/pencairan")
    revalidatePath("/dashboard")

    return {
      success: true,
      message: "Pembayaran via Midtrans berhasil dikonfirmasi dan kuitansi resmi telah diterbitkan!",
    }
  } catch (err: any) {
    console.error("[confirmMidtransPaymentAction] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal mengonfirmasi status pembayaran Midtrans.",
    }
  }
}

/**
 * Memulai checkout Midtrans Snap untuk pembayaran / perpanjangan Paket Langganan SaaS Pemilik Kost
 */
export async function createMidtransSubscriptionCheckout(
  planId: string,
  billingCycle: SubscriptionBillingCycle
): Promise<CreateMidtransSnapResult & { planName?: string; price?: number }> {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) {
      return { success: false, error: "Sesi pengelola kost tidak ditemukan." }
    }

    const targetPlan = await prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    })

    if (!targetPlan) {
      return { success: false, error: "Paket langganan tidak ditemukan." }
    }

    const pricing = getPlanCyclePricing(targetPlan, billingCycle)
    const price = pricing.price

    if (price <= 0) {
      return { success: false, error: "Paket Gratis tidak memerlukan pembayaran gateway." }
    }

    // Format Order ID ringkas di bawah batas 50 karakter Midtrans (~33 karakter):
    // SUB-<8 char kostId>-<8 char planId>-<1M|3M|6M|12M>-<timestamp base36>
    const shortKostId = userWithKost.kost.id.substring(0, 8)
    const shortPlanId = targetPlan.id.substring(0, 8)
    const cycleCode = pricing.shortCode
    const tsBase36 = Date.now().toString(36).toUpperCase()
    const orderId = `SUB-${shortKostId}-${shortPlanId}-${cycleCode}-${tsBase36}`

    const snapRes = await createMidtransSnapTransaction({
      orderId,
      amount: price,
      customer: {
        first_name: userWithKost.name,
        email: userWithKost.email,
        phone: userWithKost.kost.phone,
      },
      items: [
        {
          id: `PLAN-${targetPlan.name.toUpperCase()}-${cycleCode}`,
          name: `Paket ${targetPlan.name} NgekostHub (${pricing.periodDesc})`,
          price,
          quantity: 1,
        },
      ],
    })

    return {
      ...snapRes,
      planName: targetPlan.name,
      price,
    }
  } catch (err: any) {
    console.error("[createMidtransSubscriptionCheckout] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal membuat transaksi Midtrans untuk langganan.",
    }
  }
}

export async function getMidtransStatusAction() {
  const cfg = getMidtransConfig()
  return {
    configured: cfg.isConfigured,
    isProduction: cfg.isProduction,
    mode: !cfg.isConfigured
      ? "SIMULATED"
      : cfg.isProduction
      ? "PRODUCTION"
      : "SANDBOX",
    hasClientKey: Boolean(cfg.clientKey),
  }
}
