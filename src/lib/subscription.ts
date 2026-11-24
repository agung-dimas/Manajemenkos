import prisma from "@/lib/prisma"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { SUBSCRIPTION_FEATURES } from "@/src/lib/subscription-features"

export { SUBSCRIPTION_FEATURES }

export const FREE_PLAN_MAX_ROOMS = 5
export const FREE_PLAN_MAX_LOCATIONS = 1

const DEFAULT_PLANS = [
  {
    name: "Gratis",
    description:
      "Manajemen internal kost dasar (hingga 5 kamar). Belum termasuk halaman katalog iklan publik.",
    priceMonthly: 0,
    price3Months: 0,
    price6Months: 0,
    priceYearly: 0,
    maxLocations: FREE_PLAN_MAX_LOCATIONS,
    maxRooms: FREE_PLAN_MAX_ROOMS,
    maxStaff: 1,
    storageLimitMb: 100,
    enabledFeatures: [],
  },
  {
    name: "Basic",
    description:
      "Tampil di direktori iklan depan & halaman katalog /kost/[slug], hingga 25 kamar & pengingat otomatis.",
    priceMonthly: 59000,
    price3Months: 165000,
    price6Months: 315000,
    priceYearly: 590000,
    maxLocations: 1,
    maxRooms: 25,
    maxStaff: 1,
    storageLimitMb: 500,
    enabledFeatures: [
      SUBSCRIPTION_FEATURES.EMAIL_REMINDER,
      SUBSCRIPTION_FEATURES.PUBLIC_LISTING,
    ],
  },
  {
    name: "Pro",
    description:
      "Prioritas paling atas (Pinned) di halaman pencarian + badge Mitra PRO, hingga 100 kamar & 3 lokasi.",
    priceMonthly: 149000,
    price3Months: 419000,
    price6Months: 799000,
    priceYearly: 1490000,
    maxLocations: 3,
    maxRooms: 100,
    maxStaff: 3,
    storageLimitMb: 2048,
    enabledFeatures: [
      SUBSCRIPTION_FEATURES.EMAIL_REMINDER,
      SUBSCRIPTION_FEATURES.PUBLIC_LISTING,
      SUBSCRIPTION_FEATURES.PAYMENT_GATEWAY,
      SUBSCRIPTION_FEATURES.ADVANCED_REPORTS,
      SUBSCRIPTION_FEATURES.MULTI_USER,
    ],
  },
]

export async function ensureSubscriptionPlans() {
  const existingCount = await prisma.subscriptionPlan.count()
  if (existingCount > 0) return

  for (const plan of DEFAULT_PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { name: plan.name },
      update: {},
      create: plan,
    })
  }
}

export async function ensureKostSubscription(kostId: string) {
  await ensureSubscriptionPlans()
  const [allPlans, kostInfo] = await Promise.all([
    prisma.subscriptionPlan.findMany({ orderBy: { priceMonthly: "asc" } }),
    prisma.kost.findUnique({ where: { id: kostId }, select: { slug: true } }),
  ])
  const activePlans = allPlans.filter((p) => p.isActive)
  const pool = activePlans.length > 0 ? activePlans : allPlans
  const freePlan = pool.find((p) => p.priceMonthly === 0) || pool[0]
  const basicPlan =
    pool.find((p) => p.name.toLowerCase() === "basic") ||
    pool.find((p) => p.priceMonthly > 0) ||
    freePlan
  if (!freePlan) throw new Error("Paket langganan belum tersedia.")

  const isLegacyBuWati = kostInfo?.slug === "kost-bu-wati"
  const initialPlanId = isLegacyBuWati && basicPlan ? basicPlan.id : freePlan.id

  let sub = await prisma.kostSubscription.upsert({
    where: { kostId },
    update: {},
    create: {
      kostId,
      planId: initialPlanId,
      status: isLegacyBuWati ? "ACTIVE" : "TRIAL",
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      ...(isLegacyBuWati
        ? { currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
        : {}),
    },
    include: { plan: true },
  })

  // Jika Kost Bu Wati sebelumnya terbuat otomatis sebagai TRIAL Gratis, naikkan ke Basic ACTIVE
  if (
    isLegacyBuWati &&
    basicPlan &&
    basicPlan.id !== freePlan.id &&
    sub.status === "TRIAL" &&
    sub.plan.priceMonthly === 0
  ) {
    sub = await prisma.kostSubscription.update({
      where: { id: sub.id },
      data: {
        planId: basicPlan.id,
        status: "ACTIVE",
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      include: { plan: true },
    })
  }

  // Auto-check kedaluwarsa jika periode berbayar sudah lewat tanggal berakhirnya
  const now = new Date()
  if (
    sub.status === "ACTIVE" &&
    sub.plan.priceMonthly > 0 &&
    sub.currentPeriodEnd &&
    sub.currentPeriodEnd < now
  ) {
    sub = await prisma.kostSubscription.update({
      where: { id: sub.id },
      data: { status: "EXPIRED" },
      include: { plan: true },
    })
  }

  return sub
}

export async function ensureAllKostSubscriptions() {
  await ensureSubscriptionPlans()

  // Hapus otomatis record Kost kosong yang tidak sengaja terbuat untuk akun SUPER_ADMIN
  await prisma.kost.deleteMany({
    where: {
      owner: { role: "SUPER_ADMIN" },
      rooms: { none: {} },
    },
  })

  const kosts = await prisma.kost.findMany({
    where: {
      owner: { role: { not: "SUPER_ADMIN" } },
    },
    select: { id: true },
  })
  for (const kost of kosts) {
    await ensureKostSubscription(kost.id)
  }
}

export async function getActiveSubscription() {
  const user = await getCurrentUserWithKost()
  if (!user?.kost) return null
  return ensureKostSubscription(user.kost.id)
}

export async function canUseFeature(feature: string) {
  const subscription = await getActiveSubscription()
  if (!subscription) return false
  if (
    subscription.status === "CANCELED" ||
    subscription.status === "EXPIRED" ||
    subscription.status === "PAST_DUE"
  ) {
    return false
  }
  return subscription.plan.enabledFeatures.includes(feature)
}

export async function getSubscriptionUsage(kostId: string) {
  const kost = await prisma.kost.findUnique({
    where: { id: kostId },
    select: { ownerId: true },
  })
  if (!kost) return { locations: 0, rooms: 0 }

  const [locations, rooms] = await Promise.all([
    prisma.kost.count({ where: { ownerId: kost.ownerId } }),
    prisma.room.count({ where: { kostId } }),
  ])
  return { locations, rooms }
}

/**
 * Menghitung status kuota efektif kost, termasuk penanganan saat masa langganan habis (EXPIRED/CANCELED)
 * dan jumlah kamar yang dikelola saat ini melebihi batas kuota gratis (Over-Quota Soft-Lock).
 */
export async function getKostSubscriptionSummary(targetKostId?: string) {
  let kostId = targetKostId
  if (!kostId) {
    const user = await getCurrentUserWithKost()
    if (!user?.kost) return null
    kostId = user.kost.id
  }

  const [subscription, usage] = await Promise.all([
    ensureKostSubscription(kostId),
    getSubscriptionUsage(kostId),
  ])

  const isExpiredOrSuspended =
    subscription.status === "EXPIRED" ||
    subscription.status === "CANCELED" ||
    subscription.status === "PAST_DUE"

  // Jika langganan habis/ditangguhkan, kuota efektif kembali ke kuota Paket Gratis di DB (fallback default 5 kamar, 1 lokasi)
  // Data lama tidak dihapus (tetap aman), namun terkena soft-lock jika melebihi kuota efektif
  let effectiveMaxRooms = subscription.plan.maxRooms
  let effectiveMaxLocations = subscription.plan.maxLocations

  if (isExpiredOrSuspended) {
    const freePlan = await prisma.subscriptionPlan.findFirst({
      where: { priceMonthly: 0 },
      orderBy: { createdAt: "asc" },
    })
    effectiveMaxRooms = freePlan?.maxRooms ?? FREE_PLAN_MAX_ROOMS
    effectiveMaxLocations = freePlan?.maxLocations ?? FREE_PLAN_MAX_LOCATIONS
  }

  const isOverRoomQuota = usage.rooms > effectiveMaxRooms
  const isAtRoomQuota = usage.rooms >= effectiveMaxRooms
  const overQuotaRoomCount = Math.max(0, usage.rooms - effectiveMaxRooms)

  const endDate = subscription.currentPeriodEnd || subscription.trialEndsAt
  const daysRemaining = endDate
    ? Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null

  const hasPublicListingAccess =
    !isExpiredOrSuspended &&
    subscription.plan.enabledFeatures.includes(SUBSCRIPTION_FEATURES.PUBLIC_LISTING)

  return {
    subscription,
    usage,
    isExpiredOrSuspended,
    effectiveMaxRooms,
    effectiveMaxLocations,
    isOverRoomQuota,
    isAtRoomQuota,
    overQuotaRoomCount,
    daysRemaining,
    hasPublicListingAccess,
  }
}

export async function getDefaultPlans() {
  await ensureSubscriptionPlans()
  return prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: [{ priceMonthly: "asc" }, { createdAt: "asc" }],
  })
}

export async function getAllPlansForAdmin() {
  await ensureSubscriptionPlans()
  return prisma.subscriptionPlan.findMany({
    orderBy: [{ priceMonthly: "asc" }, { createdAt: "asc" }],
    include: {
      _count: { select: { subscriptions: true } },
      subscriptions: {
        where: { status: { in: ["ACTIVE", "TRIAL"] } },
        select: { id: true },
      },
    },
  })
}
