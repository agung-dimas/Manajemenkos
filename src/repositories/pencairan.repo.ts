import prisma from "@/lib/prisma"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getWithdrawalFeeConfig } from "@/src/actions/settings.action"
import { evaluateReservationFundStatus } from "@/src/lib/booking-policy"

export interface WalletPaymentInput {
  amount: number
  paidAmount: number
  status: string
  method: string | null
  paymentDate: Date | null
  isPromotionBooking: boolean
  guaranteeAmount: number
  platformFee: number
  refundStatus: string | null
  refundAmount: number
  tenant: {
    joinDate: Date
  }
}

export interface WalletWithdrawalInput {
  amount: number
  feeAmount: number
  status: string
}

export function isGatewayPaymentMethod(method: string | null) {
  const m = (method || "").toLowerCase()
  return (
    m.includes("midtrans") ||
    m.includes("pakasir") ||
    m.includes("online") ||
    m.includes("qris") ||
    m.includes("virtual") ||
    m.includes("transfer")
  )
}

function getEffectivePaid(p: Pick<WalletPaymentInput, "status" | "paidAmount" | "amount">) {
  return p.status === "SEBAGIAN" && p.paidAmount > 0 ? p.paidAmount : p.amount
}

export function computeWalletMetricsForKost<
  TPayment extends WalletPaymentInput,
  TWithdrawal extends WalletWithdrawalInput,
>(paidPayments: TPayment[], withdrawals: TWithdrawal[]) {
  const gatewayPayments = paidPayments.filter((p) => isGatewayPaymentMethod(p.method))
  const directCashPayments = paidPayments.filter((p) => !isGatewayPaymentMethod(p.method))

  const enrichedGatewayPayments = gatewayPayments.map((p) => {
    const fundStatus = evaluateReservationFundStatus({
      isPromotionBooking: p.isPromotionBooking,
      joinDate: p.tenant.joinDate,
      refundStatus: p.refundStatus,
    })
    return {
      ...p,
      fundStatus,
    }
  })

  const releasedGatewayPayments = enrichedGatewayPayments.filter(
    (p) => p.fundStatus.isReleased
  )
  const waitingGatewayPayments = enrichedGatewayPayments.filter(
    (p) => !p.fundStatus.isReleased
  )

  const totalGuaranteeDeposit = enrichedGatewayPayments.reduce((sum, p) => {
    if (p.refundStatus === "APPROVED") return sum
    const effectivePaid = getEffectivePaid(p)
    return sum + Math.min(effectivePaid, p.guaranteeAmount || 0)
  }, 0)

  const totalGrossGatewayIncome = releasedGatewayPayments.reduce((sum, p) => {
    const effectivePaid = getEffectivePaid(p)
    if (p.refundStatus === "APPROVED") {
      return sum + Math.max(0, effectivePaid - (p.refundAmount || 0))
    }
    return sum + Math.max(0, effectivePaid - (p.guaranteeAmount || 0))
  }, 0)

  const totalPlatformFee = releasedGatewayPayments.reduce(
    (sum, p) => sum + (p.refundStatus === "APPROVED" ? 0 : p.platformFee || 0),
    0
  )
  const totalGatewayIncome = Math.max(0, totalGrossGatewayIncome - totalPlatformFee)

  // Saldo reservasi yang masih menunggu penyewa masuk kos (H+1 setelah tanggal mulai kos)
  const waitingCheckInBalance = waitingGatewayPayments.reduce((sum, p) => {
    const effectivePaid = getEffectivePaid(p)
    if (p.refundStatus === "REQUESTED") {
      return sum + Math.max(0, effectivePaid - (p.refundAmount || 0))
    }
    const rentGross = Math.max(0, effectivePaid - (p.guaranteeAmount || 0))
    const promoFee = p.platformFee || 0
    return sum + Math.max(0, rentGross - promoFee)
  }, 0)
  const waitingCheckInCount = waitingGatewayPayments.length

  const totalDirectCash = directCashPayments.reduce(
    (sum, p) => sum + getEffectivePaid(p),
    0
  )

  const completedWithdrawals = withdrawals.filter((w) => w.status === "SELESAI")
  const pendingWithdrawals = withdrawals.filter(
    (w) => w.status === "PENDING" || w.status === "DIPROSES"
  )

  const totalWithdrawn = completedWithdrawals.reduce((sum, w) => sum + w.amount, 0)
  const totalWithdrawalFees = completedWithdrawals.reduce(
    (sum, w) => sum + (w.feeAmount || 0),
    0
  )
  const totalPendingWithdrawal = pendingWithdrawals.reduce(
    (sum, w) => sum + w.amount,
    0
  )

  const availableBalance = Math.max(
    0,
    totalGatewayIncome - totalWithdrawn - totalPendingWithdrawal
  )

  return {
    enrichedGatewayPayments,
    totalGrossGatewayIncome,
    totalGuaranteeDeposit,
    totalPlatformFee,
    totalGatewayIncome,
    waitingCheckInBalance,
    waitingCheckInCount,
    totalDirectCash,
    totalWithdrawn,
    totalWithdrawalFees,
    totalPendingWithdrawal,
    pendingCount: pendingWithdrawals.length,
    availableBalance,
  }
}

export async function getKostWalletSummary() {
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost || !userWithKost.kost) {
    return null
  }

  const kost = userWithKost.kost
  const isSuperAdmin =
    userWithKost.role === "SUPER_ADMIN" ||
    userWithKost.email.toLowerCase() === "wati@gmail.com"

  // Ambil seluruh pembayaran LUNAS maupun DP (SEBAGIAN) milik kost ini + riwayat pencairan + konfigurasi fee
  const [paidPayments, withdrawals, withdrawalFeeConfig, allPlatformWithdrawals] =
    await Promise.all([
      prisma.payment.findMany({
        where: {
          status: { in: ["LUNAS", "SEBAGIAN"] },
          OR: [
            { kostId: kost.id },
            {
              tenant: {
                room: {
                  kostId: kost.id,
                },
              },
            },
          ],
        },
        include: {
          tenant: {
            include: {
              room: true,
            },
          },
        },
        orderBy: { paymentDate: "desc" },
      }),
      prisma.withdrawal.findMany({
        where: { kostId: kost.id },
        orderBy: { createdAt: "desc" },
      }),
      getWithdrawalFeeConfig(),
      isSuperAdmin
        ? prisma.withdrawal.findMany({
            include: {
              kost: {
                include: {
                  owner: {
                    select: { name: true, email: true },
                  },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
    ])

  const metrics = computeWalletMetricsForKost(paidPayments, withdrawals)

  return {
    kost,
    ownerName: userWithKost.name,
    isSuperAdmin,
    withdrawalFeeConfig,
    totalGrossGatewayIncome: metrics.totalGrossGatewayIncome,
    totalGuaranteeDeposit: metrics.totalGuaranteeDeposit,
    totalPlatformFee: metrics.totalPlatformFee,
    totalGatewayIncome: metrics.totalGatewayIncome,
    waitingCheckInBalance: metrics.waitingCheckInBalance,
    waitingCheckInCount: metrics.waitingCheckInCount,
    totalDirectCash: metrics.totalDirectCash,
    totalWithdrawn: metrics.totalWithdrawn,
    totalWithdrawalFees: metrics.totalWithdrawalFees,
    totalPendingWithdrawal: metrics.totalPendingWithdrawal,
    availableBalance: metrics.availableBalance,
    gatewayPayments: metrics.enrichedGatewayPayments.slice(0, 10),
    withdrawals,
    allPlatformWithdrawals,
  }
}

export async function getSuperAdminPencairanData() {
  const [kosts, allPaidPayments, withdrawals, withdrawalFeeConfig] = await Promise.all([
    prisma.kost.findMany({
      where: {
        owner: { role: { not: "SUPER_ADMIN" } },
      },
      select: {
        id: true,
        name: true,
        city: true,
        phone: true,
        bankName: true,
        accountNumber: true,
        accountHolder: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.payment.findMany({
      where: {
        status: { in: ["LUNAS", "SEBAGIAN"] },
      },
      select: {
        id: true,
        kostId: true,
        amount: true,
        paidAmount: true,
        status: true,
        method: true,
        paymentDate: true,
        isPromotionBooking: true,
        guaranteeAmount: true,
        platformFee: true,
        refundStatus: true,
        refundAmount: true,
        tenant: {
          select: {
            joinDate: true,
            room: {
              select: {
                kostId: true,
              },
            },
          },
        },
      },
    }),
    prisma.withdrawal.findMany({
      include: {
        kost: {
          select: {
            id: true,
            name: true,
            city: true,
            phone: true,
            bankName: true,
            accountNumber: true,
            accountHolder: true,
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    getWithdrawalFeeConfig(),
  ])

  const paymentsByKost = new Map<string, (typeof allPaidPayments)[number][]>()
  for (const p of allPaidPayments) {
    const resolvedKostId = p.kostId || p.tenant.room?.kostId
    if (!resolvedKostId) continue
    const list = paymentsByKost.get(resolvedKostId)
    if (list) {
      list.push(p)
    } else {
      paymentsByKost.set(resolvedKostId, [p])
    }
  }

  const withdrawalsByKost = new Map<string, (typeof withdrawals)[number][]>()
  for (const w of withdrawals) {
    const list = withdrawalsByKost.get(w.kostId)
    if (list) {
      list.push(w)
    } else {
      withdrawalsByKost.set(w.kostId, [w])
    }
  }

  const partnerWallets = kosts.map((k) => {
    const kostPayments = paymentsByKost.get(k.id) || []
    const kostWithdrawals = withdrawalsByKost.get(k.id) || []
    const metrics = computeWalletMetricsForKost(kostPayments, kostWithdrawals)

    return {
      kostId: k.id,
      kostName: k.name,
      kostCity: k.city,
      kostPhone: k.phone,
      ownerName: k.owner.name,
      ownerEmail: k.owner.email,
      bankName: k.bankName || null,
      accountNumber: k.accountNumber || null,
      accountHolder: k.accountHolder || null,
      availableBalance: metrics.availableBalance,
      waitingCheckInBalance: metrics.waitingCheckInBalance,
      waitingCheckInCount: metrics.waitingCheckInCount,
      totalPendingWithdrawal: metrics.totalPendingWithdrawal,
      pendingCount: metrics.pendingCount,
      totalWithdrawn: metrics.totalWithdrawn,
      totalWithdrawalFees: metrics.totalWithdrawalFees,
      totalGatewayIncome: metrics.totalGatewayIncome,
      totalPlatformPromoFee: metrics.totalPlatformFee,
    }
  })

  return {
    withdrawals,
    partnerWallets,
    withdrawalFeeConfig,
  }
}
