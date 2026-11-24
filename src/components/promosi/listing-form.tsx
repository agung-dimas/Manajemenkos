"use client"

import { useState, useTransition, ChangeEvent } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Save,
  Star,
  X,
  FileEdit,
  ImageIcon,
  Sofa,
  Wallet,
  ClipboardList,
  AlertCircle,
  MapPin,
  LocateFixed,
  Compass,
} from "lucide-react"
import {
  LISTING_BATHROOM_FACILITY_OPTIONS,
  LISTING_PARKING_FACILITY_OPTIONS,
  LISTING_ROOM_FACILITY_OPTIONS,
  LISTING_RULE_OPTIONS,
  LISTING_SHARED_FACILITY_OPTIONS,
  formatRupiah,
  kostTypeLabel,
} from "@/src/lib/listing"
import {
  createListing,
  updateListing,
  uploadListingPhoto,
  type ListingInput,
} from "@/src/actions/promosi.action"
import { SubscriptionPromoModal } from "@/src/components/subscription/subscription-promo-modal"
import {
  PALEMBANG_CITY_NAME,
  PALEMBANG_DISTRICTS,
  inferPalembangDistrict,
} from "@/src/lib/palembang-scope"

export interface ListingFormRoom {
  id: string
  number: string
  floor: number
  price: number
  size: string | null
  status: string
  description: string | null
  photos: string[]
  facilities: string[]
}

interface ListingFormProps {
  mode: "create" | "edit"
  listingId?: string
  initial?: Partial<ListingInput>
  rooms: ListingFormRoom[]
  kost: { name: string; type: string; city: string; address: string }
  planName: string
}

const STEPS = [
  { key: "data", title: "Data Kamar", icon: FileEdit },
  { key: "foto", title: "Foto Kost", icon: ImageIcon },
  { key: "fasilitas", title: "Fasilitas", icon: Sofa },
  { key: "harga", title: "Harga & Ketentuan", icon: Wallet },
  { key: "aturan", title: "Peraturan & Review", icon: ClipboardList },
] as const

async function compressImage(file: File, maxDimension = 1600, quality = 0.8): Promise<File> {
  if (!file.type.startsWith("image/")) return file
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (event) => {
      const img = new Image()
      img.src = event.target?.result as string
      img.onload = () => {
        let { width, height } = img
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width)
            width = maxDimension
          } else {
            width = Math.round((width * maxDimension) / height)
            height = maxDimension
          }
        }
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d")
        if (!ctx) return resolve(file)
        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file)
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }))
          },
          "image/jpeg",
          quality
        )
      }
      img.onerror = () => resolve(file)
    }
    reader.onerror = () => resolve(file)
  })
}

function ChipSelector({
  options,
  selected,
  onChange,
  placeholder = "Tambah lainnya...",
}: {
  options: string[]
  selected: string[]
  onChange: (value: string[]) => void
  placeholder?: string
}) {
  const [custom, setCustom] = useState("")
  const allOptions = Array.from(new Set([...options, ...selected]))

  const toggle = (item: string) => {
    onChange(selected.includes(item) ? selected.filter((s) => s !== item) : [...selected, item])
  }

  const addCustom = () => {
    const value = custom.trim()
    if (!value) return
    if (!selected.includes(value)) onChange([...selected, value])
    setCustom("")
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {allOptions.map((item) => {
          const active = selected.includes(item)
          return (
            <button
              key={item}
              type="button"
              onClick={() => toggle(item)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                active
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                  : "border-border bg-background text-muted-foreground hover:border-emerald-400 hover:text-foreground"
              )}
            >
              {active && <Check className="h-3 w-3" />}
              {item}
            </button>
          )
        })}
      </div>
      <div className="flex gap-2 max-w-sm">
        <Input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              addCustom()
            }
          }}
          placeholder={placeholder}
          className="h-8 text-xs"
        />
        <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={addCustom}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}

function SectionTitle({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="space-y-0.5">
      <h3 className="text-sm font-bold">{title}</h3>
      {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
    </div>
  )
}

export function ListingForm({ mode, listingId, initial, rooms, kost, planName }: ListingFormProps) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [promoOpen, setPromoOpen] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)

  const [form, setForm] = useState<ListingInput>({
    roomId: initial?.roomId || null,
    title: initial?.title || "",
    description: initial?.description || "",
    roomType: initial?.roomType || "",
    roomSize: initial?.roomSize || "3x4",
    availableRooms: 1,
    pricePerMonth: initial?.pricePerMonth || 0,
    pricePer3Month: initial?.pricePer3Month || null,
    pricePer6Month: initial?.pricePer6Month || null,
    pricePerYear: initial?.pricePerYear || null,
    deposit: initial?.deposit || null,
    minRentMonths: initial?.minRentMonths || 1,
    availableFrom: initial?.availableFrom || null,
    electricityIncluded: initial?.electricityIncluded || false,
    photos: initial?.photos || [],
    roomFacilities: initial?.roomFacilities || [],
    bathroomFacilities: initial?.bathroomFacilities || [],
    sharedFacilities: initial?.sharedFacilities || [],
    parkingFacilities: initial?.parkingFacilities || [],
    rules: initial?.rules || [],
    nearbyPlaces: initial?.nearbyPlaces || [],
    district:
      initial?.district || inferPalembangDistrict(null, kost.address) || "Ilir Barat I",
    addressNotes: initial?.addressNotes || "",
    mapQuery:
      initial?.mapQuery ||
      (initial?.latitude && initial?.longitude
        ? `${initial.latitude}, ${initial.longitude}`
        : `${kost.name}, ${kost.address}, Palembang`),
    latitude: initial?.latitude ?? null,
    longitude: initial?.longitude ?? null,
    kostAddress: initial?.kostAddress || kost.address,
    kostCity: PALEMBANG_CITY_NAME,
  })
  const [nearbyList, setNearbyList] = useState<string[]>(initial?.nearbyPlaces || [])
  const [nearbyCategory, setNearbyCategory] = useState("Kampus / Sekolah")
  const [nearbyName, setNearbyName] = useState("")
  const [nearbyDistance, setNearbyDistance] = useState("")
  const [isLocatingGps, setIsLocatingGps] = useState(false)

  // Ekstrak koordinat lat,lng otomatis jika user mem-paste link Google Maps atau mengetik koordinat
  const handleMapInput = (raw: string) => {
    // Cek pola @-2.976074,104.775431 atau ?q=-2.976074,104.775431 atau angka koordinat langsung
    const coordMatch = raw.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/)
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1])
      const lng = parseFloat(coordMatch[2])
      setForm((prev) => ({
        ...prev,
        mapQuery: `${lat}, ${lng}`,
        latitude: lat,
        longitude: lng,
      }))
    } else {
      setForm((prev) => ({
        ...prev,
        mapQuery: raw,
        latitude: null,
        longitude: null,
      }))
    }
  }

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Browser Anda tidak mendukung fitur GPS Geolocation.")
      return
    }
    setIsLocatingGps(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setForm((prev) => ({
          ...prev,
          mapQuery: `${lat}, ${lng}`,
          latitude: lat,
          longitude: lng,
        }))
        setIsLocatingGps(false)
      },
      (err) => {
        setIsLocatingGps(false)
        setError(
          err.code === 1
            ? "Izin lokasi GPS ditolak oleh browser. Anda tetap bisa mengetik nama jalan atau mem-paste link Google Maps."
            : "Gagal mengambil titik GPS saat ini. Silakan ketik alamat atau koordinat secara manual."
        )
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleAddNearbyLandmark = () => {
    if (!nearbyName.trim()) return
    const dist = nearbyDistance.trim() ? ` (${nearbyDistance.trim()})` : ""
    const formatted = `${nearbyCategory}: ${nearbyName.trim()}${dist}`
    if (!nearbyList.includes(formatted)) {
      setNearbyList((prev) => [...prev, formatted])
    }
    setNearbyName("")
    setNearbyDistance("")
  }

  const handleRemoveNearbyLandmark = (item: string) => {
    setNearbyList((prev) => prev.filter((x) => x !== item))
  }

  const update = <K extends keyof ListingInput>(key: K, value: ListingInput[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSelectRoom = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) {
      update("roomId", null)
      return
    }
    setForm((prev) => ({
      ...prev,
      roomId: room.id,
      roomSize: room.size || prev.roomSize,
      pricePerMonth: prev.pricePerMonth || room.price,
      description: prev.description || room.description || "",
      photos: prev.photos.length > 0 ? prev.photos : room.photos,
      roomFacilities: prev.roomFacilities.length > 0 ? prev.roomFacilities : room.facilities,
      title:
        prev.title ||
        `${kostTypeLabel(kost.type)} ${kost.name} Tipe Kamar ${room.number} ${kost.city}`,
    }))
  }

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ""
    if (files.length === 0) return
    const remaining = 10 - form.photos.length
    const toUpload = files.slice(0, remaining)
    setError(null)
    setUploadingCount(toUpload.length)

    for (const file of toUpload) {
      const compressed = await compressImage(file)
      const fd = new FormData()
      fd.append("photo", compressed)
      const res = await uploadListingPhoto(fd)
      if (res.success) {
        setForm((prev) => ({ ...prev, photos: [...prev.photos, res.url] }))
      } else {
        setError(res.error || "Gagal mengunggah foto.")
      }
      setUploadingCount((c) => Math.max(0, c - 1))
    }
  }

  const removePhoto = (url: string) => update("photos", form.photos.filter((p) => p !== url))
  const makeCover = (url: string) => update("photos", [url, ...form.photos.filter((p) => p !== url)])

  const validateStep = (index: number): string | null => {
    if (index === 0) {
      if (form.title.trim().length < 10) return "Judul iklan minimal 10 karakter."
      if (form.description.trim().length < 30) return "Deskripsi minimal 30 karakter."
    }
    if (index === 1 && form.photos.length < 3) return "Unggah minimal 3 foto kost."
    if (index === 2 && form.roomFacilities.length === 0) return "Pilih minimal 1 fasilitas kamar."
    if (index === 3 && (!form.pricePerMonth || form.pricePerMonth <= 0)) return "Harga sewa per bulan wajib diisi."
    return null
  }

  const next = () => {
    const err = validateStep(step)
    if (err) {
      setError(err)
      return
    }
    setError(null)
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const back = () => {
    setError(null)
    setStep((s) => Math.max(0, s - 1))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const submit = (asDraft: boolean) => {
    const payload: ListingInput = {
      ...form,
      nearbyPlaces: nearbyList.filter(Boolean),
    }
    if (!asDraft) {
      for (let i = 0; i < STEPS.length - 1; i++) {
        const err = validateStep(i)
        if (err) {
          setStep(i)
          setError(err)
          return
        }
      }
    }
    setError(null)
    startTransition(async () => {
      const res =
        mode === "edit" && listingId
          ? await updateListing(listingId, payload, asDraft)
          : await createListing(payload, asDraft)
      if (!res.success) {
        if ((res as any).quotaExceeded) setPromoOpen(true)
        setError(res.error || "Gagal menyimpan iklan.")
        return
      }
      router.push("/dashboard/promosi")
      router.refresh()
    })
  }

  const parseNum = (v: string) => {
    const n = parseInt(v.replace(/[^0-9]/g, ""), 10)
    return isNaN(n) ? null : n
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/dashboard/promosi" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar Iklan
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {mode === "edit" ? "Edit Iklan Kost" : "Ajukan Iklan Kost Baru"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Lengkapi data iklan seperti di Mamikos. Iklan yang lengkap & foto jelas lebih cepat diverifikasi dan lebih banyak dilihat.
          </p>
        </div>
      </div>

      {/* Stepper */}
      <Card className="shadow-xs">
        <CardContent className="p-3 sm:p-4">
          <ol className="grid grid-cols-5 gap-1 sm:gap-2">
            {STEPS.map((s, i) => {
              const done = i < step
              const active = i === step
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => (i < step ? setStep(i) : undefined)}
                    className={cn(
                      "w-full flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 rounded-lg p-1.5 sm:p-2 text-center sm:text-left transition-colors",
                      i < step && "cursor-pointer hover:bg-muted/60"
                    )}
                  >
                    <span
                      className={cn(
                        "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border",
                        done && "bg-emerald-600 border-emerald-600 text-white",
                        active && "border-emerald-600 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300",
                        !done && !active && "border-border text-muted-foreground"
                      )}
                    >
                      {done ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
                    </span>
                    <span
                      className={cn(
                        "text-[10px] sm:text-xs font-semibold leading-tight",
                        active ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {s.title}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </CardContent>
      </Card>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>{STEPS[step].title}</CardTitle>
          <CardDescription>
            {step === 0 && "Pilih kamar yang ingin dipromosikan dan tulis informasi utama iklan."}
            {step === 1 && "Unggah 3–10 foto. Foto pertama akan menjadi foto sampul iklan."}
            {step === 2 && "Centang fasilitas yang tersedia agar calon penyewa mudah membandingkan."}
            {step === 3 && "Atur harga sewa dan ketentuan pengajuan sewa."}
            {step === 4 && "Tambahkan peraturan kost, lokasi sekitar, lalu periksa kembali sebelum diajukan."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* STEP 1 — DATA KAMAR & LOKASI KOST */}
          {step === 0 && (
            <>
              {/* Bagian Lokasi, Alamat, Patokan & Titik Peta Google Maps */}
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-50/30 dark:bg-emerald-950/15 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                      <MapPin className="h-4 w-4 text-emerald-600" />
                      Lokasi Kost & Titik Peta Google Maps
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Atur alamat lengkap, patokan gang/jalan, dan titik koordinat peta agar calon penyewa mudah menemukan kost Anda.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isLocatingGps}
                    onClick={handleUseCurrentGps}
                    className="h-8 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-300 bg-background hover:bg-emerald-50 dark:hover:bg-emerald-950/40 gap-1.5 shrink-0"
                  >
                    {isLocatingGps ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                    Ambil Titik GPS Saat Ini
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="kostCity" className="text-xs">Wilayah Kota</Label>
                    <Input
                      id="kostCity"
                      value="Kota Palembang"
                      readOnly
                      className="bg-muted/60 font-semibold cursor-not-allowed"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="district" className="text-xs">Kecamatan di Palembang</Label>
                    <select
                      id="district"
                      value={form.district || ""}
                      onChange={(e) => update("district", e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {form.district &&
                        !PALEMBANG_DISTRICTS.some(
                          (d) => d.toLowerCase() === form.district?.toLowerCase()
                        ) && <option value={form.district}>{form.district}</option>}
                      {PALEMBANG_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          Kec. {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="kostAddress" className="text-xs">Alamat Lengkap Kost (di Palembang)</Label>
                  <Input
                    id="kostAddress"
                    value={form.kostAddress || ""}
                    onChange={(e) => update("kostAddress", e.target.value)}
                    placeholder="Contoh: Jl. Srijaya Negara Lrg. Siguntang No. 12, Bukit Besar"
                    className="bg-background"
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="addressNotes" className="text-xs">Catatan Patokan Jalan / Gang (Seperti Mamikos)</Label>
                  <Input
                    id="addressNotes"
                    value={form.addressNotes || ""}
                    onChange={(e) => update("addressNotes", e.target.value)}
                    placeholder="Contoh: Masuk gang sebelah Indomaret sekitar 50m, rumah tingkat pagar hijau"
                    className="bg-background"
                  />
                </div>

                <div className="grid gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <Label htmlFor="mapQuery" className="text-xs flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5 text-emerald-600" />
                      Titik Peta Google Maps (Paste Link Maps / Koordinat GPS / Nama Tempat)
                    </Label>
                    {form.latitude && form.longitude && (
                      <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                        GPS Akurat: {form.latitude}, {form.longitude}
                      </Badge>
                    )}
                  </div>
                  <Input
                    id="mapQuery"
                    value={form.mapQuery || ""}
                    onChange={(e) => handleMapInput(e.target.value)}
                    placeholder="Paste link Google Maps, koordinat (-2.976074, 104.775431), atau ketik nama jalan..."
                    className="bg-background"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Tips: Anda bisa menyalin URL dari Google Maps lalu paste di kolom ini — sistem akan otomatis membaca koordinat titik kost Anda.
                  </p>
                </div>

                {/* Live Map Preview */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Pratinjau Titik Peta Langsung:
                  </span>
                  <div className="rounded-xl overflow-hidden border border-border h-52 bg-muted">
                    <iframe
                      title="Pratinjau Peta Lokasi Kost"
                      src={`https://www.google.com/maps?q=${encodeURIComponent(
                        form.mapQuery?.trim() || `${form.kostAddress || kost.address}, ${form.kostCity || kost.city}`
                      )}&output=embed`}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Kamar yang Dipromosikan</Label>
                <select
                  value={form.roomId || ""}
                  onChange={(e) => handleSelectRoom(e.target.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">— Tidak terhubung ke kamar tertentu —</option>
                  {rooms.map((r) => {
                    const isSelectable =
                      r.status === "KOSONG" || (mode === "edit" && form.roomId === r.id)
                    return (
                      <option key={r.id} value={r.id} disabled={!isSelectable}>
                        Kamar {r.number} (Lantai {r.floor}) • {formatRupiah(r.price)} •{" "}
                        {r.status === "KOSONG"
                          ? "Kosong (Siap Dipromosikan)"
                          : r.status === "TERISI"
                          ? "Terisi / Direservasi"
                          : "Perbaikan"}
                      </option>
                    )
                  })}
                </select>
                <p className="text-[11px] text-muted-foreground">
                  Promosi dikhususkan untuk 1 kamar kosong. Iklan otomatis disembunyikan saat kamar direservasi/terisi, dan otomatis tampil kembali apabila reservasi dibatalkan atau kamar kosong kembali.
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="title">Judul Iklan</Label>
                <Input
                  id="title"
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                  placeholder="Contoh: Kost Putri Bu Wati Tipe A Dekat Kampus Palembang"
                  maxLength={100}
                />
                <p className="text-[11px] text-muted-foreground">{form.title.length}/100 karakter • Sertakan tipe kost, nama, dan area.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="roomType">Nama Tipe / Nomor Kamar</Label>
                  <Input
                    id="roomType"
                    value={form.roomType || ""}
                    onChange={(e) => update("roomType", e.target.value)}
                    placeholder="Contoh: Tipe Kamar 01 / Deluxe"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="roomSize">Ukuran Kamar (meter)</Label>
                  <Input
                    id="roomSize"
                    value={form.roomSize || ""}
                    onChange={(e) => update("roomSize", e.target.value)}
                    placeholder="3x4"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="availableRooms">Jumlah Kamar Tersedia</Label>
                  <Input
                    id="availableRooms"
                    type="number"
                    min={1}
                    value={form.availableRooms}
                    onChange={(e) => update("availableRooms", parseInt(e.target.value) || 1)}
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description">Deskripsi Kost & Kamar</Label>
                <Textarea
                  id="description"
                  rows={6}
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                  placeholder="Ceritakan kelebihan kost Anda: suasana, keamanan, akses jalan, kebersihan, dll."
                />
                <p className="text-[11px] text-muted-foreground">{form.description.length} karakter (min. 30)</p>
              </div>
            </>
          )}

          {/* STEP 2 — FOTO */}
          {step === 1 && (
            <>
              <div className="grid gap-2 sm:grid-cols-3 text-xs">
                {[
                  "Foto tampak depan bangunan kost",
                  "Foto dalam kamar (tampak lengkap)",
                  "Foto kamar mandi & fasilitas umum",
                ].map((tip, i) => (
                  <div key={tip} className="rounded-lg border bg-muted/30 p-2.5 flex items-center gap-2">
                    <span className="h-5 w-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-muted-foreground">{tip}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {form.photos.map((url, i) => (
                  <div key={url} className="group relative aspect-[4/3] rounded-xl overflow-hidden border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                    {i === 0 && (
                      <Badge className="absolute top-2 left-2 bg-emerald-600 text-white border-0 text-[10px] gap-1">
                        <Star className="h-3 w-3" /> Sampul
                      </Badge>
                    )}
                    <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 p-1.5 bg-gradient-to-t from-black/70 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      {i !== 0 ? (
                        <button
                          type="button"
                          onClick={() => makeCover(url)}
                          className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-900"
                        >
                          Jadikan Sampul
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => removePhoto(url)}
                        className="rounded-md bg-rose-600 p-1 text-white"
                        aria-label="Hapus foto"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}

                {Array.from({ length: uploadingCount }).map((_, i) => (
                  <div key={`up-${i}`} className="aspect-[4/3] rounded-xl border border-dashed flex items-center justify-center bg-muted/40">
                    <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                  </div>
                ))}

                {form.photos.length + uploadingCount < 10 && (
                  <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 transition-colors text-emerald-700 dark:text-emerald-400">
                    <ImagePlus className="h-7 w-7" />
                    <span className="text-xs font-semibold">Tambah Foto</span>
                    <span className="text-[10px] text-muted-foreground">{form.photos.length}/10</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handleUpload} />
                  </label>
                )}
              </div>
            </>
          )}

          {/* STEP 3 — FASILITAS */}
          {step === 2 && (
            <>
              <div className="space-y-3">
                <SectionTitle title="Fasilitas Kamar" desc="Fasilitas di dalam kamar yang disewakan." />
                <ChipSelector
                  options={LISTING_ROOM_FACILITY_OPTIONS}
                  selected={form.roomFacilities}
                  onChange={(v) => update("roomFacilities", v)}
                />
              </div>
              <div className="space-y-3 pt-4 border-t">
                <SectionTitle title="Fasilitas Kamar Mandi" />
                <ChipSelector
                  options={LISTING_BATHROOM_FACILITY_OPTIONS}
                  selected={form.bathroomFacilities}
                  onChange={(v) => update("bathroomFacilities", v)}
                />
              </div>
              <div className="space-y-3 pt-4 border-t">
                <SectionTitle title="Fasilitas Umum" desc="Fasilitas yang dapat digunakan bersama penghuni lain." />
                <ChipSelector
                  options={LISTING_SHARED_FACILITY_OPTIONS}
                  selected={form.sharedFacilities}
                  onChange={(v) => update("sharedFacilities", v)}
                />
              </div>
              <div className="space-y-3 pt-4 border-t">
                <SectionTitle title="Fasilitas Parkir" />
                <ChipSelector
                  options={LISTING_PARKING_FACILITY_OPTIONS}
                  selected={form.parkingFacilities}
                  onChange={(v) => update("parkingFacilities", v)}
                />
              </div>
            </>
          )}

          {/* STEP 4 — HARGA */}
          {step === 3 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>Harga per Bulan <span className="text-rose-500">*</span></Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-sm text-muted-foreground">Rp</span>
                    <Input
                      inputMode="numeric"
                      className="pl-9"
                      value={form.pricePerMonth ? form.pricePerMonth.toLocaleString("id-ID") : ""}
                      onChange={(e) => update("pricePerMonth", parseNum(e.target.value) || 0)}
                      placeholder="1.000.000"
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Harga per 3 Bulan (opsional)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-sm text-muted-foreground">Rp</span>
                    <Input
                      inputMode="numeric"
                      className="pl-9"
                      value={form.pricePer3Month ? form.pricePer3Month.toLocaleString("id-ID") : ""}
                      onChange={(e) => update("pricePer3Month", parseNum(e.target.value))}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Harga per 6 Bulan (opsional)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-sm text-muted-foreground">Rp</span>
                    <Input
                      inputMode="numeric"
                      className="pl-9"
                      value={form.pricePer6Month ? form.pricePer6Month.toLocaleString("id-ID") : ""}
                      onChange={(e) => update("pricePer6Month", parseNum(e.target.value))}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Harga per Tahun (opsional)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-sm text-muted-foreground">Rp</span>
                    <Input
                      inputMode="numeric"
                      className="pl-9"
                      value={form.pricePerYear ? form.pricePerYear.toLocaleString("id-ID") : ""}
                      onChange={(e) => update("pricePerYear", parseNum(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 pt-4 border-t">
                <div className="grid gap-2">
                  <Label>Minimal Durasi Sewa</Label>
                  <select
                    value={form.minRentMonths}
                    onChange={(e) => update("minRentMonths", parseInt(e.target.value))}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {[1, 3, 6, 12].map((m) => (
                      <option key={m} value={m}>
                        {m === 12 ? "1 Tahun" : `${m} Bulan`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label>Kamar Tersedia Mulai</Label>
                  <Input
                    type="date"
                    value={form.availableFrom ? form.availableFrom.substring(0, 10) : ""}
                    onChange={(e) => update("availableFrom", e.target.value || null)}
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                * Uang Jaminan Reservasi sebesar <strong>Rp 100.000</strong> sudah diterapkan otomatis oleh sistem di luar biaya sewa (DP 30% atau Full 100%).
              </p>

              <label className="flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer hover:bg-muted/40">
                <input
                  type="checkbox"
                  checked={form.electricityIncluded}
                  onChange={(e) => update("electricityIncluded", e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-emerald-600"
                />
                <div>
                  <p className="text-sm font-semibold">Harga sudah termasuk listrik</p>
                  <p className="text-xs text-muted-foreground">Centang jika penyewa tidak perlu membayar token/tagihan listrik terpisah.</p>
                </div>
              </label>
            </>
          )}

          {/* STEP 5 — ATURAN & REVIEW */}
          {step === 4 && (
            <>
              <div className="space-y-3">
                <SectionTitle title="Peraturan Kost" desc="Peraturan khusus yang wajib dipatuhi penghuni." />
                <ChipSelector
                  options={LISTING_RULE_OPTIONS}
                  selected={form.rules}
                  onChange={(v) => update("rules", v)}
                  placeholder="Tambah peraturan lain..."
                />
              </div>

              <div className="space-y-3 pt-4 border-t">
                <SectionTitle
                  title="Tempat Terdekat & Lingkungan Sekitar"
                  desc="Tambahkan patokan fasilitas umum di sekitar kost (Kampus, Minimarket, RS, Halte, Kuliner) beserta jaraknya."
                />

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={nearbyCategory}
                    onChange={(e) => setNearbyCategory(e.target.value)}
                    aria-label="Kategori tempat terdekat"
                    className="sm:col-span-4 h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
                  >
                    <option value="Kampus / Sekolah">Kampus / Sekolah</option>
                    <option value="Minimarket / Belanja">Minimarket / Belanja</option>
                    <option value="RS / Fasilitas Kesehatan">RS / Klinik / Apotek</option>
                    <option value="Halte / Stasiun LRT">Halte / Stasiun LRT</option>
                    <option value="Tempat Makan / Kuliner">Warung Makan / Kuliner</option>
                    <option value="Patokan Lainnya">Patokan Lainnya</option>
                  </select>
                  <Input
                    value={nearbyName}
                    onChange={(e) => setNearbyName(e.target.value)}
                    placeholder="Nama tempat (cth: Indomaret / Kampus Unsri)"
                    className="sm:col-span-5 h-9 text-xs"
                  />
                  <div className="sm:col-span-3 flex gap-1.5">
                    <Input
                      value={nearbyDistance}
                      onChange={(e) => setNearbyDistance(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          handleAddNearbyLandmark()
                        }
                      }}
                      placeholder="Jarak (300m / 5 mnt)"
                      className="h-9 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddNearbyLandmark}
                      className="h-9 px-3 shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {nearbyList.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {nearbyList.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1 text-xs font-medium text-foreground"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveNearbyLandmark(item)}
                          className="text-muted-foreground hover:text-rose-600"
                          aria-label={`Hapus ${item}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    Belum ada tempat terdekat yang ditambahkan.
                  </p>
                )}
              </div>

              {/* Ringkasan */}
              <div className="pt-4 border-t space-y-3">
                <SectionTitle title="Ringkasan Iklan" desc="Pratinjau singkat bagaimana iklan tampil di halaman depan." />
                <div className="rounded-2xl border overflow-hidden max-w-sm bg-card shadow-sm">
                  <div className="aspect-[4/3] bg-muted relative">
                    {form.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.photos[0]} alt="Sampul" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                        <ImageIcon className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px]">{kostTypeLabel(kost.type)}</Badge>
                      <span className="text-[11px] text-muted-foreground">{kost.city}</span>
                    </div>
                    <p className="font-bold text-sm line-clamp-2">{form.title || "Judul iklan"}</p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {[...form.roomFacilities, ...form.bathroomFacilities].slice(0, 4).join(" · ")}
                    </p>
                    <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatRupiah(form.pricePerMonth)}
                      <span className="text-[11px] font-normal text-muted-foreground"> /bulan</span>
                    </p>
                  </div>
                </div>

                <ul className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
                  {[
                    { ok: form.title.trim().length >= 10, label: "Judul iklan" },
                    { ok: form.description.trim().length >= 30, label: "Deskripsi lengkap" },
                    { ok: form.photos.length >= 3, label: `Foto (${form.photos.length}/min. 3)` },
                    { ok: form.roomFacilities.length > 0, label: "Fasilitas kamar" },
                    { ok: form.pricePerMonth > 0, label: "Harga per bulan" },
                    { ok: form.rules.length > 0, label: "Peraturan kost (disarankan)" },
                  ].map((c) => (
                    <li key={c.label} className="flex items-center gap-1.5">
                      {c.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      <span className={c.ok ? "text-foreground" : ""}>{c.label}</span>
                    </li>
                  ))}
                </ul>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-xs text-emerald-800 dark:text-emerald-300">
                  Setelah diajukan, iklan akan diverifikasi tim NgekostHub maksimal 1x24 jam. Iklan yang disetujui langsung tampil di halaman depan.
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Navigasi */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex gap-2">
          {step > 0 && (
            <Button type="button" variant="outline" onClick={back} disabled={isPending}>
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Sebelumnya
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={() => submit(true)} disabled={isPending || uploadingCount > 0}>
            <Save className="h-4 w-4 mr-1.5" /> Simpan Draft
          </Button>
        </div>
        {step < STEPS.length - 1 ? (
          <Button
            type="button"
            onClick={next}
            disabled={uploadingCount > 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            Lanjutkan <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => submit(false)}
            disabled={isPending || uploadingCount > 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {isPending ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}
            {mode === "edit" ? "Simpan & Ajukan Ulang" : "Ajukan Iklan"}
          </Button>
        )}
      </div>

      <SubscriptionPromoModal
        open={promoOpen}
        onOpenChange={setPromoOpen}
        featureKey="listing_quota"
        currentPlanName={planName}
      />
    </div>
  )
}
