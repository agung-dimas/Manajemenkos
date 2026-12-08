"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  Building2,
  CreditCard,
  LayoutDashboard,
  MapPin,
  RotateCcw,
  Settings,
  Users,
  Wallet,
} from "lucide-react"
import { cn } from "@/lib/utils"

const navGroups = [
  {
    label: "Utama",
    items: [
      { title: "Ringkasan Platform", href: "/super-admin", icon: LayoutDashboard },
      { title: "Statistik & Laporan", href: "/super-admin/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Manajemen SaaS & Mitra",
    items: [
      { title: "Lokasi & Langganan", href: "/super-admin/subscriptions", icon: Building2 },
      { title: "Peta Kos Palembang", href: "/super-admin/peta-kost", icon: MapPin },
      { title: "Pembatalan & Refund", href: "/super-admin/refunds", icon: RotateCcw },
      { title: "Pencairan Dana Mitra", href: "/super-admin/pencairan", icon: Wallet },
      { title: "Paket SaaS", href: "/super-admin/plans", icon: CreditCard },
      { title: "Pengguna Platform", href: "/super-admin/users", icon: Users },
    ],
  },
  {
    label: "Sistem & Branding",
    items: [
      { title: "Pengaturan Platform", href: "/super-admin/settings", icon: Settings },
    ],
  },
]

export function SuperAdminSidebar({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  return (
    <nav className={cn("grid items-start gap-4", collapsed ? "p-2" : "p-4")}>
      {navGroups.map((group, index) => (
        <div key={group.label} className="space-y-1.5">
          {index > 0 && <div className="my-2 border-t border-border/50" />}
          {!collapsed && (
            <h2 className="px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
              {group.label}
            </h2>
          )}
          <div className="grid gap-1">
            {group.items.map((item) => {
              const isHashLink = item.href.includes("#")
              const isActive = isHashLink
                ? false
                : item.href === "/super-admin"
                ? pathname === "/super-admin"
                : pathname === item.href || pathname.startsWith(`${item.href}/`)

              return (
                <Link
                  key={item.title}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex items-center rounded-lg py-2 text-sm font-medium transition-all duration-200 hover:bg-accent/60 hover:text-accent-foreground hover:translate-x-0.5",
                    collapsed ? "justify-center px-2" : "gap-3 px-3",
                    isActive
                      ? "bg-accent text-accent-foreground font-semibold"
                      : "text-muted-foreground"
                  )}
                >
                  {isActive && (
                    <span
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-emerald-600"
                      style={{ backgroundColor: "var(--platform-accent, #059669)" }}
                    />
                  )}
                  <item.icon
                    className={cn(
                      "h-4 w-4 transition-transform duration-200 group-hover:scale-110",
                      isActive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground/70 group-hover:text-foreground"
                    )}
                  />
                  <span className={cn(collapsed && "sr-only")}>{item.title}</span>
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}
