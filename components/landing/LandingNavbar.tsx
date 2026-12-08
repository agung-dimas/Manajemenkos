"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Building2,
  Menu,
  X,
  LogIn,
  LogOut,
  Sun,
  Moon,
  PlusCircle,
  Search,
  ChevronDown,
  LayoutDashboard,
  UserCheck,
  Wallet,
  Megaphone,
  CalendarCheck,
  BarChart3,
  Settings,
  RotateCcw,
  HelpCircle,
  ShieldCheck,
  MapPin,
} from "lucide-react"
import { useTheme } from "next-themes"
import type { PublicNavbarSession } from "@/src/lib/public-session-types"
import { logoutTenantFromPublic } from "@/src/actions/tenant-auth.action"
import { logoutPlatformFromPublic } from "@/src/actions/auth"

interface LandingNavbarProps {
  kostName?: string
  isDetailPage?: boolean
  session?: PublicNavbarSession | null
}

export function LandingNavbar({
  kostName,
  isDetailPage = false,
  session = null,
}: LandingNavbarProps) {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const firstName = session ? session.name.split(" ")[0] : ""
  const initialChar = session
    ? session.name.trim().charAt(0).toUpperCase() || "U"
    : ""

  const brandBadgeText = isDetailPage
    ? "Mitra Terverifikasi"
    : session?.kind === "TENANT"
    ? "Akun Penyewa"
    : session?.kind === "OWNER"
    ? "Mode Pengelola"
    : session?.kind === "SUPER_ADMIN"
    ? "Mode Super Admin"
    : "Kost Palembang"

  const brandSubtitleText = isDetailPage
    ? "Katalog Kamar & Reservasi Kost Palembang"
    : session?.kind === "TENANT"
    ? "Temukan & Kelola Sewa Kost di Palembang"
    : session?.kind === "OWNER"
    ? session.kostName
      ? `Kelola ${session.kostName}`
      : "Dashboard Pengelola Kost Palembang"
    : session?.kind === "SUPER_ADMIN"
    ? "Kontrol Penuh Platform NgekostHub Palembang"
    : "Cari & Kelola Hunian Kost di Kota Palembang"

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        scrolled
          ? "bg-background/90 backdrop-blur-md border-b border-border shadow-2xs py-3"
          : "bg-background/80 backdrop-blur-sm border-b border-border/40 py-3.5 sm:py-4"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 group min-w-0">
            <div className="h-10 w-10 rounded-xl bg-white dark:bg-white/95 p-1 flex items-center justify-center shadow-xs ring-1 ring-border/60 group-hover:scale-105 transition-transform shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-ngekosthub-mark.png"
                alt="Logo NgekostHub Palembang"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight text-foreground truncate">
                  {kostName || "NgekostHub"}
                </span>
                <Badge
                  variant="outline"
                  className="hidden sm:inline-flex text-[10px] text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 shrink-0"
                >
                  {brandBadgeText}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground hidden sm:block truncate">
                {brandSubtitleText}
              </p>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            {!session ? (
              isDetailPage ? (
                <>
                  <Link
                    href="/"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    ← Semua Kost
                  </Link>
                  <a
                    href="#katalog-kamar"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    Katalog Kamar
                  </a>
                  <a
                    href="#cara-reservasi"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    Cara Reservasi
                  </a>
                  <a
                    href="#lokasi"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    Lokasi & Kontak
                  </a>
                </>
              ) : (
                <>
                  <a
                    href="/#katalog-kost"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    Eksplorasi Kost
                  </a>
                  <Link
                    href="/peta-kost"
                    className={`transition-colors hover:text-foreground hover:underline underline-offset-4 inline-flex items-center gap-1 ${
                      pathname === "/peta-kost" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Peta Kos</span>
                  </Link>
                  <a
                    href="/#mitra-pemilik"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    Untuk Pemilik Kost
                  </a>
                  <Link
                    href="/faq"
                    className={`transition-colors hover:text-foreground hover:underline underline-offset-4 ${
                      pathname === "/faq" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                    }`}
                  >
                    FAQ
                  </Link>
                  <Link
                    href="/login"
                    className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                  >
                    Masuk Pengelola
                  </Link>
                </>
              )
            ) : session.kind === "TENANT" ? (
              <>
                <Link
                  href="/"
                  className={`transition-colors hover:text-foreground hover:underline underline-offset-4 ${
                    pathname === "/" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                  }`}
                >
                  Eksplorasi Kost
                </Link>
                <Link
                  href="/peta-kost"
                  className={`transition-colors hover:text-foreground hover:underline underline-offset-4 inline-flex items-center gap-1 ${
                    pathname === "/peta-kost" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Peta Kos</span>
                </Link>
                <Link
                  href="/tenant/dashboard"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Portal &amp; Tagihan Saya
                </Link>
                <Link
                  href="/faq"
                  className={`transition-colors hover:text-foreground hover:underline underline-offset-4 ${
                    pathname === "/faq" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                  }`}
                >
                  Bantuan &amp; FAQ
                </Link>
              </>
            ) : session.kind === "OWNER" ? (
              <>
                <Link
                  href="/"
                  className={`transition-colors hover:text-foreground hover:underline underline-offset-4 ${
                    pathname === "/" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                  }`}
                >
                  Direktori Publik
                </Link>
                <Link
                  href="/dashboard"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Dashboard Kost
                </Link>
                <Link
                  href="/dashboard/promosi"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Promosi Iklan
                </Link>
                <Link
                  href="/dashboard/reservasi"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Reservasi
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/"
                  className={`transition-colors hover:text-foreground hover:underline underline-offset-4 ${
                    pathname === "/" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""
                  }`}
                >
                  Direktori Publik
                </Link>
                <Link
                  href="/super-admin"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Control Center
                </Link>
                <Link
                  href="/super-admin/reports"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Statistik &amp; Laporan
                </Link>
                <Link
                  href="/super-admin/pencairan"
                  className="hover:text-foreground transition-colors hover:underline underline-offset-4"
                >
                  Pencairan Mitra
                </Link>
              </>
            )}
          </nav>

          {/* Action Buttons & Theme Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggleHeader />

            {!session ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link href="/login">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs rounded-xl gap-1.5 border-border hover:bg-muted font-semibold"
                  >
                    <LogIn className="h-3.5 w-3.5 text-muted-foreground" />
                    Masuk
                  </Button>
                </Link>

                <Link href="/daftar-kost">
                  <Button
                    size="sm"
                    className="h-9 text-xs rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs font-medium"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    Daftarkan Kost Anda
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Button
                  asChild
                  size="sm"
                  className="h-9 text-xs rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs font-semibold"
                >
                  <Link
                    href={
                      session.kind === "TENANT"
                        ? "/tenant/dashboard"
                        : session.kind === "SUPER_ADMIN"
                        ? "/super-admin"
                        : "/dashboard"
                    }
                  >
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    {session.kind === "TENANT"
                      ? "Portal Saya"
                      : session.kind === "SUPER_ADMIN"
                      ? "Control Center"
                      : "Dashboard Kost"}
                  </Link>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-xl px-2.5 gap-2 border-border bg-card hover:bg-muted"
                    >
                      <span className="h-6 w-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {initialChar}
                      </span>
                      <span className="text-left leading-tight hidden lg:block">
                        <span className="block text-xs font-semibold text-foreground max-w-[110px] truncate">
                          {firstName}
                        </span>
                        <span className="block text-[10px] text-muted-foreground max-w-[110px] truncate">
                          {session.kind === "TENANT"
                            ? session.roomNumber
                              ? `Kamar ${session.roomNumber}`
                              : "Pencari Kost"
                            : session.kind === "SUPER_ADMIN"
                            ? "Super Admin"
                            : session.kostName || "Pengelola Kost"}
                        </span>
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
                    <DropdownMenuLabel className="px-2 py-1.5">
                      <p className="text-xs font-bold text-foreground truncate">
                        {session.name}
                      </p>
                      <p className="text-[11px] font-normal text-muted-foreground truncate">
                        {session.email ||
                          (session.kind === "TENANT" ? "Akun Penyewa Aktif" : "")}
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />

                    {session.kind === "TENANT" ? (
                      <>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/tenant/dashboard" className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4 text-emerald-600" />
                            <span>Portal Penghuni &amp; Reservasi</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/#katalog-kost" className="flex items-center gap-2">
                            <Search className="h-4 w-4 text-muted-foreground" />
                            <span>Cari Kamar Kost</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <form action={logoutTenantFromPublic}>
                          <button
                            type="submit"
                            className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium cursor-pointer"
                          >
                            <LogOut className="h-4 w-4" />
                            <span>Keluar</span>
                          </button>
                        </form>
                      </>
                    ) : session.kind === "OWNER" ? (
                      <>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/dashboard" className="flex items-center gap-2">
                            <LayoutDashboard className="h-4 w-4 text-emerald-600" />
                            <span>Dashboard Kost</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/dashboard/promosi" className="flex items-center gap-2">
                            <Megaphone className="h-4 w-4 text-muted-foreground" />
                            <span>Promosi Iklan</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/dashboard/pencairan" className="flex items-center gap-2">
                            <Wallet className="h-4 w-4 text-muted-foreground" />
                            <span>Dompet &amp; Pencairan</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <form action={logoutPlatformFromPublic}>
                          <button
                            type="submit"
                            className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium cursor-pointer"
                          >
                            <LogOut className="h-4 w-4" />
                            <span>Keluar</span>
                          </button>
                        </form>
                      </>
                    ) : (
                      <>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/super-admin" className="flex items-center gap-2">
                            <LayoutDashboard className="h-4 w-4 text-emerald-600" />
                            <span>Control Center</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/super-admin/refunds" className="flex items-center gap-2">
                            <RotateCcw className="h-4 w-4 text-muted-foreground" />
                            <span>Pembatalan &amp; Refund</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                          <Link href="/super-admin/settings" className="flex items-center gap-2">
                            <Settings className="h-4 w-4 text-muted-foreground" />
                            <span>Pengaturan Platform</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <form action={logoutPlatformFromPublic}>
                          <button
                            type="submit"
                            className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium cursor-pointer"
                          >
                            <LogOut className="h-4 w-4" />
                            <span>Keluar</span>
                          </button>
                        </form>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl border border-border text-foreground hover:bg-muted transition-colors"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-3 p-4 rounded-2xl bg-card border border-border shadow-xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
            {session && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-500/20">
                <div className="h-9 w-9 rounded-full bg-emerald-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
                  {initialChar}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">
                    {session.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {session.kind === "TENANT"
                      ? session.roomNumber
                        ? `Akun Penyewa • Kamar ${session.roomNumber}`
                        : "Akun Penyewa • Pencari Kost"
                      : session.kind === "SUPER_ADMIN"
                      ? "Super Admin Platform"
                      : `Pengelola ${session.kostName || "Kost"}`}
                  </p>
                </div>
              </div>
            )}

            <nav className="flex flex-col space-y-1.5 text-sm font-medium">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
              >
                <Search className="h-4 w-4 text-emerald-600" />
                {session?.kind === "OWNER" || session?.kind === "SUPER_ADMIN"
                  ? "Direktori Publik"
                  : "Eksplorasi Kost"}
              </Link>

              {session?.kind === "TENANT" && (
                <Link
                  href="/tenant/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                >
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  Portal &amp; Tagihan Saya
                </Link>
              )}

              {session?.kind === "OWNER" && (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <LayoutDashboard className="h-4 w-4 text-emerald-600" />
                    Dashboard Kost
                  </Link>
                  <Link
                    href="/dashboard/promosi"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <Megaphone className="h-4 w-4 text-muted-foreground" />
                    Promosi Iklan
                  </Link>
                  <Link
                    href="/dashboard/reservasi"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <CalendarCheck className="h-4 w-4 text-muted-foreground" />
                    Reservasi
                  </Link>
                </>
              )}

              {session?.kind === "SUPER_ADMIN" && (
                <>
                  <Link
                    href="/super-admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <LayoutDashboard className="h-4 w-4 text-emerald-600" />
                    Control Center
                  </Link>
                  <Link
                    href="/super-admin/reports"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    Statistik &amp; Laporan
                  </Link>
                  <Link
                    href="/super-admin/pencairan"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <Wallet className="h-4 w-4 text-muted-foreground" />
                    Pencairan Mitra
                  </Link>
                </>
              )}

              {isDetailPage && (
                <>
                  <a
                    href="#katalog-kamar"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors"
                  >
                    Katalog Kamar
                  </a>
                  <a
                    href="#lokasi"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors"
                  >
                    Lokasi & Kontak
                  </a>
                </>
              )}

              <Link
                href="/peta-kost"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
              >
                <MapPin className="h-4 w-4 text-emerald-600" />
                Peta Persebaran Kos
              </Link>
              <Link
                href="/faq"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
              >
                <HelpCircle className="h-4 w-4 text-muted-foreground" />
                Pusat Bantuan (FAQ)
              </Link>
              <Link
                href="/kebijakan-privasi"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2"
              >
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                Kebijakan &amp; Privasi
              </Link>
            </nav>

            <div className="pt-3 border-t border-border flex items-center justify-between px-2">
              <span className="text-xs font-medium text-muted-foreground">Mode Tampilan</span>
              <ThemeToggleRow />
            </div>

            {!session ? (
              <div className="pt-2 border-t border-border flex flex-col gap-2">
                <Link href="/daftar-kost" onClick={() => setMobileMenuOpen(false)}>
                  <Button size="sm" className="w-full text-xs rounded-xl justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                    <PlusCircle className="h-3.5 w-3.5" />
                    Daftarkan Kost Anda
                  </Button>
                </Link>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full text-xs rounded-xl justify-center gap-1.5 font-semibold">
                    <LogIn className="h-3.5 w-3.5" />
                    Masuk
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="pt-2 border-t border-border">
                <form
                  action={
                    session.kind === "TENANT"
                      ? logoutTenantFromPublic
                      : logoutPlatformFromPublic
                  }
                >
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="w-full text-xs rounded-xl justify-center gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30 font-semibold"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Keluar
                  </Button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}

function ThemeToggleHeader() {
  const { setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return <div className="w-9 h-9 rounded-xl border border-border bg-card/60" />
  }

  const isDark = resolvedTheme === "dark"

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="h-9 w-9 rounded-xl border-border bg-card hover:bg-muted text-foreground transition-all cursor-pointer shadow-2xs"
      title={isDark ? "Ganti ke Mode Terang (Light Mode)" : "Ganti ke Mode Gelap (Dark Mode)"}
      aria-label="Toggle Theme"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 transition-transform hover:rotate-45" />
      ) : (
        <Moon className="h-4 w-4 text-slate-700 dark:text-slate-300 transition-transform hover:-rotate-12" />
      )}
    </Button>
  )
}

function ThemeToggleRow() {
  const { setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return <div className="h-8 w-24 rounded-lg bg-muted animate-pulse" />
  }

  const isDark = resolvedTheme === "dark"

  return (
    <div className="flex items-center gap-1 p-1 rounded-xl bg-muted border border-border">
      <button
        type="button"
        onClick={() => setTheme("light")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
          !isDark
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Sun className="h-3.5 w-3.5 text-amber-500" />
        Terang
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
          isDark
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Moon className="h-3.5 w-3.5 text-emerald-400" />
        Gelap
      </button>
    </div>
  )
}
