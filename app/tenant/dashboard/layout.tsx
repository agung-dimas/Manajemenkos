import { cookies } from "next/headers"
import prisma from "@/lib/prisma"
import { verifyTenantSession } from "@/src/lib/tenant-auth"
import { getTenantNotifications } from "@/src/lib/notifications"
import { TenantHeader } from "@/src/components/layout/tenant-header"
import { TenantSidebar } from "@/src/components/layout/tenant-sidebar"
import { Home } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function TenantDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const token = cookieStore.get("tenant_session")?.value
  const tenantId = verifyTenantSession(token)

  const [tenant, notifData] = tenantId
    ? await Promise.all([
        prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { name: true },
        }),
        getTenantNotifications(tenantId),
      ])
    : [null, { items: [], unreadCount: 0 }]

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[260px_1fr]">
      {/* Desktop Sidebar */}
      <div className="hidden border-r bg-muted/40 md:block sticky top-0 h-screen">
        <div className="flex h-full flex-col gap-2">
          <div className="flex h-14 items-center gap-2.5 border-b px-4 lg:h-16 lg:px-6">
            <div className="h-8 w-8 rounded-lg bg-white dark:bg-white/95 p-0.5 flex items-center justify-center ring-1 ring-border/60 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-ngekosthub-mark.png"
                alt="Logo NgekostHub Palembang"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="font-bold text-base lg:text-lg text-primary truncate">Portal Penghuni</span>
          </div>
          <div className="flex-1 overflow-auto py-2">
            <TenantSidebar />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col">
        <TenantHeader
          tenantName={tenant?.name}
          notifications={notifData.items}
          unreadNotificationCount={notifData.unreadCount}
        />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-4xl mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
