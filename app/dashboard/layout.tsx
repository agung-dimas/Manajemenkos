import { DashboardShell } from "@/src/components/layout/dashboard-shell"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getKostSubscriptionSummary } from "@/src/lib/subscription"
import { getUserNotifications } from "@/src/lib/notifications"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const userWithKost = await getCurrentUserWithKost()
  if (userWithKost?.role === "SUPER_ADMIN") {
    redirect("/super-admin")
  }
  const [subSummary, notifData] = await Promise.all([
    userWithKost?.kost
      ? getKostSubscriptionSummary(userWithKost.kost.id)
      : Promise.resolve(null),
    userWithKost?.id
      ? getUserNotifications(userWithKost.id, "OWNER")
      : Promise.resolve({ items: [], unreadCount: 0 }),
  ])

  const kostName = userWithKost?.kost?.name || "Manajemen Kost"
  const kostSlug = userWithKost?.kost?.slug || ""
  const hasPublicListingAccess = Boolean(subSummary?.hasPublicListingAccess)
  const currentPlanName = subSummary?.subscription.plan.name || "Gratis"
  const maxLocations = subSummary?.effectiveMaxLocations || 1

  const ownerName = userWithKost?.name || "Pengelola"
  const kostOptions =
    userWithKost?.kosts.map((kost) => ({
      id: kost.id,
      name: kost.name,
      city: kost.city,
    })) || []

  return (
    <DashboardShell
      kostName={kostName}
      kostSlug={kostSlug}
      hasPublicListingAccess={hasPublicListingAccess}
      currentPlanName={currentPlanName}
      maxLocations={maxLocations}
      ownerName={ownerName}
      activeKostId={userWithKost?.kost?.id || ""}
      kostOptions={kostOptions}
      notifications={notifData.items}
      unreadNotificationCount={notifData.unreadCount}
    >
      {children}
    </DashboardShell>
  )
}
