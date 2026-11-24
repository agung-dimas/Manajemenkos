"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import {
  MapPin,
  Share2,
  Heart,
  ShieldCheck,
  Award,
  CheckCircle2,
  Maximize2,
  Zap,
  Bed,
  Wind,
  Bath,
  Wifi,
  Car,
  Clock,
  Calendar,
  MessageCircle,
  Phone,
  Building2,
  ChevronRight,
  X,
  Images,
  ExternalLink,
  UserCheck,
  AlertCircle,
  DoorOpen,
  Utensils,
  Tv,
  Lock,
  CreditCard,
  Loader2,
  UserPlus,
  LogIn,
  RotateCcw,
} from "lucide-react"
import { formatRupiah, kostTypeLabel } from "@/src/lib/listing"
import {
  MAX_RESERVATION_DAYS,
  RESERVATION_GUARANTEE_AMOUNT,
  calculateBookingBreakdown,
  getReservationDateBounds,
} from "@/src/lib/booking-policy"
import { recordListingInquiry } from "@/src/actions/promosi.action"
import {
  createPromotionBookingCheckout,
  confirmPromotionBookingPayment,
} from "@/src/actions/booking.action"
import {
  loadMidtransSnapScript,
  MidtransSimulationModal,
} from "@/src/components/payment/midtrans-snap-helper"

export interface CurrentTenantProfile {
  id: string
  name: string
  email: string | null
  phone: string
  nik: string
  gender: string
  address: string
  roomId: string | null
}

export interface MamikosListingDetailData {
  id: string
  title: string
  description: string
  roomType: string | null
  roomSize: string | null
  availableRooms: number
  pricePerMonth: number
  pricePer3Month: number | null
  pricePer6Month: number | null
  pricePerYear: number | null
  deposit: number | null
  minRentMonths: number
  availableFrom: string | null
  electricityIncluded: boolean
  photos: string[]
  roomFacilities: string[]
  bathroomFacilities: string[]
  sharedFacilities: string[]
  parkingFacilities: string[]
  rules: string[]
  nearbyPlaces: string[]
  district?: string | null
  addressNotes?: string | null
  mapQuery?: string | null
  latitude?: number | null
  longitude?: number | null
  viewCount: number
  inquiryCount: number
  updatedAt: string
  kost: {
    id: string
    name: string
    slug: string
    type: "PUTRI" | "PUTRA" | "CAMPUR"
    city: string
    address: string
    phone: string
    surveyHours: string | null
    ownerName: string
    planName: string
    hasCustomWebsite: boolean
  }
  roomNumber: string | null
}

export interface RelatedListingCard {
  id: string
  title: string
  city: string
  address: string
  type: "PUTRI" | "PUTRA" | "CAMPUR"
  pricePerMonth: number
  availableRooms: number
  coverPhoto: string | null
  facilities: string[]
  planName: string
}

function getFacilitySmallIcon(name: string) {
  const n = name.toLowerCase()
  if (n.includes("ac") || n.includes("kipas")) return Wind
  if (n.includes("kasur") || n.includes("bantal")) return Bed
  if (n.includes("mandi") || n.includes("kloset") || n.includes("shower") || n.includes("air") || n.includes("wastafel"))
    return Bath
  if (n.includes("wifi") || n.includes("internet")) return Wifi
  if (n.includes("parkir") || n.includes("motor") || n.includes("mobil") || n.includes("sepeda")) return Car
  if (n.includes("dapur") || n.includes("kulkas") || n.includes("dispenser")) return Utensils
  if (n.includes("tv")) return Tv
  if (n.includes("cctv") || n.includes("penjaga") || n.includes("aman")) return ShieldCheck
  if (n.includes("listrik")) return Zap
  return CheckCircle2
}

export function MamikosListingDetail({
  listing,
  relatedListings,
  currentTenant = null,
}: {
  listing: MamikosListingDetailData
  relatedListings: RelatedListingCard[]
  currentTenant?: CurrentTenantProfile | null
}) {
  const router = useRouter()
  const { minDateStr, maxDateStr } = getReservationDateBounds()
  const [selectedPeriod, setSelectedPeriod] = useState<"1" | "3" | "6" | "12">("1")
  const [moveInDate, setMoveInDate] = useState(() => {
    const tomorrowWib = new Date(
      new Date(`${minDateStr}T00:00:00+07:00`).getTime() + 86_400_000
    )
    const tomorrowStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(tomorrowWib)
    return tomorrowStr <= maxDateStr ? tomorrowStr : minDateStr
  })
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const [expandStory, setExpandStory] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)

  // Modal Pengajuan Sewa via Sistem (DP 30% vs Bayar Lunas 100%)
  const [rentModalOpen, setRentModalOpen] = useState(false)
  const [paymentOption, setPaymentOption] = useState<"DP" | "FULL">("DP")
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [simBooking, setSimBooking] = useState<{
    paymentId: string
    orderId: string
    payNowAmount: number
    option: "DP" | "FULL"
  } | null>(null)

  const photos =
    listing.photos.length > 0
      ? listing.photos
      : [
          "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=80",
          "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80",
          "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80",
        ]

  const getActivePrice = () => {
    if (selectedPeriod === "3")
      return listing.pricePer3Month || listing.pricePerMonth * 3
    if (selectedPeriod === "6")
      return listing.pricePer6Month || listing.pricePerMonth * 6
    if (selectedPeriod === "12")
      return listing.pricePerYear || listing.pricePerMonth * 12
    return listing.pricePerMonth
  }

  const getPeriodLabel = () => {
    if (selectedPeriod === "3") return "3 bulan"
    if (selectedPeriod === "6") return "6 bulan"
    if (selectedPeriod === "12") return "tahun"
    return "bulan"
  }

  const cleanWa = (listing.kost.phone || "")
    .replace(/[^0-9]/g, "")
    .replace(/^0/, "62")

  const handleShare = async () => {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({ title: listing.title, url }).catch(() => null)
    } else {
      await navigator.clipboard.writeText(url).catch(() => null)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const handleAskOwner = () => {
    recordListingInquiry(listing.id)
    const msg =
      `Halo Pengelola ${listing.kost.name},\n\n` +
      `Saya melihat iklan *${listing.title}* di NgekostHub.\n` +
      `• Tipe Kamar: ${listing.roomType || `Kamar ${listing.roomNumber || "Standar"}`}\n` +
      `• Harga: ${formatRupiah(listing.pricePerMonth)} / bulan\n` +
      `• Rencana Masuk: ${moveInDate}\n\n` +
      `Apakah kamar masih tersedia untuk tanggal tersebut? Terima kasih.`
    window.open(`https://wa.me/${cleanWa}?text=${encodeURIComponent(msg)}`, "_blank")
  }

  const totalRentWithDeposit = getActivePrice()
  const breakdown = calculateBookingBreakdown(totalRentWithDeposit, paymentOption)
  const dpBreakdown = calculateBookingBreakdown(totalRentWithDeposit, "DP")
  const fullBreakdown = calculateBookingBreakdown(totalRentWithDeposit, "FULL")
  const dpAmount = dpBreakdown.dpRentAmount
  const remainingAfterDp = dpBreakdown.remainingAfterDp
  const payNowAmount = breakdown.payNowAmount

  const handleSubmitRentRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!moveInDate || moveInDate < minDateStr || moveInDate > maxDateStr) {
      setBookingError(
        `Tanggal mulai kos harus berada antara hari ini hingga maksimal 1 bulan (${MAX_RESERVATION_DAYS} hari) ke depan.`
      )
      return
    }
    if (!agreedToTerms) {
      setBookingError("Mohon centang persetujuan Ketentuan Reservasi, Jaminan & Kebijakan Refund terlebih dahulu.")
      return
    }
    setBookingLoading(true)
    setBookingError(null)
    recordListingInquiry(listing.id)

    try {
      const durationMonths = parseInt(selectedPeriod, 10) as 1 | 3 | 6 | 12
      const res = await createPromotionBookingCheckout({
        listingId: listing.id,
        durationMonths,
        moveInDate,
        paymentOption,
        agreedToTerms,
      })

      if (!res.success) {
        if (res.requiresLogin) {
          router.push(`/login?redirect=${encodeURIComponent(`/iklan/${listing.id}`)}`)
          return
        }
        setBookingError(res.error || "Gagal memproses pengajuan sewa.")
        return
      }

      if (res.isSimulation && res.orderId && res.paymentId) {
        setRentModalOpen(false)
        setSimBooking({
          paymentId: res.paymentId,
          orderId: res.orderId,
          payNowAmount: res.payNowAmount || payNowAmount,
          option: paymentOption,
        })
        return
      }

      if (res.token && res.clientKey && res.paymentId) {
        const ready = await loadMidtransSnapScript(
          res.clientKey,
          Boolean(res.isProduction)
        )
        if (ready && window.snap) {
          setRentModalOpen(false)
          window.snap.pay(res.token, {
            onSuccess: async (result: any) => {
              await confirmPromotionBookingPayment(
                res.paymentId!,
                result?.order_id || res.orderId || "",
                paymentOption,
                res.payNowAmount || payNowAmount,
                result?.payment_type
              )
              router.push("/tenant/dashboard")
              router.refresh()
            },
            onPending: () => {
              router.push("/tenant/dashboard")
            },
            onError: () => {
              setBookingError("Pembayaran gagal diproses. Silakan coba kembali.")
            },
          })
          return
        }
      }

      if (res.redirectUrl) {
        window.location.href = res.redirectUrl
        return
      }
    } catch (err: any) {
      setBookingError(err.message || "Terjadi kesalahan saat memproses pengajuan sewa.")
    } finally {
      setBookingLoading(false)
    }
  }

  const rawMapTarget =
    listing.latitude && listing.longitude
      ? `${listing.latitude},${listing.longitude}`
      : listing.mapQuery?.trim() ||
        `${listing.kost.name}, ${listing.kost.address}, ${listing.kost.city}`
  const mapQuery = encodeURIComponent(rawMapTarget)
  const googleMapsOpenUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`

  return (
    <div className="pt-20 pb-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      {/* 1. Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground pt-2">
        <Link href="/" className="hover:text-emerald-600 transition-colors font-medium">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          href={`/?city=${encodeURIComponent(listing.kost.city)}#katalog-kost`}
          className="hover:text-emerald-600 transition-colors font-medium"
        >
          Kost {listing.kost.city}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground font-semibold line-clamp-1">{listing.title}</span>
      </nav>

      {listing.availableRooms <= 0 && (
        <div className="rounded-2xl border border-amber-300/80 bg-amber-50/80 dark:border-amber-800/80 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs sm:text-sm">
              <p className="font-bold text-foreground">
                Kamar Sedang Direservasi / Sudah Ditempati
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Iklan ini otomatis disembunyikan dari halaman utama karena kamar tidak tersedia saat ini. Apabila reservasi dibatalkan atau kamar kosong kembali, iklan akan otomatis tersedia kembali.
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="w-fit shrink-0 bg-background">
            <Link href="/#katalog-kost">Cari Kamar Kos Tersedia Lainnya</Link>
          </Button>
        </div>
      )}

      {/* 2. Galeri Foto Mosaic 3-Panel (Mamikos Style) */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 rounded-2xl overflow-hidden">
          {/* Foto Utama Besar (Kiri) */}
          <div
            onClick={() => {
              setActivePhotoIdx(0)
              setLightboxOpen(true)
            }}
            className="lg:col-span-8 h-[260px] sm:h-[420px] bg-muted relative group cursor-pointer overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photos[0]}
              alt={listing.title}
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute bottom-3 left-3 flex items-center gap-2">
              <Badge className="bg-black/65 hover:bg-black/65 text-white border-0 backdrop-blur-xs text-xs">
                {listing.kost.name}
              </Badge>
            </div>
          </div>

          {/* 2 Foto Samping (Kanan) */}
          <div className="hidden lg:grid lg:col-span-4 grid-rows-2 gap-2.5 h-[420px]">
            {[1, 2].map((idx) => {
              const src = photos[idx] || photos[0]
              return (
                <div
                  key={idx}
                  onClick={() => {
                    setActivePhotoIdx(idx < photos.length ? idx : 0)
                    setLightboxOpen(true)
                  }}
                  className="relative bg-muted overflow-hidden group cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`${listing.title} foto ${idx + 1}`}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {idx === 2 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActivePhotoIdx(0)
                        setLightboxOpen(true)
                      }}
                      className="absolute bottom-3 right-3 rounded-lg bg-white/95 hover:bg-white text-zinc-900 font-semibold text-xs px-3 py-2 shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Images className="h-3.5 w-3.5 text-emerald-600" />
                      Lihat semua foto ({photos.length})
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Bar Tombol Foto / Bagikan / Simpan di bawah Galeri */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setActivePhotoIdx(0)
                setLightboxOpen(true)
              }}
              className="h-8 text-xs gap-1.5"
            >
              <Images className="h-3.5 w-3.5 text-emerald-600" />
              Foto ({photos.length})
            </Button>
            <a href="#lokasi-kost">
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                Peta Lokasi
              </Button>
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSaved((s) => !s)}
              className="h-8 text-xs gap-1.5"
            >
              <Heart className={`h-3.5 w-3.5 ${saved ? "fill-rose-500 text-rose-500" : ""}`} />
              {saved ? "Tersimpan" : "Simpan"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="h-8 text-xs gap-1.5"
            >
              <Share2 className="h-3.5 w-3.5" />
              {copied ? "Link Disalin!" : "Bagikan"}
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Konten Utama 2 Kolom (Kiri: Detail Mamikos, Kanan: Sticky Booking Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* KOLOM KIRI (8 Kolom) */}
        <div className="lg:col-span-8 space-y-7">
          {/* Header Judul, Badge & Lokasi */}
          <div className="space-y-3 pb-6 border-b border-border">
            <div className="flex flex-wrap items-center gap-2">
              {listing.kost.planName === "Pro" ? (
                <Badge className="bg-amber-500 hover:bg-amber-500 text-white border-0 text-xs font-bold gap-1">
                  <Award className="h-3 w-3" /> Kost Andalan PRO
                </Badge>
              ) : listing.kost.planName === "Basic" ? (
                <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white border-0 text-xs gap-1">
                  <ShieldCheck className="h-3 w-3" /> Mitra Terverifikasi
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Kost Terdaftar NgekostHub
                </Badge>
              )}
              {listing.roomType && (
                <Badge variant="outline" className="text-xs">
                  {listing.roomType}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-snug">
              {listing.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
              <Badge
                variant="outline"
                className={
                  listing.kost.type === "PUTRI"
                    ? "border-pink-300 bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 font-semibold"
                    : listing.kost.type === "PUTRA"
                      ? "border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 font-semibold"
                      : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold"
                }
              >
                {kostTypeLabel(listing.kost.type)}
              </Badge>

              <span className="inline-flex items-center gap-1 text-muted-foreground font-medium">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                {listing.district ? `${listing.district}, ${listing.kost.city}` : listing.kost.city}
              </span>

              <span className="text-muted-foreground">•</span>

              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  listing.availableRooms > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600"
                }`}
              >
                <DoorOpen className="h-3.5 w-3.5" />
                {listing.availableRooms > 0
                  ? `Tersisa ${listing.availableRooms} kamar`
                  : "Kamar Penuh"}
              </span>
            </div>

            <p className="text-xs text-muted-foreground flex items-start gap-1.5 pt-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-muted-foreground" />
              <span>{listing.kost.address}</span>
            </p>
          </div>

          {/* Info Pengelola */}
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-border">
            <div className="space-y-1">
              <p className="text-base font-bold text-foreground">
                Kost dikelola oleh {listing.kost.ownerName}
              </p>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" />
                Aktif merespons chat & pengajuan sewa • {listing.viewCount}x dilihat
              </p>
            </div>
            <div className="h-12 w-12 rounded-full bg-emerald-600 text-white font-bold text-lg flex items-center justify-center shrink-0 shadow-xs">
              {listing.kost.ownerName.charAt(0).toUpperCase()}
            </div>
          </div>

          {/* Yang Kamu Dapatkan di NgekostHub (Persis Gaya Mamikos) */}
          <div className="space-y-4 pb-6 border-b border-border">
            <h2 className="text-lg font-bold text-foreground">
              Yang kamu dapatkan di NgekostHub
            </h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-foreground">Bebas Biaya Admin</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Kamu tidak akan dikenakan biaya admin tambahan saat mengajukan sewa atau menghubungi pemilik kost melalui NgekostHub.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-foreground">Terhubung ke Portal Penghuni Digital</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Setelah check-in, penghuni mendapatkan akses login Portal Penghuni untuk melihat tagihan, membayar online (QRIS/VA), dan mengunduh e-Kuitansi PDF resmi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-foreground">Data & Ketersediaan Kamar Real-Time</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Iklan ini terhubung langsung dengan sistem manajemen kamar pemilik kost sehingga status ketersediaan selalu akurat.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Spesifikasi Tipe Kamar */}
          <div className="space-y-3 pb-6 border-b border-border">
            <h2 className="text-lg font-bold text-foreground">Spesifikasi tipe kamar</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-3">
                <Maximize2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>Ukuran kamar {listing.roomSize || "3 x 4"} meter</span>
              </div>
              <div className="flex items-center gap-3">
                <Zap className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>
                  {listing.electricityIncluded
                    ? "Sudah termasuk listrik"
                    : "Tidak termasuk listrik (Token/Meteran mandiri)"}
                </span>
              </div>
            </div>
          </div>

          {/* Fasilitas Kamar */}
          {listing.roomFacilities.length > 0 && (
            <div className="space-y-3 pb-6 border-b border-border">
              <h2 className="text-lg font-bold text-foreground">Fasilitas kamar</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {listing.roomFacilities.map((fac) => {
                  const Icon = getFacilitySmallIcon(fac)
                  return (
                    <div key={fac} className="flex items-center gap-2.5 text-foreground">
                      <Icon className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{fac}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Fasilitas Kamar Mandi */}
          {listing.bathroomFacilities.length > 0 && (
            <div className="space-y-3 pb-6 border-b border-border">
              <h2 className="text-lg font-bold text-foreground">Fasilitas kamar mandi</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {listing.bathroomFacilities.map((fac) => {
                  const Icon = getFacilitySmallIcon(fac)
                  return (
                    <div key={fac} className="flex items-center gap-2.5 text-foreground">
                      <Icon className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{fac}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Peraturan Khusus Kost Ini */}
          {listing.rules.length > 0 && (
            <div className="space-y-3 pb-6 border-b border-border">
              <h2 className="text-lg font-bold text-foreground">Peraturan di kost ini</h2>
              <div className="space-y-2.5 text-sm">
                {listing.rules.map((rule) => (
                  <div key={rule} className="flex items-start gap-2.5">
                    <Clock className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cerita Pemilik Tentang Kost Ini */}
          <div className="space-y-3 pb-6 border-b border-border">
            <h2 className="text-lg font-bold text-foreground">
              Cerita pemilik tentang kost ini
            </h2>
            <div
              className={`text-sm text-muted-foreground whitespace-pre-line leading-relaxed ${
                !expandStory ? "line-clamp-5" : ""
              }`}
            >
              {listing.description}
            </div>
            {listing.description.length > 220 && (
              <button
                type="button"
                onClick={() => setExpandStory((v) => !v)}
                className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
              >
                {expandStory ? "Sembunyikan" : "Lihat selengkapnya"}
              </button>
            )}
          </div>

          {/* Fasilitas Umum */}
          {listing.sharedFacilities.length > 0 && (
            <div className="space-y-3 pb-6 border-b border-border">
              <h2 className="text-lg font-bold text-foreground">Fasilitas umum</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {listing.sharedFacilities.map((fac) => {
                  const Icon = getFacilitySmallIcon(fac)
                  return (
                    <div key={fac} className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{fac}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Fasilitas Parkir */}
          {listing.parkingFacilities.length > 0 && (
            <div className="space-y-3 pb-6 border-b border-border">
              <h2 className="text-lg font-bold text-foreground">Fasilitas parkir</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {listing.parkingFacilities.map((fac) => (
                  <div key={fac} className="flex items-center gap-2.5">
                    <Car className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{fac}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Lokasi dan Lingkungan Sekitar */}
          <div id="lokasi-kost" className="space-y-4 pb-6 border-b border-border scroll-mt-24">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-foreground">
                  Lokasi dan lingkungan sekitar
                </h2>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {listing.kost.address}
                    {listing.district ? `, Kec. ${listing.district}` : ""}, {listing.kost.city}
                  </span>
                </p>
              </div>
              <a
                href={googleMapsOpenUrl}
                target="_blank"
                rel="noreferrer"
                className="shrink-0"
              >
                <Button variant="outline" size="sm" className="h-8 text-xs rounded-xl gap-1.5">
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-600" />
                  Buka di Google Maps
                </Button>
              </a>
            </div>

            {listing.addressNotes && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/25 p-3 text-xs flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-foreground">Patokan Lokasi / Gang: </span>
                  <span className="text-muted-foreground">{listing.addressNotes}</span>
                </div>
              </div>
            )}

            <div className="rounded-2xl overflow-hidden border border-border h-64 bg-muted relative">
              <iframe
                title={`Peta lokasi ${listing.kost.name}`}
                src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            {listing.nearbyPlaces.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Tempat Terdekat dari Kost:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                  {listing.nearbyPlaces.map((place, idx) => {
                    const cleanPlace = place.replace(
                      /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?\s*/u,
                      ""
                    )
                    return (
                      <div key={idx} className="flex items-center gap-2.5 text-foreground">
                        <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{cleanPlace}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Ketentuan Pengajuan Sewa, Jaminan Reservasi & Kebijakan Refund */}
          <div className="space-y-4 pb-6 border-b border-border">
            <h2 className="text-lg font-bold text-foreground">
              Ketentuan reservasi sewa, uang jaminan & kebijakan refund
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">Batas Waktu Reservasi Terjauh</p>
                  <p className="text-muted-foreground">
                    Maksimal <strong>1 bulan ({MAX_RESERVATION_DAYS} hari)</strong> dari hari ini
                    {listing.availableFrom
                      ? ` • Tersedia mulai ${new Date(listing.availableFrom).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "long",
                          year: "numeric",
                        })}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CreditCard className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">Pilihan Pembayaran Sewa</p>
                  <p className="text-muted-foreground">
                    <strong>Bayar DP 30%</strong> ({formatRupiah(dpAmount)}) atau <strong>Lunas 100%</strong> ({formatRupiah(totalRentWithDeposit)}), di luar uang jaminan
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">Minimal durasi sewa</p>
                  <p className="text-muted-foreground">
                    Minimal sewa {listing.minRentMonths} bulan
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-foreground">Uang Jaminan Reservasi (Di Luar DP &amp; Full)</p>
                  <p className="text-muted-foreground">
                    <strong>{formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}</strong> — dikembalikan / diperhitungkan sebagai deposit saat check-in
                  </p>
                </div>
              </div>
            </div>

            {/* Kotak Kebijakan Pembatalan & Refund */}
            <div className="rounded-xl border border-amber-300/70 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800/70 p-4 space-y-2 text-xs">
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4 text-amber-600" />
                Kebijakan Pembatalan &amp; Refund (Potongan Hanya dari Uang Jaminan {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}):
              </p>
              <p className="text-muted-foreground">
                Biaya sewa kamar (baik <strong>DP 30%</strong> maupun <strong>Full 100%</strong>) dikembalikan <strong>100% utuh</strong> jika dibatalkan. Potongan pembatalan hanya diambil dari uang jaminan {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}:
              </p>
              <ul className="space-y-1 text-muted-foreground list-disc pl-4 leading-relaxed">
                <li>
                  <strong>Dibatalkan oleh Pemilik Kos</strong> (misal kamar tidak siap huni): Dana dikembalikan <strong>100% utuh</strong> (biaya sewa + jaminan {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}).
                </li>
                <li>
                  <strong>Dibatalkan oleh Penyewa ≥ H-7</strong> sebelum tanggal masuk: Potongan <strong>50% uang jaminan (Rp 50.000)</strong> → Biaya sewa kembali 100% + sisa jaminan Rp 50.000.
                </li>
                <li>
                  <strong>Dibatalkan oleh Penyewa H-3 s/d H-6</strong> sebelum tanggal masuk: Potongan <strong>75% uang jaminan (Rp 75.000)</strong> → Biaya sewa kembali 100% + sisa jaminan Rp 25.000.
                </li>
                <li>
                  <strong>Dibatalkan &lt; H-3 atau Tidak Hadir (No-Show)</strong> saat tanggal masuk: Potongan <strong>100% uang jaminan (Rp 100.000 hangus)</strong> → Biaya sewa (DP/Full) tetap dikembalikan 100%.
                </li>
              </ul>
            </div>
          </div>

          {/* Kartu Pemilik Kost & Link Website Kost (Jika Basic/Pro) */}
          <Card className="p-5 rounded-2xl bg-muted/30 border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-emerald-600 text-white font-bold text-lg flex items-center justify-center shrink-0">
                {listing.kost.ownerName.charAt(0).toUpperCase()}
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-base text-foreground">{listing.kost.name}</p>
                  <Badge variant="outline" className="text-[10px]">
                    Pemilik: {listing.kost.ownerName}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {listing.kost.hasCustomWebsite
                    ? "Mitra Terverifikasi NgekostHub • Memiliki Website Katalog Resmi"
                    : "Mitra Kost Terdaftar NgekostHub"}
                </p>
              </div>
            </div>

            {listing.kost.hasCustomWebsite && (
              <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5 shrink-0">
                <Link href={`/kost/${listing.kost.slug}`}>
                  <span>Lihat Semua Kamar di Web Kost</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
          </Card>
        </div>

        {/* KOLOM KANAN: STICKY BOOKING CARD (4 Kolom — Persis Gaya Mamikos) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <Card className="p-5 rounded-2xl border border-border shadow-lg space-y-4 bg-card">
            {/* Harga Utama */}
            <div className="space-y-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-foreground">
                  {formatRupiah(getActivePrice())}
                </span>
                <span className="text-xs text-muted-foreground font-medium">
                  / {getPeriodLabel()}
                </span>
              </div>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                + Uang Jaminan Reservasi {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)} (deposit check-in)
              </p>
            </div>

            {/* Form Tanggal Mulai & Durasi Sewa */}
            <div className="space-y-1.5 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Mulai Kos</Label>
                  <Input
                    type="date"
                    min={minDateStr}
                    max={maxDateStr}
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Durasi Sewa</Label>
                  <select
                    value={selectedPeriod}
                    onChange={(e) => setSelectedPeriod(e.target.value as any)}
                    aria-label="Pilih durasi sewa"
                    className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
                  >
                    <option value="1">Per Bulan</option>
                    <option value="3">Per 3 Bulan</option>
                    <option value="6">Per 6 Bulan</option>
                    <option value="12">Per Tahun</option>
                  </select>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Maks. reservasi 1 bulan ({MAX_RESERVATION_DAYS} hari) dari hari ini.
              </p>
            </div>

            {/* Status Akun Penyewa pada Sticky Booking Card */}
            {currentTenant ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 truncate">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Masuk sebagai {currentTenant.name}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Akun penyewa aktif • Siap ajukan sewa langsung
                  </p>
                </div>
                <Link
                  href="/tenant/dashboard"
                  className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
                >
                  Portal Saya
                </Link>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground rounded-xl border border-border/70 bg-muted/30 px-3 py-2">
                Pengajuan sewa menggunakan akun penyewa NgekostHub (bisa masuk atau daftar saat mengajukan).
              </p>
            )}

            {/* Tombol Tanya Pemilik & Ajukan Sewa */}
            <div className="space-y-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={handleAskOwner}
                className="w-full h-10 rounded-xl font-semibold text-xs border-emerald-600/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 gap-2"
              >
                <MessageCircle className="h-4 w-4" />
                Tanya Pemilik
              </Button>

              <Button
                type="button"
                disabled={listing.availableRooms <= 0}
                onClick={() => setRentModalOpen(true)}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm"
              >
                {listing.availableRooms > 0
                  ? "Ajukan Sewa"
                  : "Kamar Sudah Direservasi / Terisi"}
              </Button>
            </div>

            {/* Footer Info Kecil di Bawah Card */}
            <div className="pt-3 border-t border-border/60 space-y-2 text-[11px] text-muted-foreground">
              <div className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Pengajuan sewa langsung terhubung ke WhatsApp resmi pengelola{" "}
                  <strong className="text-foreground">{listing.kost.name}</strong>.
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* 4. Rekomendasi "Kamu mungkin menyukainya" */}
      {relatedListings.length > 0 && (
        <section className="pt-8 border-t border-border space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Kamu mungkin menyukainya</h2>
            <Link
              href="/#katalog-kost"
              className="text-xs font-semibold text-emerald-600 hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedListings.map((item) => (
              <Link
                key={item.id}
                href={`/iklan/${item.id}`}
                className="group rounded-2xl border border-border overflow-hidden bg-card hover:border-emerald-500/50 hover:shadow-md transition-all flex flex-col"
              >
                <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                  {item.coverPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.coverPhoto}
                      alt={item.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                      <Building2 className="h-8 w-8" />
                    </div>
                  )}
                  {item.availableRooms > 0 && (
                    <span className="absolute bottom-2 right-2 rounded-md bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5">
                      Sisa {item.availableRooms} kamar
                    </span>
                  )}
                </div>
                <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {kostTypeLabel(item.type)}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground truncate">
                        {item.city}
                      </span>
                    </div>
                    <p className="font-bold text-sm line-clamp-2 group-hover:text-emerald-600 transition-colors">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {item.facilities.slice(0, 3).join(" · ")}
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 pt-1">
                    {formatRupiah(item.pricePerMonth)}
                    <span className="text-[10px] font-normal text-muted-foreground"> /bulan</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Foto Fullscreen */}
      {lightboxOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/90 flex flex-col items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 right-4 rounded-full bg-white/15 hover:bg-white/25 text-white p-2"
              aria-label="Tutup galeri"
            >
              <X className="h-5 w-5" />
            </button>

            <div
              className="max-w-4xl w-full space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden bg-black flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photos[activePhotoIdx]}
                  alt={`Foto ${activePhotoIdx + 1}`}
                  className="max-h-[75vh] w-auto object-contain"
                />
              </div>

              <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
                {photos.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`h-14 w-20 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                      idx === activePhotoIdx
                        ? "border-emerald-500 scale-105"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal Ajukan Sewa via Sistem (Wajib Akun Penyewa + Pilihan DP 30% / Lunas 100% + Ketentuan Refund) */}
      {rentModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setRentModalOpen(false)}
          >
            <div
              className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-card border border-border shadow-2xl p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge className="bg-emerald-600 text-white border-0 text-[10px] mb-1.5">
                    BOOKING & PENGAJUAN SEWA KAMAR
                  </Badge>
                  <h3 className="text-lg font-extrabold text-foreground leading-snug">
                    {listing.title}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {formatRupiah(getActivePrice())} / {getPeriodLabel()} • Mulai Kos: {moveInDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRentModalOpen(false)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Jika Calon Penyewa Belum Login Akun Penyewa */}
              {!currentTenant ? (
                <div className="space-y-4 pt-1">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 space-y-2 text-xs leading-relaxed">
                    <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-emerald-600" />
                      Gunakan Akun Penyewa untuk Mengajukan Sewa
                    </p>
                    <p className="text-muted-foreground">
                      Agar pembayaran DP / Pelunasan Anda tercatat resmi, mendapatkan e-Kuitansi PDF, serta dilindungi jaminan refund di sistem NgekostHub, silakan <strong>Masuk</strong> atau <strong>Daftar Akun Penyewa</strong> terlebih dahulu.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Button
                      asChild
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 h-10 rounded-xl"
                    >
                      <Link href={`/daftar-penyewa?redirect=${encodeURIComponent(`/iklan/${listing.id}`)}`}>
                        <UserPlus className="h-4 w-4" />
                        Daftar Akun Penyewa
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="font-semibold gap-2 h-10 rounded-xl"
                    >
                      <Link href={`/login?redirect=${encodeURIComponent(`/iklan/${listing.id}`)}`}>
                        <LogIn className="h-4 w-4" />
                        Sudah Punya Akun? Masuk
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitRentRequest} className="space-y-4">
                  {bookingError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  {/* Data Akun Penyewa yang Sedang Login */}
                  <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground flex items-center gap-1.5">
                        <UserCheck className="h-4 w-4 text-emerald-600" />
                        Data Penyewa Terverifikasi
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        NIK: {currentTenant.nik}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      <strong>{currentTenant.name}</strong> • {currentTenant.phone}{" "}
                      {currentTenant.email ? `• ${currentTenant.email}` : ""}
                    </p>
                  </div>

                  {/* Pilihan Metode Pembayaran: DP 30% vs Bayar Lunas 100% (+ Jaminan Rp 100.000) */}
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Pilih Opsi Pembayaran Sewa (+ Jaminan Reservasi Rp 100rb):
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentOption("DP")}
                        className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1 ${
                          paymentOption === "DP"
                            ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-600"
                            : "border-border hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-foreground">
                            DP (30%) + Jaminan
                          </span>
                          <Badge className="bg-amber-500 text-white border-0 text-[9px]">
                            Kunci Kamar
                          </Badge>
                        </div>
                        <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(dpBreakdown.payNowAmount)}
                        </p>
                        <p className="text-[11px] text-muted-foreground leading-snug">
                          DP 30% ({formatRupiah(dpBreakdown.dpRentAmount)}) + Jaminan {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}. Sisa 70% ({formatRupiah(dpBreakdown.remainingAfterDp)}) saat masuk.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentOption("FULL")}
                        className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1 ${
                          paymentOption === "FULL"
                            ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-600"
                            : "border-border hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-foreground">
                            Lunas (100%) + Jaminan
                          </span>
                          <Badge className="bg-emerald-600 text-white border-0 text-[9px]">
                            Langsung Lunas
                          </Badge>
                        </div>
                        <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(fullBreakdown.payNowAmount)}
                        </p>
                        <p className="text-[11px] text-muted-foreground leading-snug">
                          Sewa 100% ({formatRupiah(fullBreakdown.rentAmount)}) + Jaminan {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)} sebagai deposit saat check-in.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Ringkasan Rincian Biaya */}
                  <div className="rounded-xl bg-muted/50 border p-3.5 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Biaya Sewa ({getPeriodLabel()})
                      </span>
                      <span className="font-semibold">{formatRupiah(getActivePrice())}</span>
                    </div>
                    {paymentOption === "DP" && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">DP Sewa Kamar (30%)</span>
                        <span className="font-semibold">{formatRupiah(dpBreakdown.dpRentAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="text-foreground font-medium block">
                          Uang Jaminan Reservasi (Di luar DP/Full)
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Dikembalikan / diperhitungkan sebagai deposit saat check-in
                        </span>
                      </div>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        + {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t font-bold text-sm">
                      <span>Total Dibayar Sekarang</span>
                      <span className="text-emerald-600">
                        {formatRupiah(payNowAmount)}
                      </span>
                    </div>
                    {paymentOption === "DP" && (
                      <div className="flex justify-between text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                        <span>Sisa Pelunasan Sewa di Dashboard Penyewa (70%)</span>
                        <span>{formatRupiah(remainingAfterDp)}</span>
                      </div>
                    )}
                  </div>

                  {/* Ketentuan Pembatalan & Refund */}
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 dark:bg-amber-950/25 p-3 text-[11px] space-y-1 text-muted-foreground">
                    <p className="font-bold text-foreground">
                      Ketentuan Refund (Potongan Hanya dari Jaminan Rp 100.000):
                    </p>
                    <p>• Biaya sewa (DP 30% / Full 100%) <strong>kembali 100% utuh</strong>; potongan hanya dari uang jaminan:</p>
                    <p>• Pembatalan ≥ H-7 sebelum masuk: potong <strong>50% jaminan (Rp 50.000)</strong> (sewa 100% + Rp 50rb kembali).</p>
                    <p>• Pembatalan H-3 s/d H-6: potong <strong>75% jaminan (Rp 75.000)</strong> (sewa 100% + Rp 25rb kembali).</p>
                    <p>• Pembatalan &lt; H-3 / No-Show: potong <strong>100% jaminan (Rp 100.000 hangus)</strong> (sewa 100% tetap kembali).</p>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-emerald-600"
                    />
                    <span className="text-muted-foreground leading-relaxed">
                      Saya telah membaca dan menyetujui{" "}
                      <Link
                        href="/kebijakan-privasi#ketentuan-refund"
                        target="_blank"
                        className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        Ketentuan Reservasi Maks. 1 Bulan, Uang Jaminan Rp 100.000 &amp; Kebijakan Refund Resmi
                      </Link>
                      .
                    </span>
                  </label>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={bookingLoading}
                      onClick={() => setRentModalOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      type="submit"
                      disabled={bookingLoading || !agreedToTerms}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
                    >
                      {bookingLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Memproses...
                        </>
                      ) : (
                        <>
                          <CreditCard className="h-4 w-4" />
                          Bayar {paymentOption === "DP" ? "DP + Jaminan" : "Lunas + Jaminan"} ({formatRupiah(payNowAmount)})
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}

      <MidtransSimulationModal
        open={Boolean(simBooking)}
        onClose={() => setSimBooking(null)}
        orderId={simBooking?.orderId || ""}
        amount={simBooking?.payNowAmount || 0}
        itemName={`${
          simBooking?.option === "DP"
            ? "Booking DP 30% + Jaminan Rp 100rb"
            : "Booking Lunas 100% + Jaminan Rp 100rb"
        } - ${listing.title}`}
        onConfirmSuccess={async (methodType) => {
          if (!simBooking) return
          const res = await confirmPromotionBookingPayment(
            simBooking.paymentId,
            simBooking.orderId,
            simBooking.option,
            simBooking.payNowAmount,
            methodType
          )
          if (res.success) {
            setSimBooking(null)
            router.push("/tenant/dashboard")
            router.refresh()
          } else {
            alert(res.error || "Gagal memverifikasi pembayaran.")
          }
        }}
      />
    </div>
  )
}
