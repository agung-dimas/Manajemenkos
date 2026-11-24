"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { verifyTenantSession } from "@/src/lib/tenant-auth"
import {
  createMidtransSnapTransaction,
  checkMidtransTransactionStatus,
  type CreateMidtransSnapResult,
} from "@/src/lib/midtrans"
import { settleTenantPaymentByOrderId } from "@/src/lib/payment-settlement"
import { getPeriodLabel } from "@/src/lib/period"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import {
  PLATFORM_PROMO_FEE_PERCENT,
  RESERVATION_GUARANTEE_AMOUNT,
  calculateBookingBreakdown,
  calculateGuaranteeCancellationRefund,
  evaluateReservationFundStatus,
  validateReservationMoveInDate,
} from "@/src/lib/booking-policy"
import {
  notifySuperAdmins,
  notifyTenant,
  notifyUser,
} from "@/src/lib/notifications"
import { ensureStorageBuckets } from "@/src/lib/storage-setup"
import { saveRefundExecutionMeta } from "@/src/lib/refund-proof"

function formatRupiahText(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0)
}

export async function getLoggedInTenantProfile() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("tenant_session")?.value
    const tenantId = verifyTenantSession(token)
    if (!tenantId) return null

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        nik: true,
        gender: true,
        address: true,
        roomId: true,
      },
    })
    return tenant
  } catch {
    return null
  }
}

export interface CreateBookingCheckoutInput {
  listingId: string
  durationMonths: 1 | 3 | 6 | 12
  moveInDate: string
  paymentOption: "DP" | "FULL"
  agreedToTerms: boolean
}

export interface CreateBookingCheckoutResult extends CreateMidtransSnapResult {
  requiresLogin?: boolean
  paymentId?: string
  totalRentAmount?: number
  dpRentAmount?: number
  guaranteeAmount?: number
  payNowAmount?: number
  remainingAfterDp?: number
  platformFee?: number
  ownerNetAmount?: number
}

export async function createPromotionBookingCheckout(
  input: CreateBookingCheckoutInput
): Promise<CreateBookingCheckoutResult> {
  try {
    const tenant = await getLoggedInTenantProfile()
    if (!tenant) {
      return {
        success: false,
        requiresLogin: true,
        error: "Silakan Masuk atau Daftar Akun Penyewa terlebih dahulu untuk mengajukan sewa.",
      }
    }

    if (!input.agreedToTerms) {
      return {
        success: false,
        error:
          "Mohon centang persetujuan Ketentuan Pengajuan Sewa, DP & Kebijakan Refund terlebih dahulu.",
      }
    }

    const listing = await prisma.kostListing.findUnique({
      where: { id: input.listingId },
      include: {
        room: true,
        kost: {
          include: {
            rooms: {
              where: { status: "KOSONG" },
              orderBy: { number: "asc" },
            },
          },
        },
      },
    })

    if (!listing || !listing.kost) {
      return { success: false, error: "Iklan kamar tidak ditemukan." }
    }

    if (!listing.kost.isActive || listing.status !== "ACTIVE") {
      return {
        success: false,
        error: "Maaf, iklan kamar atau lokasi kost ini sedang tidak aktif menerima reservasi.",
      }
    }

    const targetRoom = listing.room || listing.kost.rooms[0]
    if (!targetRoom) {
      return {
        success: false,
        error: "Maaf, saat ini tidak ada kamar kosong yang tersedia pada iklan ini.",
      }
    }

    if (targetRoom.status !== "KOSONG" && tenant.roomId !== targetRoom.id) {
      return {
        success: false,
        error: "Maaf, kamar ini baru saja dipesan oleh penyewa lain.",
      }
    }

    // Validasi batas tanggal masuk maksimal 1 bulan (30 hari) dari hari ini
    const dateCheck = validateReservationMoveInDate(input.moveInDate)
    if (!dateCheck.valid) {
      return {
        success: false,
        error: dateCheck.error,
      }
    }

    // Hitung tarif sesuai durasi sewa (1, 3, 6, 12 bulan)
    let rentSubtotal = listing.pricePerMonth * input.durationMonths
    if (input.durationMonths === 3 && listing.pricePer3Month) {
      rentSubtotal = listing.pricePer3Month
    } else if (input.durationMonths === 6 && listing.pricePer6Month) {
      rentSubtotal = listing.pricePer6Month
    } else if (input.durationMonths === 12 && listing.pricePerYear) {
      rentSubtotal = listing.pricePerYear
    }

    const totalRentAmount = Math.round(rentSubtotal)
    const breakdown = calculateBookingBreakdown(totalRentAmount, input.paymentOption)

    const moveDateObj = dateCheck.moveDateObj
    const [yearPart, monthPart, dayPart] = input.moveInDate.trim().split("-").map(Number)
    const startMonth = monthPart || moveDateObj.getMonth() + 1
    const startYear = yearPart || moveDateObj.getFullYear()
    const joinDay = dayPart || moveDateObj.getDate() || 1
    const periodLabel = getPeriodLabel(
      startMonth,
      startYear,
      input.durationMonths,
      joinDay
    )

    // Hubungkan tenant ke kamar ini & buat/update tagihan booking promosi
    if (tenant.roomId && tenant.roomId !== targetRoom.id) {
      await prisma.room
        .update({
          where: { id: tenant.roomId },
          data: { status: "KOSONG" },
        })
        .catch(() => null)
    }

    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        roomId: targetRoom.id,
        joinDate: moveDateObj,
        leaveDate: null,
        status: "AKTIF",
      },
    })

    // Tandai tagihan DP (SEBAGIAN) dari reservasi lama yang sudah dibatalkan/digantikan
    // agar sisa tagihan reservasi sebelumnya tidak lagi ditagihkan ke penyewa
    await prisma.payment.updateMany({
      where: {
        tenantId: tenant.id,
        status: "SEBAGIAN",
        refundStatus: "NONE",
      },
      data: {
        refundStatus: "APPROVED",
        refundReason: "Reservasi lama dibatalkan / digantikan oleh reservasi baru.",
      },
    })

    // Cek apakah sudah ada draft payment yang belum dibayar untuk tenant ini
    let payment = await prisma.payment.findFirst({
      where: {
        tenantId: tenant.id,
        status: "BELUM_BAYAR",
      },
      orderBy: { createdAt: "desc" },
    })

    const randSuffix = Math.random().toString(36).substring(2, 6).toUpperCase()
    const invoiceNumber = `INV-${startYear}${String(startMonth).padStart(2, "0")}-${randSuffix}`

    if (payment) {
      payment = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          month: startMonth,
          year: startYear,
          durationMonth: input.durationMonths,
          periodLabel,
          amount: breakdown.totalAmountWithGuarantee,
          guaranteeAmount: breakdown.guaranteeAmount,
          kostId: listing.kost.id,
          roomNumber: targetRoom.number,
          isPromotionBooking: true,
          bookingType: input.paymentOption,
          invoiceNumber: payment.invoiceNumber || invoiceNumber,
        },
      })
    } else {
      payment = await prisma.payment.create({
        data: {
          tenantId: tenant.id,
          month: startMonth,
          year: startYear,
          durationMonth: input.durationMonths,
          periodLabel,
          amount: breakdown.totalAmountWithGuarantee,
          guaranteeAmount: breakdown.guaranteeAmount,
          kostId: listing.kost.id,
          roomNumber: targetRoom.number,
          paidAmount: 0,
          status: "BELUM_BAYAR",
          isPromotionBooking: true,
          bookingType: input.paymentOption,
          invoiceNumber,
        },
      })
    }

    // Format Order ID ringkas <= 30 karakter:
    // PAY-<8 char paymentId>-<tsBase36>
    const shortPayPrefix = payment.id.substring(0, 8).toUpperCase()
    const tsBase36 = Date.now().toString(36).toUpperCase()
    const orderId = `PAY-${shortPayPrefix}-${tsBase36}`

    const rentItemName = (
      input.paymentOption === "DP"
        ? `DP 30% Sewa Kamar ${targetRoom.number} - ${listing.kost.name}`
        : `Sewa Lunas Kamar ${targetRoom.number} - ${listing.kost.name}`
    ).slice(0, 50)

    const guaranteeItemName = "Uang Jaminan Reservasi (Deposit Check-in)".slice(0, 50)

    const snapRes = await createMidtransSnapTransaction({
      orderId,
      amount: breakdown.payNowAmount,
      customer: {
        first_name: tenant.name,
        email: tenant.email || undefined,
        phone: tenant.phone,
      },
      items: [
        {
          id: `BOOK-${targetRoom.number}-${input.paymentOption}`,
          name: rentItemName,
          price: breakdown.rentPaidNow,
          quantity: 1,
        },
        {
          id: "GUARANTEE-RESERVATION",
          name: guaranteeItemName,
          price: breakdown.guaranteeAmount,
          quantity: 1,
        },
      ],
    })

    return {
      ...snapRes,
      paymentId: payment.id,
      totalRentAmount: breakdown.rentAmount,
      dpRentAmount: breakdown.dpRentAmount,
      guaranteeAmount: breakdown.guaranteeAmount,
      payNowAmount: breakdown.payNowAmount,
      remainingAfterDp: breakdown.remainingAfterDp,
    }
  } catch (err: any) {
    console.error("[createPromotionBookingCheckout] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal memproses pengajuan sewa kamar.",
    }
  }
}

/**
 * Konfirmasi pembayaran Booking (DP 30% atau Lunas 100%) dari halaman /iklan/[id]
 * Sekaligus memotong komisi promosi platform (5%) secara otomatis.
 */
export async function confirmPromotionBookingPayment(
  paymentId: string,
  orderId: string,
  paymentOption: "DP" | "FULL",
  payNowAmount: number,
  methodType?: string
) {
  try {
    const statusCheck = await checkMidtransTransactionStatus(orderId)
    if (!statusCheck.isSettled) {
      return {
        success: false,
        error: `Pembayaran belum berstatus lunas di Midtrans (${statusCheck.status}).`,
      }
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        tenant: {
          include: {
            room: {
              include: {
                kost: { select: { id: true, name: true, ownerId: true } },
              },
            },
          },
        },
      },
    })

    if (!payment) {
      return { success: false, error: "Data tagihan booking tidak ditemukan." }
    }

    // Kunci kamar menjadi TERISI begitu DP atau Pembayaran Lunas berhasil!
    if (payment.tenant.roomId) {
      await prisma.room.update({
        where: { id: payment.tenant.roomId },
        data: { status: "TERISI" },
      })
    }

    const rawType = methodType || statusCheck.paymentType || "ONLINE"
    const cleanMethod = String(rawType).replace(/_/g, " ").toUpperCase()

    // Uang Jaminan Reservasi (Rp 100.000) di luar biaya sewa; Komisi 5% hanya dihitung dari biaya sewa
    const guarantee = payment.guaranteeAmount || RESERVATION_GUARANTEE_AMOUNT
    const rentPaidNow = Math.max(0, payNowAmount - guarantee)
    const platformFee = Math.round((rentPaidNow * PLATFORM_PROMO_FEE_PERCENT) / 100)
    const ownerNetAmount = Math.max(0, rentPaidNow - platformFee)

    if (paymentOption === "DP") {
      const methodLabel = `Midtrans DP 30% + Jaminan (${cleanMethod})`
      const alreadyRecorded =
        payment.status === "SEBAGIAN" && (payment.paidAmount || 0) >= payNowAmount

      if (!alreadyRecorded) {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: "SEBAGIAN",
              paidAmount: payNowAmount,
              paymentDate: new Date(),
              method: methodLabel,
              guaranteeAmount: guarantee,
              isPromotionBooking: true,
              bookingType: "DP",
              platformFee,
              ownerNetAmount,
            },
          }),
          prisma.paymentInstallment.create({
            data: {
              paymentId: payment.id,
              amount: payNowAmount,
              paymentDate: new Date(),
              method: methodLabel,
            },
          }),
        ])
      }
    } else {
      const methodLabel = `Midtrans Booking Lunas + Jaminan (${cleanMethod})`
      await settleTenantPaymentByOrderId(orderId || payment.id, methodLabel, undefined, payNowAmount)
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          guaranteeAmount: guarantee,
          isPromotionBooking: true,
          bookingType: "FULL",
          platformFee,
          ownerNetAmount,
        },
      })
    }

    // Pastikan sisa pembayaran (SEBAGIAN / BELUM_BAYAR) dari reservasi sebelumnya ditutup
    await prisma.payment.updateMany({
      where: {
        tenantId: payment.tenantId,
        id: { not: payment.id },
        status: "SEBAGIAN",
        refundStatus: "NONE",
      },
      data: {
        refundStatus: "APPROVED",
        refundReason: "Reservasi lama dibatalkan / digantikan oleh reservasi baru.",
      },
    })
    await prisma.payment.deleteMany({
      where: {
        tenantId: payment.tenantId,
        id: { not: payment.id },
        status: "BELUM_BAYAR",
      },
    })

    // Kirim notifikasi ke Pengelola Kost & Penyewa
    const targetKost =
      payment.tenant.room?.kost ||
      (payment.kostId
        ? await prisma.kost.findUnique({
            where: { id: payment.kostId },
            select: { id: true, name: true, ownerId: true },
          })
        : null)
    const roomLabel = payment.roomNumber || payment.tenant.room?.number || "-"
    const kostLabel = targetKost?.name || "Kost"

    await Promise.all([
      targetKost?.ownerId
        ? notifyUser({
            userId: targetKost.ownerId,
            title:
              paymentOption === "DP"
                ? "Reservasi Kamar Baru (DP 30%)"
                : "Reservasi Kamar Baru (Lunas 100%)",
            message: `Penyewa ${payment.tenant.name} telah membayar ${
              paymentOption === "DP"
                ? "DP 30% + Uang Jaminan"
                : "Sewa Lunas + Uang Jaminan"
            } sebesar ${formatRupiahText(payNowAmount)} untuk Kamar ${roomLabel} (${kostLabel}).`,
          })
        : Promise.resolve(),
      notifyTenant({
        tenantId: payment.tenantId,
        title: "Reservasi Kamar Berhasil Dikunci",
        message: `Pembayaran ${
          paymentOption === "DP"
            ? "DP 30% + Jaminan Reservasi"
            : "Sewa Lunas + Jaminan Reservasi"
        } sebesar ${formatRupiahText(payNowAmount)} untuk Kamar ${roomLabel} (${kostLabel}) telah terkonfirmasi.`,
      }),
    ])

    revalidatePath("/")
    revalidatePath("/tenant/dashboard")
    revalidatePath("/dashboard")
    revalidatePath("/dashboard/reservasi")
    revalidatePath("/dashboard/promosi")
    revalidatePath("/dashboard/kamar")
    revalidatePath("/dashboard/penghuni")
    revalidatePath("/dashboard/pembayaran")
    revalidatePath("/dashboard/pencairan")
    revalidatePath("/super-admin")
    revalidatePath("/super-admin/refunds")
    revalidatePath("/iklan", "layout")

    return {
      success: true,
      message:
        paymentOption === "DP"
          ? `Pembayaran DP (30%) + Uang Jaminan Reservasi (${formatRupiahText(guarantee)}) berhasil! Kamar resmi dikunci untuk Anda. Jaminan Rp 100.000 diperhitungkan sebagai deposit check-in, dan sisa 70% biaya sewa dapat dilunasi di Dashboard Penyewa.`
          : `Pembayaran Sewa Lunas (100%) + Uang Jaminan Reservasi (${formatRupiahText(guarantee)}) berhasil! Kamar resmi menjadi milik Anda (jaminan diperhitungkan sebagai deposit check-in) dan e-Kuitansi PDF telah diterbitkan.`,
    }
  } catch (err: any) {
    console.error("[confirmPromotionBookingPayment] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal mengonfirmasi pembayaran booking kamar.",
    }
  }
}

/**
 * Hitung estimasi pengembalian dana dengan ketentuan potongan HANYA dari uang jaminan Rp 100.000
 * (biaya sewa DP/Full dikembalikan 100% utuh):
 * - >= H-7: potongan 50% jaminan (Rp 50.000) -> sisa jaminan Rp 50.000 + 100% biaya sewa
 * - H-3 s/d H-6: potongan 75% jaminan (Rp 75.000) -> sisa jaminan Rp 25.000 + 100% biaya sewa
 * - < H-3 / No-Show: potongan 100% jaminan (Rp 100.000 hangus) -> 100% biaya sewa tetap kembali
 */
export async function requestBookingRefund(
  paymentId: string,
  reason: string,
  bankInfo?: {
    bankName: string
    accountNumber: string
    accountHolder: string
  }
) {
  try {
    const tenant = await getLoggedInTenantProfile()
    if (!tenant) {
      return { success: false, error: "Sesi penyewa tidak ditemukan." }
    }

    if (!reason || reason.trim().length < 10) {
      return {
        success: false,
        error: "Mohon tulis alasan pembatalan/refund minimal 10 karakter.",
      }
    }

    const bankName = bankInfo?.bankName?.trim() || ""
    const accountNumber = bankInfo?.accountNumber?.trim() || ""
    const accountHolder = bankInfo?.accountHolder?.trim() || ""

    if (!bankName || !accountNumber || !accountHolder) {
      return {
        success: false,
        error:
          "Mohon lengkapi Nama Bank/E-Wallet, Nomor Rekening, dan Nama Pemilik Rekening tujuan pengembalian dana (refund).",
      }
    }

    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, tenantId: tenant.id },
      include: {
        tenant: {
          include: { room: true },
        },
      },
    })

    if (!payment || payment.paidAmount <= 0) {
      return {
        success: false,
        error: "Tidak ada dana pembayaran yang dapat diajukan refund.",
      }
    }

    const fundCheck = evaluateReservationFundStatus({
      isPromotionBooking: payment.isPromotionBooking,
      joinDate: payment.tenant.joinDate,
      refundStatus: payment.refundStatus,
    })

    if (payment.isPromotionBooking && !fundCheck.canTenantCancel) {
      return {
        success: false,
        error:
          "Masa pengajuan pembatalan reservasi telah berakhir (melewati H+1 setelah tanggal mulai kos) karena saldo sewa telah diteruskan ke pengelola kost.",
      }
    }

    const calc = calculateGuaranteeCancellationRefund({
      paidAmount: payment.paidAmount,
      guaranteeAmount: payment.guaranteeAmount,
      joinDate: payment.tenant.joinDate,
    })

    const refundSummaryNote =
      `[H-${calc.diffDays} sebelum masuk • Potongan Jaminan ${calc.penaltyPercent}% (${formatRupiahText(calc.penaltyAmount)}) ` +
      `• Biaya Sewa 100% Kembali (${formatRupiahText(calc.rentPaid)}) ` +
      `• Estimasi Total Refund ${formatRupiahText(calc.totalRefundAmount)}] ${reason.trim()}`

    const snapshotKostId = payment.kostId || payment.tenant.room?.kostId || null
    const snapshotRoomNumber = payment.roomNumber || payment.tenant.room?.number || null

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          kostId: snapshotKostId,
          roomNumber: snapshotRoomNumber,
          refundStatus: "REQUESTED",
          refundReason: refundSummaryNote,
          refundAmount: calc.totalRefundAmount,
          refundBankName: bankName,
          refundAccountNumber: accountNumber,
          refundAccountHolder: accountHolder,
        },
      })

      // Kosongkan kamar & lepas kamar dari penyewa begitu pembatalan diajukan
      // agar sisa tagihan 70% otomatis gugur dan penyewa bisa melakukan reservasi baru
      if (payment.tenant.roomId) {
        await tx.room.update({
          where: { id: payment.tenant.roomId },
          data: { status: "KOSONG" },
        })
      }
      await tx.tenant.update({
        where: { id: payment.tenantId },
        data: { roomId: null },
      })
    })

    const snapshotKost = snapshotKostId
      ? await prisma.kost.findUnique({
          where: { id: snapshotKostId },
          select: { id: true, name: true, ownerId: true },
        })
      : null
    const cancelRoomLabel = snapshotRoomNumber || "-"
    const cancelKostLabel = snapshotKost?.name || "Kost"

    await Promise.all([
      snapshotKost?.ownerId
        ? notifyUser({
            userId: snapshotKost.ownerId,
            title: "Pembatalan Reservasi & Pengajuan Refund",
            message: `Penyewa ${tenant.name} membatalkan reservasi Kamar ${cancelRoomLabel} (${cancelKostLabel}) dan mengajukan refund sebesar ${formatRupiahText(calc.totalRefundAmount)}. Kamar otomatis dikembalikan ke status Kosong.`,
          })
        : Promise.resolve(),
      notifySuperAdmins({
        title: "Pengajuan Refund Baru Menunggu Verifikasi",
        message: `${tenant.name} (${cancelKostLabel} — Kamar ${cancelRoomLabel}) mengajukan pembatalan & refund sebesar ${formatRupiahText(calc.totalRefundAmount)} ke ${bankName} (${accountNumber}).`,
      }),
      notifyTenant({
        tenantId: tenant.id,
        title: "Pengajuan Pembatalan & Refund Terkirim",
        message: `Permintaan pembatalan reservasi Kamar ${cancelRoomLabel} (${cancelKostLabel}) dengan estimasi refund ${formatRupiahText(calc.totalRefundAmount)} sedang diverifikasi oleh Super Admin.`,
      }),
    ])

    revalidatePath("/")
    revalidatePath("/tenant/dashboard")
    revalidatePath("/dashboard/reservasi")
    revalidatePath("/dashboard/promosi")
    revalidatePath("/dashboard/kamar")
    revalidatePath("/dashboard/pembayaran")
    revalidatePath("/dashboard/pencairan")
    revalidatePath("/super-admin")
    revalidatePath("/super-admin/refunds")
    revalidatePath("/iklan", "layout")

    return {
      success: true,
      penaltyPercent: calc.penaltyPercent,
      penaltyAmount: calc.penaltyAmount,
      refundAmount: calc.totalRefundAmount,
      message: `Pengajuan pembatalan & refund berhasil dikirim ke Super Admin. Biaya sewa kembali 100% dan potongan hanya dari uang jaminan sebesar ${calc.penaltyPercent}% (${formatRupiahText(calc.penaltyAmount)}), sehingga estimasi total dana kembali ke rekening Anda adalah ${formatRupiahText(calc.totalRefundAmount)}.`,
    }
  } catch (err: any) {
    console.error("[requestBookingRefund] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal mengajukan refund.",
    }
  }
}

/**
 * Super Admin memverifikasi & memproses pengajuan pembatalan reservasi serta transfer refund ke calon penyewa
 */
export async function processRefundBySuperAdmin(
  paymentId: string,
  decision: "APPROVED" | "REJECTED"
) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "Sesi login Super Admin tidak ditemukan." }
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    })

    if (!dbUser || dbUser.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Akses ditolak. Hanya Super Admin yang dapat memproses pencairan refund reservasi.",
      }
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        tenant: {
          include: {
            room: {
              include: {
                kost: { select: { id: true, name: true, ownerId: true } },
              },
            },
          },
        },
      },
    })

    if (!payment) {
      return { success: false, error: "Data pembayaran reservasi tidak ditemukan." }
    }

    const snapshotKostId = payment.kostId || payment.tenant.room?.kostId || null
    const snapshotRoomNumber =
      payment.roomNumber || payment.tenant.room?.number || null

    if (decision === "APPROVED") {
      // Kosongkan kembali kamar agar dapat dipesan orang lain, dan lepas relasi kamar penyewa
      await prisma.$transaction(async (tx) => {
        if (payment.tenant.roomId) {
          await tx.room.update({
            where: { id: payment.tenant.roomId },
            data: { status: "KOSONG" },
          })
        } else if (snapshotKostId && snapshotRoomNumber) {
          await tx.room.updateMany({
            where: { kostId: snapshotKostId, number: snapshotRoomNumber },
            data: { status: "KOSONG" },
          })
        }
        await tx.tenant.update({
          where: { id: payment.tenantId },
          data: { roomId: null },
        })
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            kostId: snapshotKostId,
            roomNumber: snapshotRoomNumber,
            refundStatus: "APPROVED",
            refundProcessedAt: new Date(),
          },
        })
      })
    } else {
      await prisma.$transaction(async (tx) => {
        if (!payment.tenant.roomId && snapshotKostId && snapshotRoomNumber) {
          const room = await tx.room.findFirst({
            where: { kostId: snapshotKostId, number: snapshotRoomNumber },
            select: { id: true, status: true },
          })
          if (room && room.status === "KOSONG") {
            await tx.room.update({
              where: { id: room.id },
              data: { status: "TERISI" },
            })
            await tx.tenant.update({
              where: { id: payment.tenantId },
              data: { roomId: room.id },
            })
          }
        }
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            kostId: snapshotKostId,
            roomNumber: snapshotRoomNumber,
            refundStatus: "REJECTED",
            refundProcessedAt: new Date(),
          },
        })
      })
    }

    const targetRefundKost = snapshotKostId
      ? await prisma.kost.findUnique({
          where: { id: snapshotKostId },
          select: { id: true, name: true, ownerId: true },
        })
      : null
    const refundRoomLabel = snapshotRoomNumber || "-"
    const refundKostLabel = targetRefundKost?.name || "Kost"
    const penaltyCompensation = Math.max(
      0,
      (payment.paidAmount || 0) - (payment.refundAmount || 0)
    )

    if (decision === "APPROVED") {
      await Promise.all([
        notifyTenant({
          tenantId: payment.tenantId,
          title: "Dana Refund Reservasi Telah Diproses",
          message: `Pengajuan pembatalan reservasi Kamar ${refundRoomLabel} (${refundKostLabel}) telah disetujui dan dana refund sebesar ${formatRupiahText(payment.refundAmount)} telah ditransfer ke ${payment.refundBankName || "rekening tujuan"} (${payment.refundAccountNumber || "-"}).`,
        }),
        targetRefundKost?.ownerId
          ? notifyUser({
              userId: targetRefundKost.ownerId,
              title: "Refund Pembatalan Reservasi Selesai",
              message: `Refund pembatalan penyewa ${payment.tenant.name} (Kamar ${refundRoomLabel}) telah diselesaikan oleh Super Admin.${
                penaltyCompensation > 0
                  ? ` Kompensasi penalti jaminan sebesar ${formatRupiahText(penaltyCompensation)} telah masuk ke Saldo Siap Ditarik.`
                  : ""
              }`,
            })
          : Promise.resolve(),
      ])
    } else {
      await Promise.all([
        notifyTenant({
          tenantId: payment.tenantId,
          title: "Pengajuan Pembatalan Reservasi Ditolak",
          message: `Pengajuan pembatalan reservasi Kamar ${refundRoomLabel} (${refundKostLabel}) ditolak oleh Super Admin. Status reservasi dan kamar Anda tetap aktif.`,
        }),
        targetRefundKost?.ownerId
          ? notifyUser({
              userId: targetRefundKost.ownerId,
              title: "Pembatalan Reservasi Penyewa Ditolak",
              message: `Pengajuan pembatalan reservasi oleh ${payment.tenant.name} (Kamar ${refundRoomLabel}) ditolak oleh Super Admin sehingga reservasi tetap aktif.`,
            })
          : Promise.resolve(),
      ])
    }

    revalidatePath("/")
    revalidatePath("/super-admin")
    revalidatePath("/super-admin/refunds")
    revalidatePath("/dashboard/reservasi")
    revalidatePath("/dashboard/promosi")
    revalidatePath("/dashboard/pembayaran")
    revalidatePath("/dashboard/pencairan")
    revalidatePath("/dashboard/kamar")
    revalidatePath("/dashboard/penghuni")
    revalidatePath("/tenant/dashboard")
    revalidatePath("/iklan", "layout")

    return {
      success: true,
      message:
        decision === "APPROVED"
          ? `Pembatalan disetujui & refund sebesar ${formatRupiahText(payment.refundAmount)} ditandai selesai ditransfer. Kamar telah dikembalikan ke status KOSONG.`
          : "Pengajuan pembatalan reservasi ditolak. Status reservasi dan kamar tetap aktif.",
    }
  } catch (err: any) {
    console.error("[processRefundBySuperAdmin] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal memproses pengajuan refund.",
    }
  }
}

export async function resolveRefundRequestByOwner(
  paymentId: string,
  decision: "APPROVED" | "REJECTED"
) {
  return processRefundBySuperAdmin(paymentId, decision)
}

async function uploadRefundProofFile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  file: File,
  paymentId: string
) {
  const MAX_BYTES = 5 * 1024 * 1024
  if (!file || file.size === 0) {
    return { error: "File bukti transfer refund kosong." as string }
  }
  if (file.size > MAX_BYTES) {
    return { error: "Ukuran file bukti transfer refund maksimal 5 MB." as string }
  }
  const mime = (file.type || "").toLowerCase()
  const isAllowed = mime.startsWith("image/") || mime === "application/pdf"
  if (!isAllowed) {
    return {
      error:
        "Format bukti transfer harus berupa gambar (JPG, PNG, WEBP) atau PDF." as string,
    }
  }

  const rawExt = file.name ? file.name.split(".").pop() : "jpg"
  const ext = rawExt && rawExt.length <= 5 ? rawExt.toLowerCase() : "jpg"
  const path = `refunds/refund-${paymentId}-${Date.now()}.${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())

  let { data, error } = await supabase.storage
    .from("payments")
    .upload(path, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: true,
    })

  if (error) {
    await ensureStorageBuckets().catch(() => null)
    const retry = await supabase.storage
      .from("payments")
      .upload(path, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: true,
      })
    data = retry.data
    error = retry.error
  }

  if (error || !data) {
    return {
      error: (error?.message || "Gagal mengunggah bukti transfer refund.") as string,
    }
  }

  const { data: publicUrl } = supabase.storage
    .from("payments")
    .getPublicUrl(data.path)
  return { url: publicUrl.publicUrl }
}

/**
 * Eksekusi persetujuan / penolakan refund oleh Super Admin lengkap dengan unggah Bukti Transfer Refund & catatan referensi
 */
export async function processRefundWithProofBySuperAdmin(formData: FormData) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "Sesi login Super Admin tidak ditemukan." }
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    })
    if (!dbUser || dbUser.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Akses ditolak. Hanya Super Admin yang dapat memproses refund.",
      }
    }

    const paymentId = String(formData.get("paymentId") || "").trim()
    const decision = String(formData.get("decision") || "").trim() as
      | "APPROVED"
      | "REJECTED"
    const adminNote = String(formData.get("adminNote") || "").trim()
    const proofFile = formData.get("proofFile") as File | null

    if (!paymentId || !["APPROVED", "REJECTED"].includes(decision)) {
      return { success: false, error: "Data keputusan refund tidak valid." }
    }

    let uploadedProofUrl: string | undefined
    if (decision === "APPROVED" && proofFile && proofFile.size > 0) {
      const up = await uploadRefundProofFile(supabase, proofFile, paymentId)
      if ("error" in up) {
        return { success: false, error: up.error }
      }
      uploadedProofUrl = up.url
    }

    const res = await processRefundBySuperAdmin(paymentId, decision)
    if (!res.success) return res

    if (uploadedProofUrl || adminNote) {
      await saveRefundExecutionMeta(paymentId, {
        ...(uploadedProofUrl ? { proofUrl: uploadedProofUrl } : {}),
        ...(adminNote ? { adminNote } : {}),
      })

      const p = await prisma.payment.findUnique({
        where: { id: paymentId },
        select: { tenantId: true, roomNumber: true, refundAmount: true },
      })
      if (p && uploadedProofUrl) {
        await notifyTenant({
          tenantId: p.tenantId,
          title: "Bukti Transfer Refund Tersedia",
          message: `Bukti transfer pengembalian dana refund sebesar ${formatRupiahText(
            p.refundAmount
          )} (Kamar ${p.roomNumber || "-"}) telah dilampirkan oleh Super Admin dan dapat dilihat di Portal Penghuni.`,
        })
      }
    }

    revalidatePath("/super-admin/refunds")
    revalidatePath("/tenant/dashboard")
    revalidatePath("/dashboard/reservasi")
    return {
      ...res,
      proofUrl: uploadedProofUrl || null,
    }
  } catch (err: any) {
    console.error("[processRefundWithProofBySuperAdmin]", err)
    return {
      success: false,
      error: err?.message || "Gagal memproses refund beserta bukti transfer.",
    }
  }
}

export async function uploadRefundProofBySuperAdmin(formData: FormData) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "Sesi login Super Admin tidak ditemukan." }
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    })
    if (!dbUser || dbUser.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Akses ditolak. Hanya Super Admin yang diizinkan.",
      }
    }

    const paymentId = String(formData.get("paymentId") || "").trim()
    const adminNote = String(formData.get("adminNote") || "").trim()
    const proofFile = formData.get("proofFile") as File | null

    if (!paymentId) {
      return { success: false, error: "ID pembayaran refund tidak valid." }
    }
    if (!proofFile || proofFile.size === 0) {
      return {
        success: false,
        error: "Pilih file bukti transfer refund terlebih dahulu.",
      }
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      select: {
        id: true,
        tenantId: true,
        roomNumber: true,
        refundAmount: true,
      },
    })
    if (!payment) {
      return { success: false, error: "Data pembayaran tidak ditemukan." }
    }

    const up = await uploadRefundProofFile(supabase, proofFile, paymentId)
    if ("error" in up) {
      return { success: false, error: up.error }
    }

    await saveRefundExecutionMeta(paymentId, {
      proofUrl: up.url,
      ...(adminNote ? { adminNote } : {}),
    })

    await notifyTenant({
      tenantId: payment.tenantId,
      title: "Bukti Transfer Refund Tersedia",
      message: `Super Admin telah mengunggah bukti transfer pengembalian dana sebesar ${formatRupiahText(
        payment.refundAmount
      )} untuk Kamar ${payment.roomNumber || "-"}. Silakan buka di Portal Penghuni.`,
    })

    revalidatePath("/super-admin/refunds")
    revalidatePath("/tenant/dashboard")
    revalidatePath("/dashboard/reservasi")

    return {
      success: true,
      proofUrl: up.url,
      message:
        "Bukti transfer refund berhasil diunggah dan langsung dapat dilihat oleh penyewa di Portal Penghuni.",
    }
  } catch (err: any) {
    console.error("[uploadRefundProofBySuperAdmin]", err)
    return {
      success: false,
      error: err?.message || "Gagal mengunggah bukti transfer refund.",
    }
  }
}
