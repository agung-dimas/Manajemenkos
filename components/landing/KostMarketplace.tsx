"use client"

import { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import {
  Search,
  MapPin,
  Building2,
  Heart,
  Eye,
  PlusCircle,
  CheckCircle2,
  Award,
  ChevronDown,
  ShieldCheck,
  Wallet,
  BellRing,
  SlidersHorizontal,
  Images,
  Zap,
  RotateCcw,
  ArrowRight,
  ExternalLink,
  CreditCard,
  BadgePercent,
  UserCheck,
  LayoutDashboard,
  HelpCircle,
} from "lucide-react"
import { ReservationModal, RoomDetail } from "./ReservationModal"
import type { PublicNavbarSession } from "@/src/lib/public-session-types"
import {
  PALEMBANG_DISTRICTS,
  PALEMBANG_POPULAR_AREAS,
  inferPalembangDistrict,
} from "@/src/lib/palembang-scope"

export interface KostDirectoryItem {
  id: string
  kostId?: string
  name: string
  slug: string
  type: "PUTRI" | "PUTRA" | "CAMPUR"
  city: string
  district?: string | null
  address: string
  phone: string
  description: string | null
  ownerName: string
  coverPhoto: string | null
  photosCount?: number
  totalRooms: number
  availableRooms: number
  minPrice: number
  facilities: string[]
  rules?: string[]
  electricityIncluded?: boolean
  roomSize?: string | null
  roomType?: string | null
  viewCount?: number
  planName?: string
  hasCustomWebsite?: boolean
  primaryListingId?: string | null
  listingTitle?: string | null
  promotedRoom?: RoomDetail | null
}

interface KostMarketplaceProps {
  kosts: KostDirectoryItem[]
  session?: PublicNavbarSession | null
}

const QUICK_FACILITY_FILTERS = [
  "K. Mandi Dalam",
  "AC",
  "WiFi",
  "Kasur",
  "Parkir Motor",
  "Akses 24 Jam",
  "Termasuk Listrik",
]

const PROMO_TYPEWRITER_PHRASES = [
  "Kos Nyaman di Palembang Dekat Kampus & Kantor",
  "Kamar Bersih di Palembang, Lengkap & Siap Huni",
  "Hunian Aman di Kota Palembang dengan Harga Jujur",
  "Kos Strategis Dekat LRT, Kampus & Pusat Kota Palembang",
]

export function KostMarketplace({ kosts, session = null }: KostMarketplaceProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedType, setSelectedType] = useState<"ALL" | "PUTRI" | "PUTRA" | "CAMPUR">("ALL")
  const [selectedDistrict, setSelectedDistrict] = useState<string>("ALL")
  const [selectedAreaKey, setSelectedAreaKey] = useState<string | null>(null)
  const [priceFilter, setPriceFilter] = useState<"ALL" | "UNDER_1M" | "1M_TO_2M" | "OVER_2M">("ALL")
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([])
  const [sortBy, setSortBy] = useState<"RECOMMENDED" | "PRICE_ASC" | "PRICE_DESC">("RECOMMENDED")
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [modalKost, setModalKost] = useState<KostDirectoryItem | null>(null)

  // Efek Typewriter Promosi pada Hero Headline
  const [phraseIdx, setPhraseIdx] = useState(0)
  const [typedText, setTypedText] = useState(PROMO_TYPEWRITER_PHRASES[0])
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const currentPhrase = PROMO_TYPEWRITER_PHRASES[phraseIdx]
    const speed = isDeleting ? 30 : 55

    const timer = setTimeout(() => {
      if (!isDeleting && typedText === currentPhrase) {
        setTimeout(() => setIsDeleting(true), 2200)
        return
      }
      if (isDeleting && typedText === "") {
        setIsDeleting(false)
        setPhraseIdx((prev) => (prev + 1) % PROMO_TYPEWRITER_PHRASES.length)
        return
      }
      setTypedText(
        isDeleting
          ? currentPhrase.substring(0, typedText.length - 1)
          : currentPhrase.substring(0, typedText.length + 1)
      )
    }, speed)

    return () => clearTimeout(timer)
  }, [typedText, isDeleting, phraseIdx])

  const resetAllFilters = () => {
    setSearchQuery("")
    setSelectedType("ALL")
    setSelectedDistrict("ALL")
    setSelectedAreaKey(null)
    setPriceFilter("ALL")
    setSelectedFacilities([])
    setSortBy("RECOMMENDED")
  }

  const activePopularArea = useMemo(
    () => PALEMBANG_POPULAR_AREAS.find((a) => a.key === selectedAreaKey) || null,
    [selectedAreaKey]
  )

  const filteredKosts = useMemo(() => {
    const list = kosts.filter((k) => {
      if (selectedType !== "ALL" && k.type !== selectedType) return false

      const effectiveDistrict = inferPalembangDistrict(k.district, k.address)
      if (selectedDistrict !== "ALL") {
        const hayLoc = `${effectiveDistrict || ""} ${k.district || ""} ${k.address}`.toLowerCase()
        if (!hayLoc.includes(selectedDistrict.toLowerCase())) return false
      }

      if (activePopularArea) {
        const areaHay = [
          effectiveDistrict || "",
          k.district || "",
          k.address,
          k.listingTitle || "",
          k.name,
          k.description || "",
        ]
          .join(" ")
          .toLowerCase()
        const matched = activePopularArea.keywords.some((kw) =>
          areaHay.includes(kw.toLowerCase())
        )
        if (!matched) return false
      }

      if (priceFilter === "UNDER_1M" && k.minPrice >= 1000000) return false
      if (priceFilter === "1M_TO_2M" && (k.minPrice < 1000000 || k.minPrice > 2000000))
        return false
      if (priceFilter === "OVER_2M" && k.minPrice <= 2000000) return false

      if (selectedFacilities.length > 0) {
        const allText = [
          ...k.facilities,
          ...(k.rules || []),
          k.electricityIncluded ? "Termasuk Listrik" : "",
        ]
          .join(" ")
          .toLowerCase()

        for (const reqFac of selectedFacilities) {
          const keyword = reqFac.toLowerCase().replace("k. mandi dalam", "mandi dalam")
          if (!allText.includes(keyword)) return false
        }
      }

      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase()
        const matchTitle = (k.listingTitle || "").toLowerCase().includes(q)
        const matchName = k.name.toLowerCase().includes(q)
        const matchCity = k.city.toLowerCase().includes(q)
        const matchDistrict = (effectiveDistrict || k.district || "")
          .toLowerCase()
          .includes(q)
        const matchAddress = k.address.toLowerCase().includes(q)
        if (!matchTitle && !matchName && !matchCity && !matchDistrict && !matchAddress)
          return false
      }
      return true
    })

    if (sortBy === "PRICE_ASC") {
      return [...list].sort((a, b) => a.minPrice - b.minPrice)
    }
    if (sortBy === "PRICE_DESC") {
      return [...list].sort((a, b) => b.minPrice - a.minPrice)
    }
    return list
  }, [
    kosts,
    selectedType,
    selectedDistrict,
    activePopularArea,
    priceFilter,
    selectedFacilities,
    searchQuery,
    sortBy,
  ])

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedType !== "ALL" ||
    selectedDistrict !== "ALL" ||
    selectedAreaKey !== null ||
    priceFilter !== "ALL" ||
    selectedFacilities.length > 0

  const toggleFacilityFilter = (fac: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    )
  }

  const toggleSave = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)

  return (
    <div className="space-y-14 pb-20">
      {/* 1. HERO SEARCH & QUICK FILTER (GAYA MAMIKOS) */}
      <section className="relative pt-24 pb-10 sm:pt-28 sm:pb-12 bg-gradient-to-b from-emerald-50/80 via-background to-background dark:from-emerald-950/30 dark:via-background dark:to-background border-b border-border/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Bar Status Akun Aktif (Jika Sudah Login) */}
          {session && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                <div className="h-8 w-8 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
                  <UserCheck className="h-4 w-4" />
                </div>
                <p className="text-foreground">
                  {session.kind === "TENANT" ? (
                    <>
                      Halo, <strong>{session.name}</strong>! Anda masuk sebagai{" "}
                      <strong>Akun Penyewa</strong> — siap pilih kamar dan ajukan sewa langsung.
                    </>
                  ) : session.kind === "OWNER" ? (
                    <>
                      Anda sedang melihat Direktori Publik sebagai{" "}
                      <strong>{session.name}</strong> (
                      <strong>Pengelola {session.kostName || "Kost"}</strong>).
                    </>
                  ) : (
                    <>
                      Anda sedang melihat Direktori Publik sebagai{" "}
                      <strong>{session.name}</strong> (<strong>Super Admin</strong>).
                    </>
                  )}
                </p>
              </div>
              <Button
                asChild
                size="sm"
                className="w-fit bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-1.5 shrink-0"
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
                  {session.kind === "TENANT" ? "Portal Penghuni" : "Buka Dashboard"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          )}

          {/* Headline dengan Efek Typewriter Promosi */}
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 border border-emerald-300/70 dark:border-emerald-800 px-3 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              <span>Platform Pencarian &amp; Manajemen Kos Kota Palembang</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground leading-tight min-h-[2.5rem] sm:min-h-[3rem]">
              Temukan{" "}
              <span className="text-emerald-600 dark:text-emerald-400">
                {typedText}
              </span>
              <span className="inline-block w-0.5 h-6 sm:h-8 ml-1 align-middle bg-emerald-600 animate-pulse" />
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">
              Bandingkan fasilitas lengkap di 18 kecamatan Kota Palembang, cek lokasi strategis dekat kampus &amp; LRT, lalu booking kamar kos idamanmu langsung tanpa biaya admin.
            </p>
          </div>

          {/* Search Bar Utama */}
          <div className="rounded-2xl bg-card border border-border shadow-lg p-3 sm:p-4 space-y-3.5">
            <div className="flex flex-col md:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Cari kecamatan / area Palembang (cth: Bukit Besar, Sekip, Plaju, UNSRI, Sudirman)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-11 rounded-xl border-border text-sm"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <select
                    value={selectedDistrict}
                    onChange={(e) => {
                      setSelectedDistrict(e.target.value)
                      setSelectedAreaKey(null)
                    }}
                    aria-label="Pilih Kecamatan di Palembang"
                    className="h-11 pl-9 pr-9 appearance-none rounded-xl border border-border bg-background text-xs sm:text-sm font-medium text-foreground min-w-[185px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  >
                    <option value="ALL">Seluruh Palembang</option>
                    {PALEMBANG_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        Kec. {d}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>

                <div className="relative">
                  <Wallet className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <select
                    value={priceFilter}
                    onChange={(e) => setPriceFilter(e.target.value as any)}
                    aria-label="Filter Harga"
                    className="h-11 pl-9 pr-9 appearance-none rounded-xl border border-border bg-background text-xs sm:text-sm font-medium text-foreground min-w-[165px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  >
                    <option value="ALL">Semua Harga</option>
                    <option value="UNDER_1M">&lt; Rp 1 Juta / bln</option>
                    <option value="1M_TO_2M">Rp 1 Juta - Rp 2 Juta</option>
                    <option value="OVER_2M">&gt; Rp 2 Juta / bln</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>

                <a href="#katalog-kost">
                  <Button className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-xs">
                    Cari Kos
                  </Button>
                </a>
              </div>
            </div>

            {/* Baris Filter Tipe Kos & Fasilitas Populer (Persis Mamikos) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-border/60">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Filter:
                </span>

                {/* Pill Tipe Kos */}
                {(
                  [
                    { key: "ALL", label: "Semua Tipe" },
                    { key: "PUTRI", label: "Kos Putri" },
                    { key: "PUTRA", label: "Kos Putra" },
                    { key: "CAMPUR", label: "Kos Campur" },
                  ] as const
                ).map((item) => {
                  const active = selectedType === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelectedType(item.key)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? "bg-emerald-600 border-emerald-600 text-white shadow-2xs"
                          : "bg-background border-border text-foreground hover:border-emerald-500/60"
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}

                <span className="h-4 w-px bg-border mx-1 hidden sm:inline-block" />

                {/* Pill Fasilitas Cepat */}
                {QUICK_FACILITY_FILTERS.map((fac) => {
                  const active = selectedFacilities.includes(fac)
                  return (
                    <button
                      key={fac}
                      type="button"
                      onClick={() => toggleFacilityFilter(fac)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border ${
                        active
                          ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 text-emerald-700 dark:text-emerald-300 font-semibold"
                          : "bg-muted/50 border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {fac}
                    </button>
                  )
                })}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {/* 3 Promo Highlight Banners bergaya Copywriting Promosi */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
            <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-4 flex items-center justify-between gap-3 shadow-xs">
              <div className="space-y-1">
                <Badge className="bg-white/20 hover:bg-white/20 text-white border-0 text-[10px]">
                  HARGA JUJUR & TRANSPARAN
                </Badge>
                <p className="font-bold text-sm leading-snug">
                  Tanpa Biaya Komisi, Langsung Siap Huni!
                </p>
                <p className="text-[11px] text-emerald-100">
                  Bayar sesuai harga asli pemilik kos tanpa biaya tambahan tersembunyi
                </p>
              </div>
              <CreditCard className="h-9 w-9 text-emerald-200 shrink-0 opacity-90" />
            </div>

            <div className="rounded-2xl bg-gradient-to-r from-sky-700 to-indigo-800 text-white p-4 flex items-center justify-between gap-3 shadow-xs">
              <div className="space-y-1">
                <Badge className="bg-white/20 hover:bg-white/20 text-white border-0 text-[10px]">
                  GARANSI ANTI ZONK
                </Badge>
                <p className="font-bold text-sm leading-snug">
                  Foto Kamar Asli & Fasilitas Sesuai Kenyataan
                </p>
                <p className="text-[11px] text-sky-100">
                  Survei lokasi lebih tenang atau langsung ajukan sewa dari HP-mu
                </p>
              </div>
              <ShieldCheck className="h-9 w-9 text-sky-200 shrink-0 opacity-90" />
            </div>

            {session?.kind === "TENANT" ? (
              <Link
                href="/tenant/dashboard"
                className="rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-800 text-white p-4 flex items-center justify-between gap-3 shadow-xs hover:opacity-95 transition-opacity"
              >
                <div className="space-y-1">
                  <Badge className="bg-white/20 hover:bg-white/20 text-white border-0 text-[10px]">
                    AKUN PENYEWA AKTIF
                  </Badge>
                  <p className="font-bold text-sm leading-snug">
                    Reservasi Aman &amp; Bebas Biaya Admin (Rp 0)
                  </p>
                  <p className="text-[11px] text-emerald-100">
                    Kelola pengajuan sewa, pembayaran DP/Lunas &amp; riwayat Anda di Portal Penghuni →
                  </p>
                </div>
                <UserCheck className="h-9 w-9 text-emerald-100 shrink-0 opacity-90" />
              </Link>
            ) : session?.kind === "OWNER" ? (
              <Link
                href="/dashboard/promosi"
                className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white p-4 flex items-center justify-between gap-3 shadow-xs hover:opacity-95 transition-opacity"
              >
                <div className="space-y-1">
                  <Badge className="bg-black/20 hover:bg-black/20 text-white border-0 text-[10px]">
                    KELOLA PROMOSI KOST
                  </Badge>
                  <p className="font-bold text-sm leading-snug">
                    Kelola Iklan Kamar {session.kostName || "Anda"} Sekarang
                  </p>
                  <p className="text-[11px] text-amber-50">
                    Tambah, edit &amp; pantau performa iklan kamar Anda di Dashboard Promosi →
                  </p>
                </div>
                <BadgePercent className="h-9 w-9 text-amber-100 shrink-0 opacity-90" />
              </Link>
            ) : session?.kind === "SUPER_ADMIN" ? (
              <Link
                href="/super-admin/reports"
                className="rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-700 text-white p-4 flex items-center justify-between gap-3 shadow-xs hover:opacity-95 transition-opacity"
              >
                <div className="space-y-1">
                  <Badge className="bg-white/20 hover:bg-white/20 text-white border-0 text-[10px]">
                    MODE SUPER ADMIN
                  </Badge>
                  <p className="font-bold text-sm leading-snug">
                    Pantau Performa Iklan &amp; Statistik Platform
                  </p>
                  <p className="text-[11px] text-blue-100">
                    Lihat analitik reservasi, pendapatan &amp; moderasi di Control Center →
                  </p>
                </div>
                <LayoutDashboard className="h-9 w-9 text-blue-100 shrink-0 opacity-90" />
              </Link>
            ) : (
              <Link
                href="/daftar-kost"
                className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white p-4 flex items-center justify-between gap-3 shadow-xs hover:opacity-95 transition-opacity"
              >
                <div className="space-y-1">
                  <Badge className="bg-black/20 hover:bg-black/20 text-white border-0 text-[10px]">
                    KHUSUS PEMILIK KOS
                  </Badge>
                  <p className="font-bold text-sm leading-snug">
                    Kamar Kosong Cepat Penuh, Iklankan Gratis!
                  </p>
                  <p className="text-[11px] text-amber-50">
                    Jangkau ribuan pencari kos aktif setiap hari sekarang →
                  </p>
                </div>
                <BadgePercent className="h-9 w-9 text-amber-100 shrink-0 opacity-90" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 2. DAFTAR REKOMENDASI KOS (KARTU GAYA MAMIKOS) */}
      <section id="katalog-kost" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              {activePopularArea
                ? `Rekomendasi Kos Kawasan ${activePopularArea.title}`
                : selectedDistrict === "ALL"
                ? "Rekomendasi Kos Pilihan di Palembang"
                : `Rekomendasi Kos di Kec. ${selectedDistrict}, Palembang`}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Menampilkan {filteredKosts.length} iklan kamar kos aktif di Kota Palembang yang siap disewa
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl text-xs font-semibold border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 gap-1.5"
            >
              <Link href="/peta-kost">
                <MapPin className="h-3.5 w-3.5" />
                <span>Buka Peta Kos</span>
              </Link>
            </Button>
            <span className="text-xs text-muted-foreground">Urutkan:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Urutkan Kos"
              className="h-9 px-3 rounded-xl border border-border bg-background text-xs font-semibold text-foreground"
            >
              <option value="RECOMMENDED">Rekomendasi Utama</option>
              <option value="PRICE_ASC">Harga Termurah</option>
              <option value="PRICE_DESC">Harga Tertinggi</option>
            </select>
          </div>
        </div>

        {filteredKosts.length === 0 ? (
          <Card className="p-12 text-center space-y-3 border-dashed rounded-2xl">
            <Building2 className="h-10 w-10 text-muted-foreground mx-auto opacity-50" />
            <h3 className="text-lg font-bold">Belum Ada Iklan Kos yang Sesuai Filter</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Coba ubah filter pencarian Anda, atau jika Anda pemilik kos, silakan ajukan promosi kamar di menu{" "}
              <strong>Dashboard → Promosi Iklan</strong>.
            </p>
            <div className="pt-2 flex justify-center gap-2">
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={resetAllFilters}>
                  Reset Filter Pencarian
                </Button>
              )}
              <Link href="/daftar-kost">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                  Pasang Iklan Kos
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          /* Grid 4 Kolom di Layar Besar Persis Mamikos */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredKosts.map((kost) => {
              const isSaved = savedIds.includes(kost.id)
              const detailHref = kost.primaryListingId
                ? `/iklan/${kost.primaryListingId}`
                : `/kost/${kost.slug}`

              return (
                <div
                  key={kost.id}
                  className="group rounded-2xl border border-border/80 bg-card hover:border-emerald-500/50 hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col"
                >
                  {/* Bagian Foto Kartu Mamikos */}
                  <div className="relative aspect-[4/3] w-full bg-muted overflow-hidden">
                    <Link href={detailHref} className="block h-full w-full">
                      {kost.coverPhoto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={kost.coverPhoto}
                          alt={kost.listingTitle || kost.name}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-br from-emerald-800 to-teal-950 flex flex-col items-center justify-center text-white p-4 text-center">
                          <Building2 className="h-10 w-10 mb-1.5 text-emerald-300" />
                          <span className="font-bold text-sm line-clamp-1">{kost.name}</span>
                        </div>
                      )}
                    </Link>

                    {/* Badge Kiri Atas: Kost Andalan / PRO */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      {kost.planName === "Pro" ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 shadow-xs">
                          <Award className="h-3 w-3" /> Kos Andalan PRO
                        </span>
                      ) : kost.planName === "Basic" ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 shadow-xs">
                          <ShieldCheck className="h-3 w-3" /> Kos Terverifikasi
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-black/65 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5">
                          Kos Pilihan
                        </span>
                      )}
                    </div>

                    {/* Tombol Favorit (Heart) Kanan Atas */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        toggleSave(kost.id)
                      }}
                      aria-label="Simpan Kos"
                      className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-white/90 hover:bg-white text-zinc-700 flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer"
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          isSaved ? "fill-rose-500 text-rose-500" : "text-zinc-700"
                        }`}
                      />
                    </button>

                    {/* Indikator Jumlah Foto Kiri Bawah */}
                    {kost.photosCount && kost.photosCount > 0 ? (
                      <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-black/60 backdrop-blur-xs text-white text-[10px] font-medium px-2 py-0.5">
                        <Images className="h-3 w-3" /> {kost.photosCount} Foto
                      </span>
                    ) : null}
                  </div>

                  {/* Bagian Konten Kartu (Persis Urutan & Tipografi Mamikos) */}
                  <Link
                    href={detailHref}
                    className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5"
                  >
                    <div className="space-y-1.5">
                      {/* Baris 1: Pill Tipe Kos + Sisa Kamar (Merah Miring) + Rating */}
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                              kost.type === "PUTRI"
                                ? "border-pink-300 bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 dark:border-pink-800"
                                : kost.type === "PUTRA"
                                  ? "border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800"
                                  : "border-purple-300 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                            }`}
                          >
                            {kost.type === "PUTRI"
                              ? "Putri"
                              : kost.type === "PUTRA"
                                ? "Putra"
                                : "Campur"}
                          </span>

                          <span
                            className={`text-[11px] italic font-semibold truncate ${
                              kost.availableRooms > 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-muted-foreground"
                            }`}
                          >
                            {kost.availableRooms > 0 ? "Sisa 1 kamar" : "Kamar Penuh"}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground shrink-0">
                          <Eye className="h-3 w-3 text-muted-foreground" />
                          {kost.viewCount || 0}x dilihat
                        </span>
                      </div>

                      {/* Baris 2: Judul Iklan Kos */}
                      <h3 className="text-sm font-medium text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                        {kost.listingTitle || kost.name}
                      </h3>

                      {/* Baris 3: Kecamatan & Kota Palembang */}
                      <p className="text-xs font-bold text-foreground line-clamp-1 flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-emerald-600 shrink-0" />
                        <span>
                          {(() => {
                            const inferred = inferPalembangDistrict(
                              kost.district,
                              kost.address
                            )
                            return inferred
                              ? `Kec. ${inferred}, Palembang`
                              : "Kota Palembang"
                          })()}
                        </span>
                      </p>

                      {/* Baris 4: Fasilitas dengan Pemisah Titik (·) */}
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {kost.facilities.length > 0
                          ? kost.facilities.slice(0, 5).join(" · ")
                          : "Kasur · Lemari · Kamar Mandi · WiFi"}
                      </p>
                    </div>

                    {/* Baris 5: Info Listrik/Ukuran & Harga Sewa per Bulan */}
                    <div className="pt-2 border-t border-border/50 space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Zap className="h-3 w-3 text-amber-500" />
                          {kost.electricityIncluded
                            ? "Termasuk Listrik"
                            : `Ukuran ${kost.roomSize || "3x4"} m`}
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Bebas Biaya Admin
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-base font-extrabold text-foreground">
                            {formatRupiah(kost.minPrice)}
                          </span>
                          <span className="text-[11px] text-muted-foreground"> / bulan</span>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-600 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-0.5">
                          Lihat <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </Link>

                  {/* Link Tambahan jika Kost Memiliki Website Pribadi (Basic/Pro) */}
                  {kost.hasCustomWebsite && (
                    <div className="px-3.5 py-2 bg-emerald-50/60 dark:bg-emerald-950/30 border-t border-emerald-500/20 flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground truncate">Web Resmi {kost.name}</span>
                      <Link
                        href={`/kost/${kost.slug}`}
                        className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Buka Web</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* 3. KAWASAN KOS TERPOPULER DI PALEMBANG */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Kawasan Kos Terpopuler di Palembang
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Temukan kos nyaman di kawasan kampus, rumah sakit, LRT, dan pusat bisnis Kota Palembang
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PALEMBANG_POPULAR_AREAS.map((area) => {
            const isActiveArea = selectedAreaKey === area.key
            const areaMatchCount = kosts.filter((k) => {
              const effDistrict = inferPalembangDistrict(k.district, k.address)
              const hay = [
                effDistrict || "",
                k.district || "",
                k.address,
                k.listingTitle || "",
                k.name,
                k.description || "",
              ]
                .join(" ")
                .toLowerCase()
              return area.keywords.some((kw) => hay.includes(kw.toLowerCase()))
            }).length

            return (
              <button
                key={area.key}
                type="button"
                onClick={() => {
                  setSelectedDistrict("ALL")
                  setSelectedAreaKey((prev) =>
                    prev === area.key ? null : area.key
                  )
                  document
                    .getElementById("katalog-kost")
                    ?.scrollIntoView({ behavior: "smooth" })
                }}
                className={`group rounded-2xl p-4 text-left border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isActiveArea
                    ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35 ring-2 ring-emerald-500/30 shadow-sm"
                    : "border-border bg-card hover:border-emerald-500/50 hover:bg-accent/30 shadow-2xs"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isActiveArea
                          ? "bg-emerald-600 text-white"
                          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white"
                      }`}
                    >
                      <MapPin className="h-4 w-4" />
                    </div>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    >
                      {area.badge}
                    </Badge>
                  </div>

                  <div>
                    <p className="font-bold text-sm sm:text-base text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {area.title}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-1 line-clamp-2">
                      {area.subtitle}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border/60 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">
                    {areaMatchCount > 0
                      ? `${areaMatchCount} iklan tersedia`
                      : "Pilih kawasan"}
                  </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    {isActiveArea ? "Aktif" : "Filter"}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* 4. RINGKASAN TANYA JAWAB (FAQ CARDS) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Pertanyaan Umum Seputar Sewa Kos
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Ringkasan aturan reservasi kamar, uang jaminan, dan pengembalian dana di Kota Palembang
            </p>
          </div>
          <Link
            href="/faq"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
          >
            <HelpCircle className="h-4 w-4" />
            <span>Lihat Semua FAQ</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between gap-3 shadow-2xs">
            <div className="space-y-2">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CreditCard className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-foreground leading-snug">
                Opsi DP 30% atau Lunas 100%
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Kunci kamar lebih ringan dengan DP 30% (pelunasan 70% saat masuk) atau langsung Lunas 100% via QRIS, Virtual Account, dan E-Wallet bebas biaya admin (Rp 0).
              </p>
            </div>
            <Link
              href="/faq"
              className="pt-2.5 border-t border-border/60 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-between hover:underline"
            >
              <span>Detail pembayaran</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between gap-3 shadow-2xs">
            <div className="space-y-2">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-foreground leading-snug">
                Uang Jaminan Rp 100.000
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ditempatkan di luar harga sewa agar kamar langsung dikunci untuk Anda dan tidak dipesan orang lain, lalu diperhitungkan sebagai deposit saat check-in.
              </p>
            </div>
            <Link
              href="/kebijakan-privasi#ketentuan-reservasi"
              className="pt-2.5 border-t border-border/60 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-between hover:underline"
            >
              <span>Aturan reservasi</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between gap-3 shadow-2xs">
            <div className="space-y-2">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <RotateCcw className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-foreground leading-snug">
                Biaya Sewa Kembali 100% Utuh
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Jika batal sebelum masuk, 100% uang sewa murni dikembalikan utuh ke rekening Anda. Potongan pembatalan hanya berlaku pada Uang Jaminan Rp 100.000.
              </p>
            </div>
            <Link
              href="/kebijakan-privasi#ketentuan-refund"
              className="pt-2.5 border-t border-border/60 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-between hover:underline"
            >
              <span>Tabel potongan refund</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex flex-col justify-between gap-3 shadow-2xs">
            <div className="space-y-2">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Building2 className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold text-foreground leading-snug">
                Gratis Daftar Mitra Kos
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Kelola hingga 5 kamar dan 1 iklan tayang secara gratis di Palembang. Komisi hanya 5% khusus pada booking pertama dari halaman promosi.
              </p>
            </div>
            <Link
              href="/faq"
              className="pt-2.5 border-t border-border/60 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-between hover:underline"
            >
              <span>Info mitra pengelola</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. BANNER AJAKAN MITRA PEMILIK KOST (Hanya tampil untuk pengunjung belum login) */}
      {!session && (
        <section id="mitra-pemilik" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
          <Card className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 text-white border-0 shadow-2xl overflow-hidden relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <Badge className="bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  Untuk Pemilik & Pengelola Kos
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Biarkan Kamar Kosong Anda Cepat Terisi & Dikelola Tanpa Pusing!
                </h2>
                <p className="text-sm text-emerald-100/80 leading-relaxed">
                  Tak perlu lagi repot sebar brosur atau menagih sewa satu per satu. Promosikan kamar kosong Anda secara gratis, dapatkan penyewa berkualitas lebih cepat, dan pantau pemasukan kos dari mana saja.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-emerald-100">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Promosi Kamar Gratis di Halaman Utama</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BellRing className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Pengingat Jatuh Tempo Sewa Otomatis</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Pembayaran Sewa Praktis & e-Kuitansi Resmi</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Website Eksklusif Nama Kos Anda Sendiri</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-3">
                  <Link href="/daftar-kost">
                    <Button
                      size="lg"
                      className="bg-white text-emerald-950 hover:bg-emerald-50 font-bold rounded-xl gap-2"
                    >
                      <PlusCircle className="h-4 w-4" />
                      Daftarkan Kos Sekarang
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button
                      size="lg"
                      variant="outline"
                      className="border-emerald-400/40 bg-transparent text-white hover:bg-emerald-800/40 rounded-xl"
                    >
                      Masuk Dashboard Pengelola
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 space-y-4">
                  <h3 className="font-bold text-base">3 Langkah Mudah Memulai:</h3>
                  <ol className="space-y-3 text-xs text-emerald-100/90">
                    <li className="flex items-start gap-3">
                      <span className="h-6 w-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div>
                        <strong className="text-white block">Daftarkan Properti Kos Anda</strong>
                        Lengkapi profil kos, lokasi strategis, dan fasilitas unggulan yang Anda tawarkan.
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="h-6 w-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div>
                        <strong className="text-white block">Tayangkan Iklan Kamar Terbaikmu</strong>
                        Tampilkan foto kamar terbaik dan harga sewa menarik agar langsung dilirik calon penyewa.
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="h-6 w-6 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div>
                        <strong className="text-white block">Sambut Penghuni Baru Lebih Cepat</strong>
                        Terima pengajuan sewa langsung ke WhatsApp Anda dan nikmati pengelolaan kos yang rapi.
                      </div>
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </Card>
        </section>
      )}

      <ReservationModal
        room={modalKost?.promotedRoom || null}
        isOpen={Boolean(modalKost && modalKost.promotedRoom)}
        onClose={() => setModalKost(null)}
        adminPhone={modalKost?.phone}
        kostName={modalKost?.name}
      />
    </div>
  )
}
