"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, LogOut, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet"
import { TenantSidebar } from "./tenant-sidebar"
import { ThemeToggle } from "../theme-toggle"
import { logoutTenant } from "@/src/actions/tenant-auth.action"
import { NotificationBell } from "@/src/components/layout/notification-bell"
import type { AppNotificationItem } from "@/src/lib/notifications"

export function TenantHeader({
  notifications = [],
  unreadNotificationCount = 0,
  tenantName,
}: {
  notifications?: AppNotificationItem[]
  unreadNotificationCount?: number
  tenantName?: string
}) {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  // Tutup sidebar otomatis ketika pindah halaman
  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:h-16 sm:px-6 shadow-sm">
      {/* Mobile Sidebar Trigger */}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button size="icon" variant="outline" className="md:hidden">
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle Menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="sm:max-w-xs p-0">
          <SheetTitle className="sr-only">Menu Navigasi</SheetTitle>
          <div className="flex h-16 items-center gap-2.5 px-6 border-b">
            <div className="h-8 w-8 rounded-lg bg-white dark:bg-white/95 p-0.5 flex items-center justify-center ring-1 ring-border/60 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-ngekosthub-mark.png"
                alt="Logo NgekostHub Palembang"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="font-bold text-lg text-primary truncate">Portal Penghuni</span>
          </div>
          <TenantSidebar />
        </SheetContent>
      </Sheet>

      {/* Breadcrumb / Title */}
      <div className="flex-1 min-w-0 text-sm font-medium text-muted-foreground truncate">
        <span className="hidden sm:inline">Selamat datang di </span>
        <span className="font-semibold text-foreground">Portal Penghuni</span>
        {tenantName && (
          <span className="hidden md:inline text-xs text-muted-foreground">
            {" "}
            — {tenantName}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex gap-1.5 text-xs border-emerald-500/30 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
        >
          <Link href="/">
            <Search className="h-3.5 w-3.5" />
            <span>Cari Kamar Kost</span>
          </Link>
        </Button>
        <NotificationBell
          audience="TENANT"
          initialItems={notifications}
          initialUnreadCount={unreadNotificationCount}
        />
        <ThemeToggle />
        <form action={logoutTenant}>
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-red-600">
            <LogOut className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Keluar</span>
          </Button>
        </form>
      </div>
    </header>
  )
}
