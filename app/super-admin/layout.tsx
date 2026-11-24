import { redirect } from "next/navigation"
import { createClient } from "@/src/lib/supabase/server"
import prisma from "@/lib/prisma"
import { SuperAdminShell } from "@/src/components/super-admin/super-admin-shell"
import { getUserNotifications } from "@/src/lib/notifications"

export const dynamic = "force-dynamic"

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, role: true, name: true, email: true },
  })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  const [settings, notifData] = await Promise.all([
    prisma.platformSetting.findUnique({ where: { id: "platform" } }),
    getUserNotifications(dbUser.id, "SUPER_ADMIN"),
  ])

  return (
    <SuperAdminShell
      adminName={dbUser.name}
      adminEmail={dbUser.email}
      platformName={settings?.platformName || "NgekostHub"}
      logoUrl={settings?.logoUrl || null}
      accentColor={settings?.accentColor || "#059669"}
      notifications={notifData.items}
      unreadNotificationCount={notifData.unreadCount}
    >
      {children}
    </SuperAdminShell>
  )
}
