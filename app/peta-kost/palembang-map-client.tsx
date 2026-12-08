"use client"

import { useMemo, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  BedDouble,
  ExternalLink,
  MapPin,
  Navigation,
  Search,
  SlidersHorizontal,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  formatMapPriceRange,
  type MapKostType,
  type PalembangMapKost,
} from "@/src/lib/palembang-map-seed"

const PalembangLeafletMap = dynamic(
  () =>
    import("@/src/components/map/palembang-leaflet-map").then(
      (mod) => mod.PalembangLeafletMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[420px] rounded-2xl border bg-muted/40 flex items-center justify-center text-xs text-muted-foreground">
        Memuat peta interaktif Palembang...
      </div>
    ),
  }
)

export function PalembangMapClient({
  initialKosts,
}: {
  initialKosts: PalembangMapKost[]
}) {
  const [search, setSearch] = useState("")
  const [selectedType, setSelectedType] = useState<"ALL" | MapKostType>("ALL")
  const [selectedDistrict, setSelectedDistrict] = useState("ALL")
  const [priceFilter, setPriceFilter] = useState<
    "ALL" | "UNDER_800" | "800_1200" | "OVER_1200"
  >("ALL")
  const [selectedId, setSelectedId] = useState<string | null>(
    initialKosts[0]?.id || null
  )

  const districts = useMemo(() => {
    return Array.from(new Set(initialKosts.map((k) => k.district))).sort()
  }, [initialKosts])

  const filteredKosts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return initialKosts.filter((k) => {
      if (selectedType !== "ALL" && k.type !== selectedType) return false
      if (selectedDistrict !== "ALL" && k.district !== selectedDistrict) {
        return false
      }
      if (priceFilter === "UNDER_800" && k.priceMin > 800000) return false
      if (
        priceFilter === "800_1200" &&
        (k.priceMax < 800000 || k.priceMin > 1200000)
      ) {
        return false
      }
      if (priceFilter === "OVER_1200" && k.priceMax <= 1200000) return false

      if (!q) return true
      return (
        k.name.toLowerCase().includes(q) ||
        k.address.toLowerCase().includes(q) ||
        k.district.toLowerCase().includes(q)
      )
    })
  }, [initialKosts, search, selectedType, selectedDistrict, priceFilter])

  const selectedKost = useMemo(
    () =>
      filteredKosts.find((k) => k.id === selectedId) ||
      filteredKosts[0] ||
      null,
    [filteredKosts, selectedId]
  )

  const getTypeBadge = (type: MapKostType) => {
    if (type === "PUTRA") {
      return (
        <span className="inline-block rounded-md border border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800 px-1.5 py-0.5 text-[10px] font-bold">
          Putra
        </span>
      )
    }
    if (type === "PUTRI") {
      return (
        <span className="inline-block rounded-md border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 px-1.5 py-0.5 text-[10px] font-bold">
          Putri
        </span>
      )
    }
    return (
      <span className="inline-block rounded-md border border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 px-1.5 py-0.5 text-[10px] font-bold">
        Campur
      </span>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-50/70 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 text-xs gap-1.5"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Peta Persebaran Kos Kota Palembang</span>
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Eksplorasi Lokasi Kos di Peta Palembang
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            Bandingkan titik koordinat kos, kisaran harga sewa bulanan, jumlah kamar, dan tipe hunian di berbagai kawasan Kota Palembang secara langsung.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded-full bg-emerald-600 inline-block" />
            Campur
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded-full bg-rose-600 inline-block" />
            Putri
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-3 w-3 rounded-full bg-blue-600 inline-block" />
            Putra
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border bg-card p-3.5 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama kos, jalan, atau kawasan (misal: Silaberanti, 5 Ulu, Bukit)..."
              className="pl-9 h-10 rounded-xl text-xs sm:text-sm"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              aria-label="Filter kecamatan Palembang"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs sm:text-sm font-medium"
            >
              <option value="ALL">Semua Kecamatan / Area ({districts.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as any)}
              aria-label="Filter harga sewa"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs sm:text-sm font-medium"
            >
              <option value="ALL">Semua Rentang Harga</option>
              <option value="UNDER_800">Sampai Rp 800.000 / bln</option>
              <option value="800_1200">Rp 800.000 – Rp 1.200.000</option>
              <option value="OVER_1200">Di atas Rp 1.200.000 / bln</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mr-1">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Tipe:
            </span>
            {(
              [
                { key: "ALL", label: "Semua Tipe" },
                { key: "CAMPUR", label: "Kos Campur" },
                { key: "PUTRI", label: "Kos Putri" },
                { key: "PUTRA", label: "Kos Putra" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelectedType(opt.key)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedType === opt.key
                    ? "bg-emerald-600 text-white"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Menampilkan <strong className="text-foreground">{filteredKosts.length}</strong> dari{" "}
            {initialKosts.length} titik kos terpetakan
          </p>
        </div>
      </div>

      {/* Main Split View: Map + List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Map Canvas */}
        <div className="lg:col-span-8 space-y-3">
          <div className="h-[380px] sm:h-[440px] lg:h-[620px] rounded-2xl border border-border bg-card p-1.5 shadow-xs">
            <PalembangLeafletMap
              kosts={filteredKosts}
              selectedId={selectedKost?.id || null}
              onSelect={(id) => setSelectedId(id)}
            />
          </div>

          {/* Highlighted Selected Kost Detail Bar */}
          {selectedKost && (
            <div className="rounded-2xl border border-emerald-500/30 bg-card p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {getTypeBadge(selectedKost.type)}
                  <Badge variant="outline" className="text-[10px]">
                    {selectedKost.district}
                  </Badge>
                  <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                    <BedDouble className="h-3.5 w-3.5 text-emerald-600" />
                    {selectedKost.totalRooms} Kamar
                  </span>
                </div>
                <h2 className="text-base font-bold text-foreground truncate">
                  {selectedKost.name}
                </h2>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {selectedKost.address}
                </p>
              </div>

              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                <div className="text-left sm:text-right">
                  <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                    {formatMapPriceRange(
                      selectedKost.priceMin,
                      selectedKost.priceMax
                    )}
                  </p>
                  <p className="text-[11px] text-muted-foreground">per bulan</p>
                </div>
                <Button
                  asChild
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs gap-1.5"
                >
                  <a
                    href={`https://www.google.com/maps?q=${selectedKost.latitude},${selectedKost.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Rute Google Maps</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable List of Kosts */}
        <div className="lg:col-span-4 rounded-2xl border bg-card overflow-hidden flex flex-col h-[520px] lg:h-[736px]">
          <div className="px-4 py-3 border-b bg-muted/30 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Daftar Titik Kos ({filteredKosts.length})
            </span>
            <Link
              href="/#katalog-kost"
              className="text-xs font-semibold text-emerald-600 hover:underline"
            >
              Booking Online &rarr;
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border/60">
            {filteredKosts.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MapPin className="mx-auto h-7 w-7 text-muted-foreground/50" />
                <p className="text-sm font-semibold text-foreground">
                  Titik kos tidak ditemukan
                </p>
                <p className="text-xs text-muted-foreground">
                  Coba ubah kata kunci pencarian atau reset filter kecamatan.
                </p>
              </div>
            ) : (
              filteredKosts.map((kost) => {
                const isSelected = selectedKost?.id === kost.id
                return (
                  <button
                    key={kost.id}
                    type="button"
                    onClick={() => setSelectedId(kost.id)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-l-4 border-l-emerald-600"
                        : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {getTypeBadge(kost.type)}
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {kost.totalRooms} Kamar
                      </span>
                    </div>
                    <p className="text-sm font-bold text-foreground line-clamp-1">
                      {kost.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">
                      {kost.address}
                    </p>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatMapPriceRange(kost.priceMin, kost.priceMax)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {kost.district}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
