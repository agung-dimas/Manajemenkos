"use client"

import Link from "next/link"
import { useState, useEffect } from "react"
import { Building2, Sun, Moon } from "lucide-react"
import { useTheme } from "next-themes"

export function LandingFooter() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="border-t border-border bg-card text-xs text-muted-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-white dark:bg-white/95 p-1 flex items-center justify-center shadow-xs ring-1 ring-border/60 shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-ngekosthub-mark.png"
                  alt="Logo NgekostHub Palembang"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="font-bold text-sm tracking-tight text-foreground">
                NgekostHub Palembang — Platform Kost Kota Palembang
              </span>
            </Link>
            <p className="text-xs leading-relaxed max-w-sm">
              Platform direktori pencarian kost dan sistem manajemen kost terpadu (SaaS) khusus untuk pemilik/pengelola kost serta penghuni di Kota Palembang.
            </p>
            <p className="text-[11px] text-muted-foreground">
              Kelola kamar, penghuni, tagihan otomatis WhatsApp/Email, dan laporan keuangan dalam satu dashboard.
            </p>
          </div>

          {/* Quick Nav */}
          <div className="space-y-3">
            <span className="font-semibold text-foreground text-xs uppercase tracking-wider block">
              Layanan &amp; Bantuan
            </span>
            <ul className="space-y-2">
              <li>
                <Link href="/" className="hover:text-foreground transition-colors">
                  Direktori Pencarian Kost
                </Link>
              </li>
              <li>
                <Link href="/peta-kost" className="hover:text-foreground transition-colors">
                  Peta Persebaran Kos Palembang
                </Link>
              </li>
              <li>
                <Link href="/daftar-kost" className="hover:text-foreground transition-colors text-emerald-600 dark:text-emerald-400 font-semibold">
                  Daftarkan Kost Anda (Gratis)
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-foreground transition-colors">
                  Pusat Bantuan &amp; Tanya Jawab (FAQ)
                </Link>
              </li>
              <li>
                <Link href="/kebijakan-privasi" className="hover:text-foreground transition-colors">
                  Kebijakan Privasi &amp; Ketentuan Refund
                </Link>
              </li>
            </ul>
          </div>

          {/* Access & Portals */}
          <div className="space-y-3">
            <span className="font-semibold text-foreground text-xs uppercase tracking-wider block">
              Akses Pengguna
            </span>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/tenant/login"
                  className="hover:text-foreground transition-colors text-emerald-700 dark:text-emerald-400 font-semibold"
                >
                  Portal Mandiri Penghuni →
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-foreground transition-colors">
                  Login Pengelola / Pemilik Kost
                </Link>
              </li>
              <li>
                <span className="text-[11px] text-muted-foreground block pt-2">
                  Butuh informasi kamar? Hubungi langsung pengelola pada halaman masing-masing kost.
                </span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Strip */}
        <div className="mt-12 pt-6 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <p>© {currentYear} NgekostHub. Hak Cipta Dilindungi.</p>
          
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Mode Tampilan:</span>
            <FooterThemeSwitch />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/faq" className="hover:text-foreground transition-colors">
              FAQ
            </Link>
            <span>•</span>
            <Link
              href="/kebijakan-privasi"
              className="hover:text-foreground transition-colors"
            >
              Kebijakan Privasi &amp; Ketentuan
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

function FooterThemeSwitch() {
  const { setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return <div className="w-20 h-7 rounded-lg bg-muted animate-pulse" />
  }

  const isDark = resolvedTheme === "dark"

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer text-xs font-medium shadow-2xs"
      title={isDark ? "Ganti ke Mode Terang (Light Mode)" : "Ganti ke Mode Gelap (Dark Mode)"}
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 text-amber-400" />
          <span>Mode Terang</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-slate-700" />
          <span>Mode Gelap</span>
        </>
      )}
    </button>
  )
}
