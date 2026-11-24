"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { verifyTenantSession } from "@/src/lib/tenant-auth"
import {
  getTenantNotifications,
  getUserNotifications,
  markTenantNotificationRead,
  type NotificationAudience,
} from "@/src/lib/notifications"

async function resolveCurrentTenantId(): Promise<string | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get("tenant_session")?.value
  return verifyTenantSession(token)
}

async function resolveCurrentPlatformUser(): Promise<{
  id: string
  role: "ADMIN" | "PETUGAS" | "SUPER_ADMIN"
} | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, role: true },
  })
  return dbUser
}

export async function fetchLatestNotificationsAction(
  audience: NotificationAudience
) {
  if (audience === "TENANT") {
    const tenantId = await resolveCurrentTenantId()
    if (!tenantId) return { items: [], unreadCount: 0 }
    return getTenantNotifications(tenantId)
  }

  const dbUser = await resolveCurrentPlatformUser()
  if (!dbUser) return { items: [], unreadCount: 0 }

  return getUserNotifications(
    dbUser.id,
    dbUser.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "OWNER"
  )
}

export async function markNotificationReadAction(
  notificationId: string,
  audience: NotificationAudience
) {
  try {
    if (audience === "TENANT") {
      const tenantId = await resolveCurrentTenantId()
      if (!tenantId) return { success: false }
      await markTenantNotificationRead(tenantId, notificationId)
      revalidatePath("/tenant/dashboard", "layout")
      return { success: true }
    }

    const dbUser = await resolveCurrentPlatformUser()
    if (!dbUser) return { success: false }

    await prisma.notification.updateMany({
      where: { id: notificationId, userId: dbUser.id },
      data: { isRead: true },
    })

    revalidatePath("/dashboard", "layout")
    revalidatePath("/super-admin", "layout")
    return { success: true }
  } catch (err) {
    console.error("[markNotificationReadAction]", err)
    return { success: false }
  }
}

export async function markAllNotificationsReadAction(
  audience: NotificationAudience
) {
  try {
    if (audience === "TENANT") {
      const tenantId = await resolveCurrentTenantId()
      if (!tenantId) return { success: false }
      await markTenantNotificationRead(tenantId)
      revalidatePath("/tenant/dashboard", "layout")
      return { success: true }
    }

    const dbUser = await resolveCurrentPlatformUser()
    if (!dbUser) return { success: false }

    await prisma.notification.updateMany({
      where: { userId: dbUser.id, isRead: false },
      data: { isRead: true },
    })

    revalidatePath("/dashboard", "layout")
    revalidatePath("/super-admin", "layout")
    return { success: true }
  } catch (err) {
    console.error("[markAllNotificationsReadAction]", err)
    return { success: false }
  }
}
