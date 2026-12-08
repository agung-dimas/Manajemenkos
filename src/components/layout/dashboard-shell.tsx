"use client"

import { useState } from "react"
import { PanelLeftClose, PanelLeftOpen, Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Header } from "@/src/components/layout/header"
import { Sidebar } from "@/src/components/layout/sidebar"
import { KostSwitcher } from "@/src/components/layout/kost-switcher"
import type { AppNotificationItem } from "@/src/lib/notifications"

interface DashboardShellProps {
  children: React.ReactNode
  kostName?: string
  kostSlug?: string
  hasPublicListingAccess?: boolean
  currentPlanName?: string
  maxLocations?: number
  ownerName?: string
  activeKostId?: string
  kostOptions?: { id: string; name: string; city: string }[]
  notifications?: AppNotificationItem[]
  unreadNotificationCount?: number
}

export function DashboardShell({
  children,
  kostName = "Manajemen Kost",
  kostSlug = "",
  hasPublicListingAccess = false,
  currentPlanName = "Gratis",
  maxLocations = 1,
  ownerName = "Pengelola",
  activeKostId = "",
  kostOptions = [],
  notifications = [],
  unreadNotificationCount = 0,
}: DashboardShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <div className="flex min-h-screen w-full">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r bg-muted/40 transition-[width] duration-200 md:block ${
          sidebarCollapsed ? "w-16" : "w-[220px] lg:w-[260px]"
        }`}
      >
        <div className="flex h-full flex-col">
          <div
            className={`flex h-14 items-center border-b lg:h-16 ${
              sidebarCollapsed ? "justify-center px-2" : "justify-between px-4 lg:px-6"
            }`}
          >
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-white dark:bg-white/95 p-0.5 flex items-center justify-center ring-1 ring-border/60 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo-ngekosthub-mark.png"
                    alt="Logo NgekostHub"
                    className="h-full w-full object-contain"
                  />
                </div>
                <span className="font-bold text-sm lg:text-base truncate" title={kostName}>
                  {kostName}
                </span>
              </div>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? "Buka sidebar" : "Tutup sidebar"}
              title={sidebarCollapsed ? "Buka sidebar" : "Tutup sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            {kostOptions.length > 0 && !sidebarCollapsed && (
              <KostSwitcher
                activeKostId={activeKostId}
                kosts={kostOptions}
                maxLocations={maxLocations}
                currentPlanName={currentPlanName}
              />
            )}
            <Sidebar collapsed={sidebarCollapsed} />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          kostName={kostName}
          kostSlug={kostSlug}
          hasPublicListingAccess={hasPublicListingAccess}
          currentPlanName={currentPlanName}
          ownerName={ownerName}
          notifications={notifications}
          unreadNotificationCount={unreadNotificationCount}
        />
        <main className="min-w-0 flex-1 overflow-x-auto overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
