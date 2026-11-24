"use client"

import { useState } from "react"
import Link from "next/link"
import {
  Building2,
  ExternalLink,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { ThemeToggle } from "@/src/components/theme-toggle"
import { logout } from "@/src/actions/auth"
import { NotificationBell } from "@/src/components/layout/notification-bell"
import type { AppNotificationItem } from "@/src/lib/notifications"
import { SuperAdminSidebar } from "./super-admin-sidebar"

export function SuperAdminShell({
  children,
  adminName,
  adminEmail,
  platformName,
  logoUrl,
  accentColor,
  notifications = [],
  unreadNotificationCount = 0,
}: {
  children: React.ReactNode
  adminName: string
  adminEmail: string
  platformName: string
  logoUrl: string | null
  accentColor: string
  notifications?: AppNotificationItem[]
  unreadNotificationCount?: number
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div
      className="flex min-h-screen w-full bg-background"
      style={{ "--platform-accent": accentColor } as React.CSSProperties}
    >
      {/* Desktop Collapsible Sidebar (Sama dengan DashboardShell) */}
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
              <div className="flex items-center gap-2.5 min-w-0">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={platformName}
                    className="h-7 w-7 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div
                    className="h-7 w-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Building2 className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-sm lg:text-base truncate" title={platformName}>
                    {platformName}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    Super Admin Panel
                  </p>
                </div>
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
            <SuperAdminSidebar collapsed={sidebarCollapsed} />
          </div>

          {!sidebarCollapsed && (
            <div className="m-3 rounded-xl border bg-background/80 p-3 text-xs text-muted-foreground shadow-2xs">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Control Center SaaS</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed">
                Kelola seluruh mitra kost, paket langganan, dan pencairan dana.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:h-16 sm:px-6">
          {/* Mobile Sidebar Trigger (Sheet) */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button size="icon" variant="outline" className="md:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle Menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="sm:max-w-xs p-0">
              <SheetTitle className="sr-only">Menu Super Admin</SheetTitle>
              <div className="flex h-16 items-center gap-2.5 px-6 border-b">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={platformName}
                    className="h-7 w-7 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div
                    className="h-7 w-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Building2 className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <span className="font-bold text-base truncate block">{platformName}</span>
                  <span className="text-[11px] text-muted-foreground block">Super Admin</span>
                </div>
              </div>
              <SuperAdminSidebar onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          {/* Header Title & User Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold truncate">{platformName}</span>
              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px] px-2 py-0 h-5">
                SUPER ADMIN
              </Badge>
            </div>
            <div className="text-[11px] text-muted-foreground hidden sm:block truncate">
              Administrator: {adminName} ({adminEmail})
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2">
            <Link href="/" target="_blank">
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"
              >
                <span>Lihat Direktori Publik</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <NotificationBell
              audience="USER"
              initialItems={notifications}
              initialUnreadCount={unreadNotificationCount}
            />
            <ThemeToggle />
            <form action={logout}>
              <Button variant="outline" size="sm">
                Logout
              </Button>
            </form>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-auto overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
