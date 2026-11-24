"use client"

import { useEffect, useState, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  Bell,
  BedDouble,
  CheckCheck,
  CreditCard,
  Layers,
  Megaphone,
  Receipt,
  RotateCcw,
  Wallet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import type {
  AppNotificationItem,
  NotificationAudience,
  NotificationCategory,
} from "@/src/lib/notifications"
import {
  fetchLatestNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/src/actions/notification.action"

function formatRelativeTimeId(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""

  const diffMs = Date.now() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)

  if (diffSec < 60) return "Baru saja"
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} menit lalu`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} jam lalu`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay} hari lalu`

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function getCategoryIcon(category: NotificationCategory) {
  switch (category) {
    case "WALLET":
      return (
        <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 flex items-center justify-center shrink-0">
          <Wallet className="h-4 w-4" />
        </div>
      )
    case "BOOKING":
      return (
        <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 flex items-center justify-center shrink-0">
          <BedDouble className="h-4 w-4" />
        </div>
      )
    case "REFUND":
      return (
        <div className="h-8 w-8 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 flex items-center justify-center shrink-0">
          <RotateCcw className="h-4 w-4" />
        </div>
      )
    case "PAYMENT":
      return (
        <div className="h-8 w-8 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 flex items-center justify-center shrink-0">
          <Receipt className="h-4 w-4" />
        </div>
      )
    case "LISTING":
      return (
        <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 flex items-center justify-center shrink-0">
          <Megaphone className="h-4 w-4" />
        </div>
      )
    case "SUBSCRIPTION":
      return (
        <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 flex items-center justify-center shrink-0">
          <Layers className="h-4 w-4" />
        </div>
      )
    default:
      return (
        <div className="h-8 w-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center shrink-0">
          <CreditCard className="h-4 w-4" />
        </div>
      )
  }
}

export function NotificationBell({
  audience,
  initialItems = [],
  initialUnreadCount = 0,
}: {
  audience: NotificationAudience
  initialItems?: AppNotificationItem[]
  initialUnreadCount?: number
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotificationItem[]>(initialItems)
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount)
  const [isPending, startTransition] = useTransition()

  // Sinkronkan bila prop server diperbarui setelah router.refresh() / navigasi
  useEffect(() => {
    setItems(initialItems)
    setUnreadCount(initialUnreadCount)
  }, [initialItems, initialUnreadCount])

  // Muat ulang notifikasi terbaru saat berpindah halaman atau saat menu lonceng dibuka
  useEffect(() => {
    let cancelled = false
    fetchLatestNotificationsAction(audience)
      .then((res) => {
        if (!cancelled && res) {
          setItems(res.items)
          setUnreadCount(res.unreadCount)
        }
      })
      .catch(() => null)
    return () => {
      cancelled = true
    }
  }, [audience, pathname])

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      fetchLatestNotificationsAction(audience)
        .then((res) => {
          if (res) {
            setItems(res.items)
            setUnreadCount(res.unreadCount)
          }
        })
        .catch(() => null)
    }
  }

  const handleClickItem = (item: AppNotificationItem) => {
    setOpen(false)
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
      startTransition(() => {
        void markNotificationReadAction(item.id, audience)
      })
    }

    if (item.href && item.href !== pathname) {
      router.push(item.href)
    } else {
      router.refresh()
    }
  }

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })))
    setUnreadCount(0)
    startTransition(() => {
      void markAllNotificationsReadAction(audience)
    })
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative h-9 w-9 shrink-0"
          aria-label="Buka notifikasi"
          title="Notifikasi"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-xs">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[calc(100vw-2rem)] sm:w-96 p-0 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-foreground">
              Notifikasi
            </span>
            {unreadCount > 0 && (
              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px] px-1.5 py-0 h-4.5">
                {unreadCount} Baru
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Tandai dibaca</span>
            </button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-border/60">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-2">
              <div className="mx-auto h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                <Bell className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                Belum ada notifikasi
              </p>
              <p className="text-xs text-muted-foreground">
                Info reservasi, pembayaran, pencairan dana, dan pengembalian dana akan muncul di sini.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleClickItem(item)}
                className={cn(
                  "w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-accent/50",
                  !item.isRead && "bg-emerald-50/50 dark:bg-emerald-950/20"
                )}
              >
                {getCategoryIcon(item.category)}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={cn(
                        "text-xs leading-snug line-clamp-1",
                        !item.isRead
                          ? "font-bold text-foreground"
                          : "font-semibold text-foreground/90"
                      )}
                    >
                      {item.title}
                    </p>
                    {!item.isRead && (
                      <span className="mt-1 h-2 w-2 rounded-full bg-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {item.message}
                  </p>
                  <p className="text-[10px] text-muted-foreground/80 pt-0.5">
                    {formatRelativeTimeId(item.createdAt)}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
