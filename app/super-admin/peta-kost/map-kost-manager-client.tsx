"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  BedDouble,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  createMapKostAction,
  deleteMapKostAction,
  toggleMapKostActiveAction,
  updateMapKostAction,
  type MapKostFormInput,
} from "@/src/actions/palembang-map.action"
import {
  formatMapPriceRange,
  parseGoogleMapsPair,
  type MapKostType,
  type PalembangMapKost,
} from "@/src/lib/palembang-map-seed"

const EMPTY_FORM: MapKostFormInput = {
  name: "",
  address: "",
  district: "Seberang Ulu I",
  latitude: -2.981055,
  longitude: 104.7499621,
  totalRooms: 10,
  type: "CAMPUR",
  priceMin: 800000,
  priceMax: 1000000,
  isActive: true,
}

export function MapKostManagerClient({
  initialKosts,
}: {
  initialKosts: PalembangMapKost[]
}) {
  const router = useRouter()
  const [kosts, setKosts] = useState<PalembangMapKost[]>(initialKosts)
  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState<"ALL" | MapKostType>("ALL")
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<MapKostFormInput>(EMPTY_FORM)
  const [coordsPaste, setCoordsPaste] = useState("")
  const [feedback, setFeedback] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)
  const [isPending, startTransition] = useTransition()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return kosts.filter((k) => {
      if (typeFilter !== "ALL" && k.type !== typeFilter) return false
      if (!q) return true
      return (
        k.name.toLowerCase().includes(q) ||
        k.address.toLowerCase().includes(q) ||
        k.district.toLowerCase().includes(q)
      )
    })
  }, [kosts, search, typeFilter])

  const stats = useMemo(() => {
    const activeCount = kosts.filter((k) => k.isActive).length
    const totalRooms = kosts.reduce((sum, k) => sum + (k.totalRooms || 0), 0)
    const putra = kosts.filter((k) => k.type === "PUTRA").length
    const putri = kosts.filter((k) => k.type === "PUTRI").length
    const campur = kosts.filter((k) => k.type === "CAMPUR").length
    return { total: kosts.length, activeCount, totalRooms, putra, putri, campur }
  }, [kosts])

  const openCreateModal = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setCoordsPaste("")
    setFeedback(null)
    setModalOpen(true)
  }

  const openEditModal = (item: PalembangMapKost) => {
    setEditingId(item.id)
    setForm({
      name: item.name,
      address: item.address,
      district: item.district,
      latitude: item.latitude,
      longitude: item.longitude,
      totalRooms: item.totalRooms,
      type: item.type,
      priceMin: item.priceMin,
      priceMax: item.priceMax,
      isActive: item.isActive,
    })
    setCoordsPaste(`${item.latitude}, ${item.longitude}`)
    setFeedback(null)
    setModalOpen(true)
  }

  const handlePasteCoordinates = (val: string) => {
    setCoordsPaste(val)
    const parsed = parseGoogleMapsPair(val)
    if (parsed) {
      setForm((prev) => ({
        ...prev,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      }))
    }
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    startTransition(async () => {
      if (editingId) {
        const res = await updateMapKostAction(editingId, form)
        if (!res.success || !res.item) {
          setFeedback({
            type: "error",
            text: res.error || "Gagal memperbarui titik kost.",
          })
          return
        }
        setKosts((prev) =>
          prev.map((k) => (k.id === editingId ? res.item! : k))
        )
        setFeedback({
          type: "success",
          text: `Titik kost "${res.item.name}" berhasil diperbarui.`,
        })
      } else {
        const res = await createMapKostAction(form)
        if (!res.success || !res.item) {
          setFeedback({
            type: "error",
            text: res.error || "Gagal menambahkan titik kost.",
          })
          return
        }
        setKosts((prev) => [res.item!, ...prev])
        setFeedback({
          type: "success",
          text: `Titik kost "${res.item.name}" berhasil ditambahkan ke peta.`,
        })
      }
      setModalOpen(false)
      router.refresh()
    })
  }

  const handleToggleActive = (item: PalembangMapKost) => {
    startTransition(async () => {
      const res = await toggleMapKostActiveAction(item.id)
      if (res.success) {
        setKosts((prev) =>
          prev.map((k) =>
            k.id === item.id ? { ...k, isActive: !k.isActive } : k
          )
        )
        router.refresh()
      }
    })
  }

  const handleDelete = (item: PalembangMapKost) => {
    if (
      !confirm(
        `Hapus titik kost "${item.name}" dari Peta Persebaran Kos Palembang?`
      )
    ) {
      return
    }
    startTransition(async () => {
      const res = await deleteMapKostAction(item.id)
      if (res.success) {
        setKosts((prev) => prev.filter((k) => k.id !== item.id))
        setFeedback({
          type: "success",
          text: `Titik kost "${item.name}" telah dihapus.`,
        })
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Manajemen Peta Kos Palembang
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Kelola titik koordinat Google Maps, kisaran harga, jumlah kamar, dan tipe kos yang tampil di halaman peta publik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/peta-kost" target="_blank">
              <ExternalLink className="h-4 w-4 text-emerald-600" />
              <span>Lihat Peta Publik</span>
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openCreateModal}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Titik Kos</span>
          </Button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && !modalOpen && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-2xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Total Titik Kos</CardDescription>
            <CardTitle className="text-2xl font-extrabold">{stats.total}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Data koordinat tersimpan
          </CardContent>
        </Card>

        <Card className="shadow-2xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Tampil di Peta Publik</CardDescription>
            <CardTitle className="text-2xl font-extrabold text-emerald-600">
              {stats.activeCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {stats.total - stats.activeCount} titik disembunyikan
          </CardContent>
        </Card>

        <Card className="shadow-2xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Total Kapasitas Kamar</CardDescription>
            <CardTitle className="text-2xl font-extrabold">
              {stats.totalRooms.toLocaleString("id-ID")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Akumulasi seluruh titik kos
          </CardContent>
        </Card>

        <Card className="shadow-2xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs">Sebaran Tipe Kos</CardDescription>
            <CardTitle className="text-sm font-bold pt-1">
              {stats.campur} Campur • {stats.putri} Putri • {stats.putra} Putra
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Kota Palembang &amp; sekitar
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <Card className="shadow-2xs">
        <CardHeader className="pb-4 border-b border-border/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama kos, alamat, atau kecamatan..."
                className="pl-9 h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "CAMPUR", "PUTRI", "PUTRA"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    typeFilter === t
                      ? "bg-emerald-600 text-white"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "ALL" ? "Semua" : t === "CAMPUR" ? "Campur" : t === "PUTRI" ? "Putri" : "Putra"}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground border-b">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">Nama Kos &amp; Alamat</th>
                  <th className="text-left font-semibold px-3 py-3">Kecamatan</th>
                  <th className="text-left font-semibold px-3 py-3">Tipe &amp; Kamar</th>
                  <th className="text-left font-semibold px-3 py-3">Harga / Bulan</th>
                  <th className="text-left font-semibold px-3 py-3">Koordinat</th>
                  <th className="text-center font-semibold px-3 py-3">Status</th>
                  <th className="text-right font-semibold px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/25">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-bold text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {item.address}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs">
                      {item.district}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <Badge variant="outline" className="w-fit text-[10px]">
                          {item.type}
                        </Badge>
                        <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                          <BedDouble className="h-3 w-3" /> {item.totalRooms} Kamar
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-400 text-xs">
                      {formatMapPriceRange(item.priceMin, item.priceMax)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                      <a
                        href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-emerald-600 hover:underline inline-flex items-center gap-1"
                      >
                        <MapPin className="h-3 w-3 text-emerald-600" />
                        {item.latitude}, {item.longitude}
                      </a>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <Badge
                        className={
                          item.isActive
                            ? "bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]"
                            : "bg-zinc-400 hover:bg-zinc-400 text-white text-[10px]"
                        }
                      >
                        {item.isActive ? "Aktif" : "Disembunyikan"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(item)}
                          className="h-8 px-2.5 text-xs gap-1"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isPending}
                          onClick={() => handleToggleActive(item)}
                          title={
                            item.isActive
                              ? "Sembunyikan dari peta publik"
                              : "Tampilkan di peta publik"
                          }
                          className="h-8 w-8"
                        >
                          {item.isActive ? (
                            <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Eye className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isPending}
                          onClick={() => handleDelete(item)}
                          title="Hapus titik kos"
                          className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Modal Tambah / Edit Titik Kos */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold">
                  {editingId ? "Edit Titik Kos Peta" : "Tambah Titik Kos Baru"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Ambil titik koordinat dari Google Maps (contoh: -2.981055, 104.7499621)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {feedback && feedback.type === "error" && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
                {feedback.text}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <Label htmlFor="mk-name">Nama Kost *</Label>
                <Input
                  id="mk-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Kost Wiona"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="mk-type">Tipe Kost *</Label>
                  <select
                    id="mk-type"
                    value={form.type}
                    onChange={(e) =>
                      setForm({ ...form, type: e.target.value as MapKostType })
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="CAMPUR">Campuran</option>
                    <option value="PUTRI">Putri</option>
                    <option value="PUTRA">Putra</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="mk-rooms">Jumlah Kamar *</Label>
                  <Input
                    id="mk-rooms"
                    type="number"
                    min={1}
                    required
                    value={form.totalRooms}
                    onChange={(e) =>
                      setForm({ ...form, totalRooms: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="mk-district">Kecamatan / Area *</Label>
                  <Input
                    id="mk-district"
                    required
                    value={form.district}
                    onChange={(e) =>
                      setForm({ ...form, district: e.target.value })
                    }
                    placeholder="Seberang Ulu I"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="mk-address">Alamat Lengkap *</Label>
                <Textarea
                  id="mk-address"
                  rows={2}
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Jl. ... Kel. ..., Kec. ..., Kota Palembang"
                />
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-2.5">
                <div className="space-y-1">
                  <Label htmlFor="mk-paste" className="text-emerald-800 dark:text-emerald-300 font-semibold">
                    Tempel Koordinat Google Maps (Otomatis Pisah Lat &amp; Lng)
                  </Label>
                  <Input
                    id="mk-paste"
                    value={coordsPaste}
                    onChange={(e) => handlePasteCoordinates(e.target.value)}
                    placeholder="Contoh: -2.981055, 104.7499621"
                    className="font-mono text-xs bg-background"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="mk-lat">Latitude *</Label>
                    <Input
                      id="mk-lat"
                      type="number"
                      step="any"
                      required
                      value={form.latitude}
                      onChange={(e) =>
                        setForm({ ...form, latitude: Number(e.target.value) })
                      }
                      className="font-mono text-xs bg-background"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="mk-lng">Longitude *</Label>
                    <Input
                      id="mk-lng"
                      type="number"
                      step="any"
                      required
                      value={form.longitude}
                      onChange={(e) =>
                        setForm({ ...form, longitude: Number(e.target.value) })
                      }
                      className="font-mono text-xs bg-background"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="mk-pmin">Harga Minimum (Rp / bln) *</Label>
                  <Input
                    id="mk-pmin"
                    type="number"
                    min={50000}
                    step={10000}
                    required
                    value={form.priceMin}
                    onChange={(e) =>
                      setForm({ ...form, priceMin: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mk-pmax">Harga Maksimum (Rp / bln)</Label>
                  <Input
                    id="mk-pmax"
                    type="number"
                    min={50000}
                    step={10000}
                    value={form.priceMax}
                    onChange={(e) =>
                      setForm({ ...form, priceMax: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
                <span className="font-medium text-foreground">
                  Tampilkan titik kost ini di Peta Publik (`/peta-kost`)
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{editingId ? "Simpan Perubahan" : "Tambahkan ke Peta"}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
