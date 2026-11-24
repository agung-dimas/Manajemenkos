import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { generateReceiptPDF } from "@/src/lib/receipt"
import { sendReceiptEmail } from "@/src/lib/email"
import { MONTHS } from "@/src/lib/period"
import { PLATFORM_PROMO_FEE_PERCENT } from "@/src/lib/booking-policy"
import { notifyTenant, notifyUser } from "@/src/lib/notifications"

export async function settleTenantPaymentByOrderId(
  orderId: string,
  methodLabel: string = "Midtrans (Online)",
  settledAt?: Date,
  grossAmount?: number
) {
  const cleanOrderId = String(orderId).trim()
  // Jika berformat PAY-<8 char UUID>-<tsBase36>
  const payMatch = cleanOrderId.match(/^PAY-([A-F0-9]{8})-/i)
  const baseOrderId = cleanOrderId.replace(/-\d{10,14}$/, "")
  const rawUuidPrefix = payMatch
    ? payMatch[1].toLowerCase()
    : baseOrderId.replace(/^BILL-/i, "").toLowerCase()

  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        { invoiceNumber: { equals: cleanOrderId, mode: "insensitive" } },
        { invoiceNumber: { equals: baseOrderId, mode: "insensitive" } },
        { id: cleanOrderId },
        { id: baseOrderId },
        { id: { startsWith: rawUuidPrefix, mode: "insensitive" } },
      ],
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

  if (!payment) {
    return { success: false as const, error: `Tagihan dengan order_id '${orderId}' tidak ditemukan.` }
  }

  if (payment.status === "LUNAS") {
    return { success: true as const, alreadySettled: true, paymentId: payment.id }
  }

  const paymentDate = settledAt || new Date()
  const guarantee = payment.guaranteeAmount || 0

  // Jika ini adalah webhook DP (30% + Jaminan) dengan status awal BELUM_BAYAR dan grossAmount < amount
  if (
    grossAmount &&
    grossAmount > 0 &&
    grossAmount < payment.amount &&
    payment.bookingType === "DP" &&
    payment.status === "BELUM_BAYAR"
  ) {
    const rentPaidNow = Math.max(0, grossAmount - guarantee)
    const promoFee = payment.isPromotionBooking
      ? Math.round((rentPaidNow * PLATFORM_PROMO_FEE_PERCENT) / 100)
      : payment.platformFee || 0
    const netForOwner = payment.isPromotionBooking
      ? Math.max(0, rentPaidNow - promoFee)
      : rentPaidNow
    const dpMethodLabel = methodLabel.includes("DP")
      ? methodLabel
      : methodLabel.replace("Midtrans (", "Midtrans DP 30% + Jaminan (")

    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "SEBAGIAN",
          paidAmount: grossAmount,
          paymentDate,
          method: dpMethodLabel,
          platformFee: promoFee,
          ownerNetAmount: netForOwner,
        },
      }),
      prisma.paymentInstallment.create({
        data: {
          paymentId: payment.id,
          amount: grossAmount,
          paymentDate,
          method: dpMethodLabel,
        },
      }),
    ])

    if (payment.tenant.roomId) {
      await prisma.room.update({
        where: { id: payment.tenant.roomId },
        data: { status: "TERISI" },
      })
    }

    return { success: true as const, alreadySettled: false, paymentId: payment.id }
  }

  // Pelunasan penuh (100% sewa + jaminan jika ada); komisi platform 5% hanya dari biaya sewa murni
  const rentTotal = Math.max(0, payment.amount - guarantee)
  const promoFee = payment.isPromotionBooking
    ? Math.round((rentTotal * PLATFORM_PROMO_FEE_PERCENT) / 100)
    : payment.platformFee || 0
  const netForOwner = payment.isPromotionBooking
    ? Math.max(0, rentTotal - promoFee)
    : rentTotal

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "LUNAS",
      paidAmount: payment.amount,
      paymentDate,
      method: methodLabel,
      platformFee: promoFee,
      ownerNetAmount: netForOwner,
    },
  })

  if (payment.tenant.roomId) {
    await prisma.room.update({
      where: { id: payment.tenant.roomId },
      data: { status: "TERISI" },
    })
  }

  // Generate e-Kuitansi PDF & kirim email ke penghuni
  const kostName = payment.tenant.room?.kost?.name || "KOST BU WATI"
  const roomNum = payment.tenant.room?.number || "-"
  const periodText = payment.periodLabel || `${MONTHS[payment.month - 1]} ${payment.year}`
  const formattedTotal = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(payment.amount || 0)

  if (!methodLabel.includes("Booking Lunas")) {
    await Promise.all([
      payment.tenant.room?.kost?.ownerId
        ? notifyUser({
            userId: payment.tenant.room.kost.ownerId,
            title: "Pembayaran Sewa Online Lunas",
            message: `Penghuni ${payment.tenant.name} (Kamar ${roomNum}) telah melunasi tagihan sewa periode ${periodText} sebesar ${formattedTotal} melalui ${methodLabel}.`,
          })
        : Promise.resolve(),
      notifyTenant({
        tenantId: payment.tenantId,
        title: "Pembayaran Tagihan Sewa Lunas",
        message: `Pembayaran tagihan sewa Kamar ${roomNum} (${periodText}) sebesar ${formattedTotal} telah lunas dan e-Kuitansi PDF resmi telah diterbitkan.`,
      }),
    ])
  }

  try {
    const pdfBuffer = generateReceiptPDF({
      paymentId: payment.id,
      tenantName: payment.tenant.name,
      roomNumber: roomNum,
      monthName: MONTHS[payment.month - 1],
      year: payment.year,
      periodLabel: periodText,
      amount: payment.amount,
      paymentDate,
      method: methodLabel,
      kostName,
    })

    const supabase = await createClient()
    const receiptPath = `receipts/receipt-${payment.id}.pdf`

    const { data: uploadData } = await supabase.storage
      .from("payments")
      .upload(receiptPath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: true,
        duplex: "half",
      })

    let receiptUrl: string | undefined
    if (uploadData) {
      const { data: publicData } = supabase.storage
        .from("payments")
        .getPublicUrl(uploadData.path)
      receiptUrl = publicData.publicUrl

      await prisma.payment.update({
        where: { id: payment.id },
        data: { proofUrl: receiptUrl },
      })
    }

    if (payment.tenant.email) {
      await sendReceiptEmail({
        to: payment.tenant.email,
        tenantName: payment.tenant.name,
        roomNumber: roomNum,
        period: periodText,
        amount: payment.amount,
        paymentDate,
        method: methodLabel,
        receiptPdfBuffer: pdfBuffer,
        receiptUrl,
        kostName,
      })
    }
  } catch (err) {
    console.error("[settleTenantPaymentByOrderId] Gagal membuat/mengirim PDF kuitansi:", err)
  }

  return { success: true as const, alreadySettled: false, paymentId: payment.id }
}
