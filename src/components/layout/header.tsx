"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, ExternalLink, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet"
import { Sidebar } from "./sidebar"
import { ThemeToggle } from "../theme-toggle"
import { logout } from "@/src/actions/auth"
import { SubscriptionPromoModal } from "@/src/components/subscription/subscription-promo-modal"
import { NotificationBell } from "@/src/components/layout/notification-bell"
import type { AppNotificationItem } from "@/src/lib/notifications"

interface HeaderProps {
  kostName?: string
  kostSlug?: string
  hasPublicListingAccess?: boolean
  currentPlanName?: string
  ownerName?: string
  notifications?: AppNotificationItem[]
  unreadNotificationCount?: number
}

export function Header({
  kostName = "Manajemen Kost",
  kostSlug = "",
  hasPublicListingAccess = false,
  currentPlanName = "Gratis",
  ownerName = "Pengelola",
  notifications = [],
  unreadNotificationCount = 0,
}: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [promoOpen, setPromoOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:h-16 sm:px-6">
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
                  alt="Logo NgekostHub"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="font-bold text-lg truncate">{kostName}</span>
            </div>
            <Sidebar />
          </SheetContent>
        </Sheet>

        {/* Breadcrumb / Title */}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold truncate">{kostName}</div>
          <div className="text-[11px] text-muted-foreground hidden sm:block truncate">
            Pengelola: {ownerName}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {kostSlug && hasPublicListingAccess ? (
            <Link href={`/kost/${kostSlug}`} target="_blank">
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"
              >
                <span>Website Kost</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPromoOpen(true)}
              className="hidden sm:inline-flex gap-1.5 text-xs border-amber-300/80 text-amber-800 dark:border-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
              title="Fitur Website Kost Pribadi memerlukan Paket Basic atau Pro"
            >
              <Lock className="h-3.5 w-3.5 text-amber-500" />
              <span>Website Kost</span>
            </Button>
          )}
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

      <SubscriptionPromoModal
        open={promoOpen}
        onOpenChange={setPromoOpen}
        featureKey="public_listing"
        currentPlanName={currentPlanName}
      />
    </>
  )
}
