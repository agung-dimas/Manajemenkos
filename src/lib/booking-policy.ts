export const PLATFORM_PROMO_FEE_PERCENT = 5 // 5% Komisi Promosi Platform (dari biaya sewa)
export const BOOKING_DP_PERCENT = 30 // 30% Uang Muka (DP) Kunci Kamar
export const RESERVATION_GUARANTEE_AMOUNT = 100_000 // Rp 100.000 Uang Jaminan Reservasi (di luar DP & Full)
export const MAX_RESERVATION_DAYS = 30 // Batas terjauh reservasi 1 bulan (30 hari) dari hari ini

const DAY_MS = 86_400_000

function toWibDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

export function getReservationDateBounds(baseDate: Date = new Date()) {
  const minDateStr = toWibDateString(baseDate)
  const todayMidnightWib = new Date(`${minDateStr}T00:00:00+07:00`)
  const maxDateObj = new Date(
    todayMidnightWib.getTime() + MAX_RESERVATION_DAYS * DAY_MS
  )
  const maxDateStr = toWibDateString(maxDateObj)

  return {
    minDateStr,
    maxDateStr,
    todayMidnightWib,
  }
}

export function validateReservationMoveInDate(
  moveInDateStr: string,
  baseDate: Date = new Date()
) {
  const cleanDate = String(moveInDateStr || "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return {
      valid: false as const,
      error: "Format tanggal mulai kos tidak valid (harus YYYY-MM-DD).",
    }
  }

  const moveDateObj = new Date(`${cleanDate}T00:00:00+07:00`)
  if (Number.isNaN(moveDateObj.getTime())) {
    return {
      valid: false as const,
      error: "Tanggal mulai kos tidak valid.",
    }
  }

  const { todayMidnightWib } = getReservationDateBounds(baseDate)
  const diffDays = Math.round(
    (moveDateObj.getTime() - todayMidnightWib.getTime()) / DAY_MS
  )

  if (diffDays < 0) {
    return {
      valid: false as const,
      error: "Tanggal mulai kos tidak boleh di masa lalu.",
    }
  }

  if (diffDays > MAX_RESERVATION_DAYS) {
    return {
      valid: false as const,
      error:
        "Waktu reservasi terjauh maksimal 1 bulan (30 hari) dari hari ini.",
    }
  }

  return {
    valid: true as const,
    moveDateObj,
    diffDays,
  }
}

export function calculateBookingBreakdown(
  rentWithOwnerDeposit: number,
  paymentOption: "DP" | "FULL"
) {
  const rentAmount = Math.round(rentWithOwnerDeposit)
  const guaranteeAmount = RESERVATION_GUARANTEE_AMOUNT
  const dpRentAmount = Math.round((rentAmount * BOOKING_DP_PERCENT) / 100)
  const remainingAfterDp = Math.max(0, rentAmount - dpRentAmount)
  const totalAmountWithGuarantee = rentAmount + guaranteeAmount
  const rentPaidNow = paymentOption === "DP" ? dpRentAmount : rentAmount
  const payNowAmount = rentPaidNow + guaranteeAmount
  const remainingAmount = Math.max(0, totalAmountWithGuarantee - payNowAmount)

  return {
    rentAmount,
    guaranteeAmount,
    dpRentAmount,
    remainingAfterDp,
    totalAmountWithGuarantee,
    rentPaidNow,
    payNowAmount,
    remainingAmount,
  }
}

export function calculateGuaranteeCancellationRefund(params: {
  paidAmount: number
  guaranteeAmount?: number
  joinDate: Date | string
  now?: Date
}) {
  const nowDate = params.now || new Date()
  const joinDateObj =
    params.joinDate instanceof Date
      ? params.joinDate
      : new Date(params.joinDate)

  const nowWib = toWibDateString(nowDate)
  const joinWib = !Number.isNaN(joinDateObj.getTime())
    ? toWibDateString(joinDateObj)
    : nowWib

  const nowMidnight = new Date(`${nowWib}T00:00:00+07:00`)
  const joinMidnight = new Date(`${joinWib}T00:00:00+07:00`)
  const diffDays = Math.round(
    (joinMidnight.getTime() - nowMidnight.getTime()) / DAY_MS
  )

  const effectiveGuarantee =
    params.guaranteeAmount && params.guaranteeAmount > 0
      ? Math.min(params.guaranteeAmount, params.paidAmount)
      : Math.min(RESERVATION_GUARANTEE_AMOUNT, params.paidAmount)

  const rentPaid = Math.max(0, params.paidAmount - effectiveGuarantee)

  let penaltyPercent = 100
  if (diffDays >= 7) {
    penaltyPercent = 50
  } else if (diffDays >= 3) {
    penaltyPercent = 75
  } else {
    penaltyPercent = 100
  }

  const penaltyAmount = Math.round((effectiveGuarantee * penaltyPercent) / 100)
  const guaranteeRefunded = Math.max(0, effectiveGuarantee - penaltyAmount)
  const totalRefundAmount = Math.max(0, rentPaid + guaranteeRefunded)

  return {
    diffDays,
    effectiveGuarantee,
    rentPaid,
    penaltyPercent,
    penaltyAmount,
    guaranteeRefunded,
    totalRefundAmount,
  }
}

/**
 * Mengevaluasi apakah dana pembayaran reservasi sudah bisa ditarik oleh pengelola kost:
 * - Tagihan bulanan rutin (bukan reservasi baru): langsung siap ditarik.
 * - Reservasi yang sudah disetujui batal (refundStatus === "APPROVED"): potongan jaminan langsung siap ditarik.
 * - Reservasi yang sedang mengajukan batal (refundStatus === "REQUESTED"): tertahan menunggu verifikasi Super Admin.
 * - Reservasi aktif tanpa pembatalan: baru bisa ditarik otomatis pada H+1 (1 hari setelah Tanggal Mulai Kos / joinDate).
 */
export function evaluateReservationFundStatus(params: {
  isPromotionBooking?: boolean
  joinDate: Date | string
  refundStatus?: string | null
  now?: Date
}) {
  const nowDate = params.now || new Date()
  const joinDateObj =
    params.joinDate instanceof Date
      ? params.joinDate
      : new Date(params.joinDate)

  const nowWib = toWibDateString(nowDate)
  const joinWib = !Number.isNaN(joinDateObj.getTime())
    ? toWibDateString(joinDateObj)
    : nowWib

  const nowMidnight = new Date(`${nowWib}T00:00:00+07:00`)
  const joinMidnight = new Date(`${joinWib}T00:00:00+07:00`)
  // H+1 setelah tanggal mulai kos
  const releaseMidnight = new Date(joinMidnight.getTime() + DAY_MS)
  const releaseDateStr = toWibDateString(releaseMidnight)
  const daysUntilRelease = Math.round(
    (releaseMidnight.getTime() - nowMidnight.getTime()) / DAY_MS
  )

  if (!params.isPromotionBooking) {
    return {
      isReleased: true,
      canTenantCancel: false,
      statusCode: "REGULAR_PAYMENT" as const,
      releaseDateStr,
      daysUntilRelease: 0,
    }
  }

  if (params.refundStatus === "APPROVED") {
    return {
      isReleased: true,
      canTenantCancel: false,
      statusCode: "REFUND_APPROVED_PENALTY_RELEASED" as const,
      releaseDateStr,
      daysUntilRelease: 0,
    }
  }

  if (params.refundStatus === "REQUESTED") {
    return {
      isReleased: false,
      canTenantCancel: false,
      statusCode: "REFUND_REQUESTED" as const,
      releaseDateStr,
      daysUntilRelease: Math.max(0, daysUntilRelease),
    }
  }

  // Otomatis bisa ditarik saat sudah memasuki H+1 setelah Tanggal Mulai Kos (daysUntilRelease <= 0)
  const isReleased = daysUntilRelease <= 0
  return {
    isReleased,
    canTenantCancel: !isReleased,
    statusCode: isReleased
      ? ("RELEASED_AFTER_CHECKIN_PLUS_1" as const)
      : ("WAITING_CHECKIN_PLUS_1" as const),
    releaseDateStr,
    daysUntilRelease: Math.max(0, daysUntilRelease),
  }
}
