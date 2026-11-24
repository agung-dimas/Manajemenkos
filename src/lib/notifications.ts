// src/lib/notifications.ts
import { randomUUID } from "crypto"
import prisma from "@/lib/prisma"

export type NotificationAudience = "USER" | "TENANT"

export type NotificationCategory =
  | "WALLET"
  | "BOOKING"
  | "REFUND"
  | "SUBSCRIPTION"
  | "LISTING"
  | "PAYMENT"
  | "GENERAL"

export interface AppNotificationItem {
  id: string
  title: string
  message: string
  href: string
  category: NotificationCategory
  isRead: boolean
  createdAt: string
}

interface StoredTenantNotification {
  id: string
  title: string
  message: string
  href?: string
  isRead: boolean
  createdAt: string
}

const TENANT_NOTIF_PREFIX = "tenant_notifications:"
const MAX_TENANT_NOTIFICATIONS = 40

export function inferNotificationMeta(
  title: string,
  message: string,
  role: "OWNER" | "SUPER_ADMIN" | "TENANT"
): { category: NotificationCategory; href: string } {
  const combined = `${title} ${message}`.toLowerCase()

  if (role === "TENANT") {
    if (combined.includes("refund") || combined.includes("pembatalan")) {
      return { category: "REFUND", href: "/tenant/dashboard" }
    }
    if (combined.includes("reservasi") || combined.includes("kamar")) {
      return { category: "BOOKING", href: "/tenant/dashboard" }
    }
    if (
      combined.includes("pembayaran") ||
      combined.includes("tagihan") ||
      combined.includes("lunas") ||
      combined.includes("kuitansi")
    ) {
      return { category: "PAYMENT", href: "/tenant/dashboard" }
    }
    return { category: "GENERAL", href: "/tenant/dashboard" }
  }

  if (role === "SUPER_ADMIN") {
    if (combined.includes("pencairan") || combined.includes("tarik saldo")) {
      return { category: "WALLET", href: "/super-admin/pencairan" }
    }
    if (combined.includes("refund") || combined.includes("pembatalan")) {
      return { category: "REFUND", href: "/super-admin/refunds" }
    }
    if (combined.includes("iklan") || combined.includes("promosi")) {
      return { category: "LISTING", href: "/super-admin/subscriptions?tab=listings" }
    }
    if (
      combined.includes("langganan") ||
      combined.includes("paket") ||
      combined.includes("lokasi kost")
    ) {
      return { category: "SUBSCRIPTION", href: "/super-admin/subscriptions" }
    }
    return { category: "GENERAL", href: "/super-admin" }
  }

  // OWNER (ADMIN / PETUGAS)
  if (
    combined.includes("pencairan") ||
    combined.includes("ditransfer") ||
    combined.includes("tarik saldo")
  ) {
    return { category: "WALLET", href: "/dashboard/pencairan" }
  }
  if (combined.includes("refund") || combined.includes("pembatalan")) {
    return { category: "REFUND", href: "/dashboard/reservasi" }
  }
  if (combined.includes("reservasi") || combined.includes("booking")) {
    return { category: "BOOKING", href: "/dashboard/reservasi" }
  }
  if (
    combined.includes("pembayaran") ||
    combined.includes("tagihan") ||
    combined.includes("bukti transfer") ||
    combined.includes("pelunasan")
  ) {
    return { category: "PAYMENT", href: "/dashboard/pembayaran" }
  }
  if (combined.includes("iklan") || combined.includes("promosi")) {
    return { category: "LISTING", href: "/dashboard/promosi" }
  }
  if (
    combined.includes("langganan") ||
    combined.includes("paket") ||
    combined.includes("status kost") ||
    combined.includes("visibilitas kost")
  ) {
    return { category: "SUBSCRIPTION", href: "/dashboard/langganan" }
  }

  return { category: "GENERAL", href: "/dashboard" }
}

export async function notifyUser(params: {
  userId: string
  title: string
  message: string
}) {
  if (!params.userId) return
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId,
        title: params.title.trim(),
        message: params.message.trim(),
      },
    })
  } catch (err) {
    console.warn("[notifyUser] Warning:", err)
  }
}

export async function notifySuperAdmins(params: {
  title: string
  message: string
}) {
  try {
    const admins = await prisma.user.findMany({
      where: { role: "SUPER_ADMIN" },
      select: { id: true },
    })
    if (admins.length === 0) return

    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: params.title.trim(),
        message: params.message.trim(),
      })),
    })
  } catch (err) {
    console.warn("[notifySuperAdmins] Warning:", err)
  }
}

export async function notifyTenant(params: {
  tenantId: string
  title: string
  message: string
  href?: string
}) {
  if (!params.tenantId) return
  const key = `${TENANT_NOTIF_PREFIX}${params.tenantId}`

  try {
    const existing = await prisma.systemSetting.findUnique({
      where: { key },
    })

    let list: StoredTenantNotification[] = []
    if (existing?.value) {
      try {
        const parsed = JSON.parse(existing.value)
        if (Array.isArray(parsed)) list = parsed
      } catch {
        list = []
      }
    }

    const newItem: StoredTenantNotification = {
      id: randomUUID(),
      title: params.title.trim(),
      message: params.message.trim(),
      href: params.href || "/tenant/dashboard",
      isRead: false,
      createdAt: new Date().toISOString(),
    }

    const nextList = [newItem, ...list].slice(0, MAX_TENANT_NOTIFICATIONS)

    await prisma.systemSetting.upsert({
      where: { key },
      update: { value: JSON.stringify(nextList) },
      create: { key, value: JSON.stringify(nextList) },
    })
  } catch (err) {
    console.warn("[notifyTenant] Warning:", err)
  }
}

export async function getUserNotifications(
  userId: string,
  role: "OWNER" | "SUPER_ADMIN",
  limit = 25
): Promise<{ items: AppNotificationItem[]; unreadCount: number }> {
  try {
    const [rows, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ])

    const items: AppNotificationItem[] = rows.map((row) => {
      const meta = inferNotificationMeta(row.title, row.message, role)
      return {
        id: row.id,
        title: row.title,
        message: row.message,
        href: meta.href,
        category: meta.category,
        isRead: row.isRead,
        createdAt: row.createdAt.toISOString(),
      }
    })

    return { items, unreadCount }
  } catch (err) {
    console.warn("[getUserNotifications] Warning:", err)
    return { items: [], unreadCount: 0 }
  }
}

async function buildInitialTenantHistorySeed(
  tenantId: string
): Promise<StoredTenantNotification[]> {
  try {
    const payments = await prisma.payment.findMany({
      where: { tenantId },
      orderBy: { updatedAt: "desc" },
      take: 5,
    })

    const formatRp = (val: number) =>
      new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      }).format(val || 0)

    const items: StoredTenantNotification[] = []

    for (const p of payments) {
      if (p.refundStatus === "APPROVED") {
        items.push({
          id: `seed-refund-approved-${p.id}`,
          title: "Pengembalian Dana (Refund) Selesai",
          message:
            p.refundAmount > 0
              ? `Pengajuan pembatalan reservasi ${p.periodLabel || ""} telah disetujui dan dana refund sebesar ${formatRp(p.refundAmount)} telah diproses.`
              : `Reservasi periode ${p.periodLabel || ""} telah ditutup/dibatalkan.`,
          href: "/tenant/dashboard",
          isRead: true,
          createdAt: (p.refundProcessedAt || p.updatedAt).toISOString(),
        })
      } else if (p.refundStatus === "REQUESTED") {
        items.push({
          id: `seed-refund-req-${p.id}`,
          title: "Pengajuan Refund Sedang Diverifikasi",
          message: `Permintaan pembatalan & refund sebesar ${formatRp(p.refundAmount)} sedang ditinjau oleh Super Admin.`,
          href: "/tenant/dashboard",
          isRead: true,
          createdAt: p.updatedAt.toISOString(),
        })
      } else if (p.refundStatus === "REJECTED") {
        items.push({
          id: `seed-refund-rej-${p.id}`,
          title: "Pengajuan Pembatalan Ditolak",
          message: `Pengajuan pembatalan reservasi periode ${p.periodLabel || ""} ditolak. Kamar dan reservasi Anda tetap aktif.`,
          href: "/tenant/dashboard",
          isRead: true,
          createdAt: (p.refundProcessedAt || p.updatedAt).toISOString(),
        })
      } else if (p.status === "LUNAS") {
        items.push({
          id: `seed-paid-${p.id}`,
          title: "Pembayaran Sewa Lunas",
          message: `Pembayaran sewa sebesar ${formatRp(p.paidAmount || p.amount)} (${p.periodLabel || "Sewa Kost"}) telah terkonfirmasi lunas.`,
          href: "/tenant/dashboard",
          isRead: true,
          createdAt: (p.paymentDate || p.updatedAt).toISOString(),
        })
      } else if (p.status === "SEBAGIAN") {
        items.push({
          id: `seed-dp-${p.id}`,
          title: "Reservasi DP Kamar Aktif",
          message: `Pembayaran DP sebesar ${formatRp(p.paidAmount)} (${p.periodLabel || "Reservasi Kamar"}) telah diterima.`,
          href: "/tenant/dashboard",
          isRead: true,
          createdAt: (p.paymentDate || p.updatedAt).toISOString(),
        })
      }
    }

    return items
  } catch {
    return []
  }
}

export async function getTenantNotifications(
  tenantId: string,
  limit = 25
): Promise<{ items: AppNotificationItem[]; unreadCount: number }> {
  if (!tenantId) return { items: [], unreadCount: 0 }
  const key = `${TENANT_NOTIF_PREFIX}${tenantId}`

  try {
    const existing = await prisma.systemSetting.findUnique({
      where: { key },
    })

    let list: StoredTenantNotification[] = []
    if (!existing) {
      list = await buildInitialTenantHistorySeed(tenantId)
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value: JSON.stringify(list) },
        create: { key, value: JSON.stringify(list) },
      })
    } else if (existing.value) {
      try {
        const parsed = JSON.parse(existing.value)
        if (Array.isArray(parsed)) list = parsed
      } catch {
        list = []
      }
    }

    const unreadCount = list.filter((n) => !n.isRead).length
    const items: AppNotificationItem[] = list.slice(0, limit).map((item) => {
      const meta = inferNotificationMeta(item.title, item.message, "TENANT")
      return {
        id: item.id,
        title: item.title,
        message: item.message,
        href: item.href || meta.href,
        category: meta.category,
        isRead: Boolean(item.isRead),
        createdAt: item.createdAt,
      }
    })

    return { items, unreadCount }
  } catch (err) {
    console.warn("[getTenantNotifications] Warning:", err)
    return { items: [], unreadCount: 0 }
  }
}

export async function markTenantNotificationRead(
  tenantId: string,
  notificationId?: string
) {
  if (!tenantId) return
  const key = `${TENANT_NOTIF_PREFIX}${tenantId}`

  const existing = await prisma.systemSetting.findUnique({ where: { key } })
  if (!existing?.value) return

  let list: StoredTenantNotification[] = []
  try {
    const parsed = JSON.parse(existing.value)
    if (Array.isArray(parsed)) list = parsed
  } catch {
    return
  }

  const nextList = list.map((item) =>
    !notificationId || item.id === notificationId
      ? { ...item, isRead: true }
      : item
  )

  await prisma.systemSetting.update({
    where: { key },
    data: { value: JSON.stringify(nextList) },
  })
}
