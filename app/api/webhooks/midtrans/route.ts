import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { verifyMidtransSignature } from "@/src/lib/midtrans"
import { settleTenantPaymentByOrderId } from "@/src/lib/payment-settlement"
import { ensureKostSubscription } from "@/src/lib/subscription"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    console.log("[MIDTRANS WEBHOOK RECEIVED]:", body)

    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      payment_type,
      settlement_time,
    } = body

    if (!order_id) {
      return NextResponse.json({ error: "Missing order_id" }, { status: 400 })
    }

    // Verifikasi SHA-512 Signature Key dari Midtrans
    if (signature_key && status_code && gross_amount) {
      const isValid = verifyMidtransSignature(
        String(order_id),
        String(status_code),
        String(gross_amount),
        String(signature_key)
      )
      if (!isValid) {
        console.warn("[MIDTRANS WEBHOOK] Signature key tidak cocok!")
        return NextResponse.json({ error: "Invalid signature_key" }, { status: 401 })
      }
    }

    const isSettled =
      transaction_status === "settlement" ||
      (transaction_status === "capture" && (!fraud_status || fraud_status === "accept"))

    if (!isSettled) {
      return NextResponse.json(
        { message: `Ignored transaction_status: ${transaction_status}` },
        { status: 200 }
      )
    }

    const cleanOrderId = String(order_id).trim()

    // 1. Jika Order ID adalah Pembayaran Langganan SaaS Kost
    // Format ringkas: SUB-<8 char kostId>-<8 char planId>-<1M|3M|6M|12M>-<tsBase36>
    if (cleanOrderId.startsWith("SUB-") || cleanOrderId.startsWith("SUB__")) {
      let kostId: string | undefined
      let planId: string | undefined
      let durationDays = 30

      const mapCycleToDays = (code?: string) => {
        if (code === "12M" || code === "Y" || code === "yearly") return 365
        if (code === "6M" || code === "semiannual") return 180
        if (code === "3M" || code === "quarterly") return 90
        return 30
      }

      if (cleanOrderId.startsWith("SUB-")) {
        const parts = cleanOrderId.split("-")
        const kostPrefix = parts[1]?.toLowerCase()
        const planPrefix = parts[2]?.toLowerCase()
        durationDays = mapCycleToDays(parts[3])

        if (kostPrefix && planPrefix) {
          const [matchedKost, matchedPlan] = await Promise.all([
            prisma.kost.findFirst({
              where: { id: { startsWith: kostPrefix } },
              select: { id: true },
            }),
            prisma.subscriptionPlan.findFirst({
              where: { id: { startsWith: planPrefix } },
              select: { id: true },
            }),
          ])
          kostId = matchedKost?.id
          planId = matchedPlan?.id
        }
      } else {
        const parts = cleanOrderId.split("__")
        kostId = parts[1]
        planId = parts[2]
        durationDays = mapCycleToDays(parts[3])
      }

      if (kostId && planId) {
        const currentSub = await ensureKostSubscription(kostId)
        const now = new Date()
        const baseDate =
          currentSub.status === "ACTIVE" &&
          currentSub.planId === planId &&
          currentSub.currentPeriodEnd &&
          new Date(currentSub.currentPeriodEnd) > now
            ? new Date(currentSub.currentPeriodEnd)
            : now
        const newPeriodEnd = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000)

        await prisma.kostSubscription.update({
          where: { id: currentSub.id },
          data: {
            planId,
            status: "ACTIVE",
            startedAt: now,
            currentPeriodEnd: newPeriodEnd,
          },
        })

        return NextResponse.json({
          success: true,
          message: "Langganan SaaS berhasil diaktifkan via Midtrans",
          orderId: cleanOrderId,
        })
      }
    }

    // 2. Pembayaran Tagihan Sewa Kamar Penghuni
    const formattedType = payment_type
      ? String(payment_type).replace(/_/g, " ").toUpperCase()
      : "ONLINE"
    const methodLabel = `Midtrans (${formattedType})`
    const settledAt = settlement_time ? new Date(settlement_time) : new Date()

    const result = await settleTenantPaymentByOrderId(
      cleanOrderId,
      methodLabel,
      settledAt,
      Number(gross_amount) || undefined
    )
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 })
    }

    revalidatePath("/")
    revalidatePath("/dashboard/promosi")
    revalidatePath("/dashboard/kamar")
    revalidatePath("/dashboard/reservasi")
    revalidatePath("/iklan", "layout")

    return NextResponse.json({
      success: true,
      message: "Transaksi Midtrans berhasil diselesaikan",
      paymentId: result.paymentId,
    })
  } catch (err: any) {
    console.error("[MIDTRANS WEBHOOK ERROR]:", err)
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    )
  }
}
