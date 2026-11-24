import prisma from "@/lib/prisma"
import { getWithdrawalFeeConfig } from "@/src/actions/settings.action"
import type { WithdrawalFeeConfig } from "@/src/lib/withdrawal-fee"
import {
  computeWalletMetricsForKost,
  isGatewayPaymentMethod,
} from "@/src/repositories/pencairan.repo"

export interface SuperAdminReportTransaction {
  id: string
  dateIso: string
  year: number
  month: number
  type:
    | "PROMO_BOOKING"
    | "REGULAR_PAYMENT"
    | "WITHDRAWAL"
    | "SAAS_WALLET"
    | "REFUND"
  kostId: string | null
  kostName: string
  actorName: string
  description: string
  grossAmount: number
  platformRevenue: number
  netAmount: number
  guaranteeAmount: number
  statusLabel: string
  bookingType: "DP" | "FULL" | null
  refundStatus: string | null
}

export interface SuperAdminPartnerReportRow {
  kostId: string
  kostName: string
  kostCity: string
  kostType: string
  ownerName: string
  ownerEmail: string
  planName: string
  subscriptionStatus: string
  planPriceMonthly: number
  totalRooms: number
  occupiedRooms: number
  emptyRooms: number
  maintenanceRooms: number
  occupancyRate: number
  activeListings: number
  totalViews: number
  totalInquiries: number
  promoBookingsCount: number
  promoFeeTotal: number
  gatewayVolumeTotal: number
  withdrawalCompletedTotal: number
  withdrawalFeeTotal: number
  availableBalance: number
  waitingCheckInBalance: number
  waitingCheckInCount: number
}

export interface SuperAdminReportsData {
  platformName: string
  generatedAtIso: string
  availableYears: number[]
  withdrawalFeeConfig: WithdrawalFeeConfig
  snapshot: {
    totalKosts: number
    activeKosts: number
    totalRooms: number
    occupiedRooms: number
    emptyRooms: number
    maintenanceRooms: number
    occupancyRate: number
    totalUsers: number
    ownerUsers: number
    staffUsers: number
    superAdminUsers: number
    totalTenants: number
    activeTenants: number
    inactiveTenants: number
    estimatedMrr: number
    planDistribution: { name: string; count: number; mrr: number }[]
    subscriptionStatusCounts: {
      active: number
      trial: number
      pastDue: number
      canceledOrExpired: number
    }
    cityDistribution: {
      city: string
      kostCount: number
      roomCount: number
      occupiedRooms: number
    }[]
    kostTypeDistribution: { type: string; count: number }[]
    listingStats: {
      total: number
      active: number
      pending: number
      draft: number
      rejected: number
      inactive: number
      totalViews: number
      totalInquiries: number
    }
    walletOverview: {
      totalAvailableBalance: number
      totalWaitingCheckInBalance: number
      totalWaitingCheckInCount: number
      pendingWithdrawalNet: number
      pendingWithdrawalGross: number
      pendingWithdrawalCount: number
      pendingRefundAmount: number
      pendingRefundCount: number
    }
    allTimeTotals: {
      promoBookingsCount: number
      promoBookingsDp: number
      promoBookingsFull: number
      promoCommissionTotal: number
      withdrawalFeeTotal: number
      saasWalletTotal: number
      gatewayVolumeTotal: number
      bankWithdrawalTotal: number
      refundApprovedCount: number
      refundApprovedTotal: number
      refundRejectedCount: number
      guaranteePenaltyRetained: number
    }
  }
  partnerReports: SuperAdminPartnerReportRow[]
  transactions: SuperAdminReportTransaction[]
}

function getWibYearMonth(date: Date): { year: number; month: number } {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).format(date)
  const [yStr, mStr] = formatted.split("-")
  return {
    year: Number(yStr) || date.getFullYear(),
    month: Number(mStr) || date.getMonth() + 1,
  }
}

function resolveWithdrawalNet(w: {
  amount: number
  feeAmount: number
  netAmount: number
}) {
  if (w.netAmount && w.netAmount > 0) return w.netAmount
  if ((w.feeAmount || 0) > 0) return Math.max(0, w.amount - (w.feeAmount || 0))
  return w.amount
}

export async function getSuperAdminReportsData(): Promise<SuperAdminReportsData> {
  const [
    platformSetting,
    allKosts,
    users,
    tenants,
    rawPayments,
    rawWithdrawals,
    withdrawalFeeConfig,
  ] = await Promise.all([
    prisma.platformSetting.findUnique({ where: { id: "platform" } }),
    prisma.kost.findMany({
      select: {
        id: true,
        name: true,
        city: true,
        type: true,
        isActive: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        subscription: {
          select: {
            status: true,
            plan: {
              select: {
                id: true,
                name: true,
                priceMonthly: true,
              },
            },
          },
        },
        rooms: {
          select: {
            id: true,
            status: true,
          },
        },
        listings: {
          select: {
            id: true,
            status: true,
            viewCount: true,
            inquiryCount: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        role: true,
        createdAt: true,
      },
    }),
    prisma.tenant.findMany({
      select: {
        id: true,
        status: true,
        roomId: true,
        createdAt: true,
      },
    }),
    prisma.payment.findMany({
      where: {
        OR: [
          { status: { in: ["LUNAS", "SEBAGIAN"] } },
          { refundStatus: { not: null } },
        ],
      },
      select: {
        id: true,
        kostId: true,
        roomNumber: true,
        month: true,
        year: true,
        periodLabel: true,
        amount: true,
        paidAmount: true,
        status: true,
        method: true,
        paymentDate: true,
        createdAt: true,
        updatedAt: true,
        isPromotionBooking: true,
        bookingType: true,
        guaranteeAmount: true,
        platformFee: true,
        ownerNetAmount: true,
        refundStatus: true,
        refundAmount: true,
        refundProcessedAt: true,
        invoiceNumber: true,
        tenant: {
          select: {
            name: true,
            joinDate: true,
            room: {
              select: {
                kostId: true,
                number: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.withdrawal.findMany({
      include: {
        kost: {
          select: {
            id: true,
            name: true,
            city: true,
            owner: {
              select: {
                name: true,
                role: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    getWithdrawalFeeConfig(),
  ])

  const allKostMap = new Map(allKosts.map((k) => [k.id, k]))
  const partnerKosts = allKosts.filter((k) => k.owner.role !== "SUPER_ADMIN")

  const paidPayments = rawPayments.filter(
    (p) => p.status === "LUNAS" || p.status === "SEBAGIAN"
  )

  const paymentsByKost = new Map<string, (typeof paidPayments)[number][]>()
  for (const p of paidPayments) {
    const resolvedKostId = p.kostId || p.tenant.room?.kostId
    if (!resolvedKostId) continue
    const list = paymentsByKost.get(resolvedKostId)
    if (list) list.push(p)
    else paymentsByKost.set(resolvedKostId, [p])
  }

  const withdrawalsByKost = new Map<string, (typeof rawWithdrawals)[number][]>()
  for (const w of rawWithdrawals) {
    const list = withdrawalsByKost.get(w.kostId)
    if (list) list.push(w)
    else withdrawalsByKost.set(w.kostId, [w])
  }

  // Snapshot kamar, langganan, iklan, kota, tipe kost dari mitra
  let totalRooms = 0
  let occupiedRooms = 0
  let emptyRooms = 0
  let maintenanceRooms = 0

  let activeListingsTotal = 0
  let activeListings = 0
  let pendingListings = 0
  let draftListings = 0
  let rejectedListings = 0
  let inactiveListings = 0
  let totalViews = 0
  let totalInquiries = 0

  let estimatedMrr = 0
  const planMap = new Map<string, { name: string; count: number; mrr: number }>()
  const subscriptionStatusCounts = {
    active: 0,
    trial: 0,
    pastDue: 0,
    canceledOrExpired: 0,
  }
  const cityMap = new Map<
    string,
    { city: string; kostCount: number; roomCount: number; occupiedRooms: number }
  >()
  const typeMap = new Map<string, number>()

  let totalAvailableBalance = 0
  let totalWaitingCheckInBalance = 0
  let totalWaitingCheckInCount = 0

  const partnerReports: SuperAdminPartnerReportRow[] = partnerKosts.map((k) => {
    const kRooms = k.rooms.length
    const kOccupied = k.rooms.filter((r) => r.status === "TERISI").length
    const kEmpty = k.rooms.filter((r) => r.status === "KOSONG").length
    const kMaintenance = k.rooms.filter((r) => r.status === "MAINTENANCE").length
    const kOccRate = kRooms > 0 ? Math.round((kOccupied / kRooms) * 100) : 0

    totalRooms += kRooms
    occupiedRooms += kOccupied
    emptyRooms += kEmpty
    maintenanceRooms += kMaintenance

    const cityKey = (k.city || "Lainnya").trim() || "Lainnya"
    const existingCity = cityMap.get(cityKey)
    if (existingCity) {
      existingCity.kostCount += 1
      existingCity.roomCount += kRooms
      existingCity.occupiedRooms += kOccupied
    } else {
      cityMap.set(cityKey, {
        city: cityKey,
        kostCount: 1,
        roomCount: kRooms,
        occupiedRooms: kOccupied,
      })
    }

    typeMap.set(k.type, (typeMap.get(k.type) || 0) + 1)

    let kActiveListings = 0
    let kViews = 0
    let kInquiries = 0
    for (const lst of k.listings) {
      activeListingsTotal += 1
      totalViews += lst.viewCount || 0
      totalInquiries += lst.inquiryCount || 0
      kViews += lst.viewCount || 0
      kInquiries += lst.inquiryCount || 0

      if (lst.status === "ACTIVE") {
        activeListings += 1
        kActiveListings += 1
      } else if (lst.status === "PENDING") pendingListings += 1
      else if (lst.status === "DRAFT") draftListings += 1
      else if (lst.status === "REJECTED") rejectedListings += 1
      else if (lst.status === "INACTIVE") inactiveListings += 1
    }

    const planName = k.subscription?.plan?.name || "Gratis"
    const subStatus = k.subscription?.status || "TRIAL"
    const planPrice = k.subscription?.plan?.priceMonthly || 0
    const isPayingOrTrial = subStatus === "ACTIVE" || subStatus === "TRIAL"

    if (isPayingOrTrial) {
      estimatedMrr += planPrice
    }

    if (subStatus === "ACTIVE") subscriptionStatusCounts.active += 1
    else if (subStatus === "TRIAL") subscriptionStatusCounts.trial += 1
    else if (subStatus === "PAST_DUE") subscriptionStatusCounts.pastDue += 1
    else subscriptionStatusCounts.canceledOrExpired += 1

    const existingPlan = planMap.get(planName)
    if (existingPlan) {
      existingPlan.count += 1
      existingPlan.mrr += isPayingOrTrial ? planPrice : 0
    } else {
      planMap.set(planName, {
        name: planName,
        count: 1,
        mrr: isPayingOrTrial ? planPrice : 0,
      })
    }

    const kPayments = paymentsByKost.get(k.id) || []
    const kWithdrawals = withdrawalsByKost.get(k.id) || []
    const walletMetrics = computeWalletMetricsForKost(kPayments, kWithdrawals)

    totalAvailableBalance += walletMetrics.availableBalance
    totalWaitingCheckInBalance += walletMetrics.waitingCheckInBalance
    totalWaitingCheckInCount += walletMetrics.waitingCheckInCount

    const kGatewayPayments = kPayments.filter((p) => isGatewayPaymentMethod(p.method))
    const kGatewayVolumeTotal = kGatewayPayments.reduce((sum, p) => {
      const paid = p.status === "SEBAGIAN" && p.paidAmount > 0 ? p.paidAmount : p.amount
      return sum + paid
    }, 0)

    const kPromoBookings = kPayments.filter((p) => p.isPromotionBooking)
    const kPromoFeeTotal = kPromoBookings.reduce(
      (sum, p) => sum + (p.refundStatus === "APPROVED" ? 0 : p.platformFee || 0),
      0
    )

    const kBankCompletedWithdrawals = kWithdrawals.filter(
      (w) => w.status === "SELESAI" && w.accountNumber !== "AUTO-DEBIT-DOMPET"
    )
    const kWithdrawalCompletedTotal = kBankCompletedWithdrawals.reduce(
      (sum, w) => sum + resolveWithdrawalNet(w),
      0
    )
    const kWithdrawalFeeTotal = kBankCompletedWithdrawals.reduce(
      (sum, w) => sum + (w.feeAmount || 0),
      0
    )

    return {
      kostId: k.id,
      kostName: k.name,
      kostCity: k.city,
      kostType: k.type,
      ownerName: k.owner.name,
      ownerEmail: k.owner.email,
      planName,
      subscriptionStatus: subStatus,
      planPriceMonthly: planPrice,
      totalRooms: kRooms,
      occupiedRooms: kOccupied,
      emptyRooms: kEmpty,
      maintenanceRooms: kMaintenance,
      occupancyRate: kOccRate,
      activeListings: kActiveListings,
      totalViews: kViews,
      totalInquiries: kInquiries,
      promoBookingsCount: kPromoBookings.length,
      promoFeeTotal: kPromoFeeTotal,
      gatewayVolumeTotal: kGatewayVolumeTotal,
      withdrawalCompletedTotal: kWithdrawalCompletedTotal,
      withdrawalFeeTotal: kWithdrawalFeeTotal,
      availableBalance: walletMetrics.availableBalance,
      waitingCheckInBalance: walletMetrics.waitingCheckInBalance,
      waitingCheckInCount: walletMetrics.waitingCheckInCount,
    }
  })

  // Bangun daftar transaksi terstruktur + total sepanjang waktu
  const transactions: SuperAdminReportTransaction[] = []
  let promoBookingsCount = 0
  let promoBookingsDp = 0
  let promoBookingsFull = 0
  let promoCommissionTotal = 0
  let gatewayVolumeTotal = 0
  let refundApprovedCount = 0
  let refundApprovedTotal = 0
  let refundRejectedCount = 0
  let guaranteePenaltyRetained = 0
  let pendingRefundCount = 0
  let pendingRefundAmount = 0

  for (const p of rawPayments) {
    const resolvedKostId = p.kostId || p.tenant.room?.kostId || null
    const resolvedKostName =
      (resolvedKostId ? allKostMap.get(resolvedKostId)?.name : null) || "Kost Mitra"
    const effectivePaid =
      p.status === "SEBAGIAN" && p.paidAmount > 0 ? p.paidAmount : p.amount
    const isPaidStatus = p.status === "LUNAS" || p.status === "SEBAGIAN"
    const isGateway = isGatewayPaymentMethod(p.method)

    if (p.refundStatus === "REQUESTED") {
      pendingRefundCount += 1
      pendingRefundAmount += p.refundAmount || 0
    } else if (p.refundStatus === "REJECTED") {
      refundRejectedCount += 1
    }

    if (isPaidStatus && isGateway) {
      gatewayVolumeTotal += effectivePaid
      if (p.isPromotionBooking) {
        promoBookingsCount += 1
        if (p.bookingType === "DP") promoBookingsDp += 1
        else promoBookingsFull += 1
        if (p.refundStatus !== "APPROVED") {
          promoCommissionTotal += p.platformFee || 0
        }
      }

      const txDate = p.paymentDate || p.createdAt
      const { year, month } = getWibYearMonth(txDate)
      const roomLabel = p.roomNumber || p.tenant.room?.number || "-"
      const commission = p.refundStatus === "APPROVED" ? 0 : p.platformFee || 0

      transactions.push({
        id: `pay-${p.id}`,
        dateIso: txDate.toISOString(),
        year,
        month,
        type: p.isPromotionBooking ? "PROMO_BOOKING" : "REGULAR_PAYMENT",
        kostId: resolvedKostId,
        kostName: resolvedKostName,
        actorName: p.tenant.name,
        description: `${p.isPromotionBooking ? "Reservasi Promosi" : "Pembayaran Tagihan"} Kamar ${roomLabel} (${p.periodLabel || `${p.month}/${p.year}`}) • ${p.method || "Online"}`,
        grossAmount: effectivePaid,
        platformRevenue: commission,
        netAmount: Math.max(0, effectivePaid - (p.guaranteeAmount || 0) - commission),
        guaranteeAmount: p.guaranteeAmount || 0,
        statusLabel: p.status === "SEBAGIAN" ? "DP Masuk" : "Lunas",
        bookingType: p.bookingType === "FULL" ? "FULL" : p.bookingType === "DP" ? "DP" : null,
        refundStatus: p.refundStatus || null,
      })
    }

    if (p.refundStatus === "APPROVED") {
      refundApprovedCount += 1
      refundApprovedTotal += p.refundAmount || 0
      const retained = Math.max(0, effectivePaid - (p.refundAmount || 0))
      guaranteePenaltyRetained += retained

      const refundDate = p.refundProcessedAt || p.updatedAt
      const { year, month } = getWibYearMonth(refundDate)
      const roomLabel = p.roomNumber || p.tenant.room?.number || "-"

      transactions.push({
        id: `ref-${p.id}`,
        dateIso: refundDate.toISOString(),
        year,
        month,
        type: "REFUND",
        kostId: resolvedKostId,
        kostName: resolvedKostName,
        actorName: p.tenant.name,
        description: `Refund Pembatalan Reservasi Kamar ${roomLabel} (${p.periodLabel || `${p.month}/${p.year}`}) • Potongan jaminan Rp ${retained.toLocaleString("id-ID")}`,
        grossAmount: effectivePaid,
        platformRevenue: 0,
        netAmount: p.refundAmount || 0,
        guaranteeAmount: retained,
        statusLabel: "Refund Selesai",
        bookingType: p.bookingType === "FULL" ? "FULL" : p.bookingType === "DP" ? "DP" : null,
        refundStatus: p.refundStatus,
      })
    }
  }

  let withdrawalFeeTotal = 0
  let bankWithdrawalTotal = 0
  let saasWalletTotal = 0
  let pendingWithdrawalNet = 0
  let pendingWithdrawalGross = 0
  let pendingWithdrawalCount = 0

  for (const w of rawWithdrawals) {
    const isAutoDebit = w.accountNumber === "AUTO-DEBIT-DOMPET"
    const netTransfer = resolveWithdrawalNet(w)

    if ((w.status === "PENDING" || w.status === "DIPROSES") && !isAutoDebit) {
      pendingWithdrawalCount += 1
      pendingWithdrawalGross += w.amount
      pendingWithdrawalNet += netTransfer
    }

    if (w.status === "SELESAI") {
      const wdDate = w.processedAt || w.requestedAt
      const { year, month } = getWibYearMonth(wdDate)

      if (isAutoDebit) {
        saasWalletTotal += w.amount
        transactions.push({
          id: `saas-${w.id}`,
          dateIso: wdDate.toISOString(),
          year,
          month,
          type: "SAAS_WALLET",
          kostId: w.kostId,
          kostName: w.kost.name,
          actorName: w.kost.owner.name,
          description: w.notes || "Auto-debit Langganan SaaS via Dompet Kost",
          grossAmount: w.amount,
          platformRevenue: w.amount,
          netAmount: w.amount,
          guaranteeAmount: 0,
          statusLabel: "Lunas (Dompet)",
          bookingType: null,
          refundStatus: null,
        })
      } else {
        bankWithdrawalTotal += netTransfer
        withdrawalFeeTotal += w.feeAmount || 0
        transactions.push({
          id: `wd-${w.id}`,
          dateIso: wdDate.toISOString(),
          year,
          month,
          type: "WITHDRAWAL",
          kostId: w.kostId,
          kostName: w.kost.name,
          actorName: w.kost.owner.name,
          description: `Tarik Saldo ke ${w.bankName} (${w.accountNumber} a.n. ${w.accountHolder})`,
          grossAmount: w.amount,
          platformRevenue: w.feeAmount || 0,
          netAmount: netTransfer,
          guaranteeAmount: 0,
          statusLabel: "Ditransfer",
          bookingType: null,
          refundStatus: null,
        })
      }
    }
  }

  transactions.sort(
    (a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime()
  )

  const currentYear = getWibYearMonth(new Date()).year
  const yearSet = new Set<number>([currentYear])
  for (const tx of transactions) {
    yearSet.add(tx.year)
  }
  const availableYears = Array.from(yearSet).sort((a, b) => b - a)

  return {
    platformName: platformSetting?.platformName || "NgekostHub",
    generatedAtIso: new Date().toISOString(),
    availableYears,
    withdrawalFeeConfig,
    snapshot: {
      totalKosts: partnerKosts.length,
      activeKosts: partnerKosts.filter((k) => k.isActive).length,
      totalRooms,
      occupiedRooms,
      emptyRooms,
      maintenanceRooms,
      occupancyRate:
        totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0,
      totalUsers: users.length,
      ownerUsers: users.filter((u) => u.role === "ADMIN").length,
      staffUsers: users.filter((u) => u.role === "PETUGAS").length,
      superAdminUsers: users.filter((u) => u.role === "SUPER_ADMIN").length,
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t) => t.status === "AKTIF").length,
      inactiveTenants: tenants.filter((t) => t.status !== "AKTIF").length,
      estimatedMrr,
      planDistribution: Array.from(planMap.values()).sort(
        (a, b) => b.count - a.count
      ),
      subscriptionStatusCounts,
      cityDistribution: Array.from(cityMap.values()).sort(
        (a, b) => b.kostCount - a.kostCount || b.roomCount - a.roomCount
      ),
      kostTypeDistribution: Array.from(typeMap.entries()).map(
        ([type, count]) => ({ type, count })
      ),
      listingStats: {
        total: activeListingsTotal,
        active: activeListings,
        pending: pendingListings,
        draft: draftListings,
        rejected: rejectedListings,
        inactive: inactiveListings,
        totalViews,
        totalInquiries,
      },
      walletOverview: {
        totalAvailableBalance,
        totalWaitingCheckInBalance,
        totalWaitingCheckInCount,
        pendingWithdrawalNet,
        pendingWithdrawalGross,
        pendingWithdrawalCount,
        pendingRefundAmount,
        pendingRefundCount,
      },
      allTimeTotals: {
        promoBookingsCount,
        promoBookingsDp,
        promoBookingsFull,
        promoCommissionTotal,
        withdrawalFeeTotal,
        saasWalletTotal,
        gatewayVolumeTotal,
        bankWithdrawalTotal,
        refundApprovedCount,
        refundApprovedTotal,
        refundRejectedCount,
        guaranteePenaltyRetained,
      },
    },
    partnerReports,
    transactions,
  }
}
