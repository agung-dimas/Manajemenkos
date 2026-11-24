"use client"

import { useState, useEffect } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { getActivePaidPlansPreviewAction } from "@/src/actions/subscription.action"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Lock,
  Layers,
  CheckCircle2,
  ArrowRight,
  Building2,
  BellRing,
  FileSpreadsheet,
  Globe,
  BedDouble,
  X,
} from "lucide-react"

export interface LockedFeatureInfo {
  title: string
  description: string
  requiredPlan: "Basic" | "Pro"
  highlights?: string[]
}

export const LOCKED_FEATURE_PRESETS: Record<string, LockedFeatureInfo> = {
  public_listing: {
    title: "Website Pribadi Kost (/kost/nama-kost)",
    description:
      "Miliki halaman website eksklusif khusus kost Anda sendiri (tanpa iklan kost lain) yang bisa dipasang di Bio Instagram, Google Maps, dan WhatsApp.",
    requiredPlan: "Basic",
    highlights: [
      "Halaman katalog eksklusif /kost/[slug] dengan nama kost Anda di Navbar",
      "Tampilkan seluruh kamar kost (kosong & terisi) secara real-time",
      "Halaman Akses Lingkungan Sekitar, Jam Survey & Tata Tertib Kost dinamis",
      "Prioritas tampil di direktori pencarian NgekostHub dengan badge Terverifikasi",
    ],
  },
  email_reminder: {
    title: "Robot Pengingat Tagihan Otomatis (Auto-Reminder)",
    description:
      "Tidak perlu lagi sungkan atau lupa menagih penghuni satu per satu. Sistem otomatis mengirimkan email pengingat tagihan & link bayar sebelum jatuh tempo.",
    requiredPlan: "Basic",
    highlights: [
      "Kirim pengingat tagihan otomatis pada H-3 sebelum jatuh tempo",
      "Dilengkapi lampiran Invoice PDF & tombol bayar online QRIS/Virtual Account",
      "Pengiriman pengingat harian otomatis untuk tagihan belum lunas hingga jatuh tempo",
      "Tingkatkan kedisiplinan penghuni membayar tepat waktu hingga 90%",
    ],
  },
  advanced_reports: {
    title: "Laporan Keuangan Lanjutan & Export PDF / Excel",
    description:
      "Unduh pembukuan laba-rugi bulanan maupun tahunan kost Anda dalam format PDF resmi dan Microsoft Excel (.xlsx) hanya dengan 1 klik.",
    requiredPlan: "Basic",
    highlights: [
      "Export laporan pemasukan sewa & pengeluaran operasional ke Excel (.xlsx)",
      "Cetak laporan keuangan PDF siap arsip beridentitas nama kost Anda",
      "Rekapitulasi laba bersih otomatis tanpa perlu hitung manual",
    ],
  },
  multi_location: {
    title: "Manajemen Multi-Cabang Lokasi Kost",
    description:
      "Punya lebih dari 1 lokasi kost? Kelola hingga 3 cabang lokasi kost berbeda cukup dari 1 akun login tanpa perlu keluar-masuk akun.",
    requiredPlan: "Pro",
    highlights: [
      "Tambahkan hingga 3 cabang lokasi kost berbeda dalam 1 akun",
      "Pindah antar cabang kost seketika lewat tombol Lokasi Aktif di sidebar",
      "Data kamar, penghuni, laporan, dan saldo setiap cabang terisolasi rapi",
      "Termasuk kuota hingga 100 kamar & lencana Mitra PRO Pilihan di halaman depan",
    ],
  },
  room_quota: {
    title: "Batas Kuota Pintu Kamar Paket Gratis Penuh",
    description:
      "Paket Gratis mendukung pengelolaan hingga 5 pintu kamar. Tingkatkan paket Anda untuk mengelola hingga 25 kamar (Basic) atau 100 kamar (Pro).",
    requiredPlan: "Basic",
    highlights: [
      "Paket Basic: Kelola hingga 25 pintu kamar + Website Pribadi Kost",
      "Paket Pro: Kelola hingga 100 pintu kamar + 3 Cabang Lokasi Kost",
      "Seluruh kamar kosong otomatis tayang di direktori pencarian NgekostHub",
    ],
  },
  listing_quota: {
    title: "Kuota Iklan Promosi Paket Gratis Penuh",
    description:
      "Paket Gratis hanya dapat menayangkan 1 iklan kamar di halaman depan NgekostHub. Upgrade paket agar lebih banyak tipe kamar Anda tampil & dilihat calon penyewa.",
    requiredPlan: "Basic",
    highlights: [
      "Paket Basic: Tayangkan hingga 10 iklan kamar sekaligus",
      "Paket Pro: Iklan tanpa batas + posisi prioritas paling atas",
      "Lencana Mitra Terverifikasi / Mitra PRO Pilihan pada kartu iklan",
      "Bonus Website Pribadi Kost /kost/nama-kost",
    ],
  },
}

interface SubscriptionPromoModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  featureKey?: keyof typeof LOCKED_FEATURE_PRESETS
  customInfo?: LockedFeatureInfo
  currentPlanName?: string
}

interface PaidPlanPreview {
  id: string
  name: string
  priceMonthly: number
  maxRooms: number
  maxLocations: number
  description: string | null
}

const FALLBACK_PAID_PLANS: PaidPlanPreview[] = [
  {
    id: "fallback-basic",
    name: "Basic",
    priceMonthly: 59000,
    maxRooms: 25,
    maxLocations: 1,
    description: "Hingga 25 kamar, Web Kost & Auto-Reminder",
  },
  {
    id: "fallback-pro",
    name: "Pro",
    priceMonthly: 149000,
    maxRooms: 100,
    maxLocations: 3,
    description: "100 kamar, 3 cabang kost & prioritas atas",
  },
]

export function SubscriptionPromoModal({
  open,
  onOpenChange,
  featureKey = "public_listing",
  customInfo,
  currentPlanName = "Gratis",
}: SubscriptionPromoModalProps) {
  const [mounted, setMounted] = useState(false)
  const [paidPlans, setPaidPlans] = useState<PaidPlanPreview[]>(FALLBACK_PAID_PLANS)
  const [hasLoadedPlans, setHasLoadedPlans] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open || hasLoadedPlans) return
    let active = true
    getActivePaidPlansPreviewAction()
      .then((res) => {
        if (active && res && res.length > 0) {
          setPaidPlans(res)
          setHasLoadedPlans(true)
        }
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [open, hasLoadedPlans])

  const info =
    customInfo ||
    LOCKED_FEATURE_PRESETS[featureKey] ||
    LOCKED_FEATURE_PRESETS.public_listing

  const getIcon = () => {
    switch (featureKey) {
      case "public_listing":
        return <Globe className="h-6 w-6 text-emerald-600" />
      case "email_reminder":
        return <BellRing className="h-6 w-6 text-emerald-600" />
      case "advanced_reports":
        return <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
      case "multi_location":
        return <Building2 className="h-6 w-6 text-emerald-600" />
      default:
        return <BedDouble className="h-6 w-6 text-emerald-600" />
    }
  }

  if (!open || !mounted) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-0 border border-emerald-500/30 bg-card shadow-2xl animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Gradient Banner */}
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-950 p-6 text-white relative overflow-hidden">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 rounded-full p-1.5 text-emerald-100/80 hover:bg-white/15 hover:text-white transition-colors"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pr-8 mb-3.5">
            <Badge className="bg-amber-400 text-amber-950 hover:bg-amber-400 font-bold text-[10px] gap-1 px-2.5 py-0.5">
              <Lock className="h-3 w-3" /> FITUR LANGGANAN {info.requiredPlan.toUpperCase()}
            </Badge>
            <span className="text-xs text-emerald-100">
              Paket saat ini: <strong className="text-white">{currentPlanName}</strong>
            </span>
          </div>

          <div className="text-left space-y-2">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-white flex items-center justify-center shrink-0 border border-white/20 shadow-sm">
                {getIcon()}
              </div>
              <h2 className="text-xl font-extrabold text-white leading-snug">
                {info.title}
              </h2>
            </div>
            <p className="text-emerald-100/95 text-xs sm:text-sm leading-relaxed pt-1">
              {info.description}
            </p>
          </div>
        </div>

        {/* Highlights Body */}
        <div className="p-6 space-y-5 bg-card">
          {info.highlights && info.highlights.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Keuntungan yang Akan Anda Dapatkan:
              </p>
              <div className="space-y-2">
                {info.highlights.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-foreground font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mini Pricing Preview (Dinamis sesuai paket aktif di database) */}
          <div
            className={`grid gap-3 rounded-xl border bg-muted/40 p-3.5 text-xs ${
              paidPlans.length === 1 ? "grid-cols-1" : "grid-cols-2"
            }`}
          >
            {paidPlans.map((plan, idx) => (
              <div
                key={plan.id}
                className={`space-y-0.5 ${
                  idx > 0 ? "border-l border-border/60 pl-3" : ""
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-foreground">
                  <span>Paket {plan.name}</span>
                  {idx === 0 && info.requiredPlan === "Basic" ? (
                    <Badge variant="secondary" className="text-[9px] px-1.5 py-0">
                      Mulai di sini
                    </Badge>
                  ) : idx === paidPlans.length - 1 && paidPlans.length > 1 ? (
                    <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0">
                      Lengkap
                    </Badge>
                  ) : null}
                </div>
                <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: "IDR",
                    maximumFractionDigits: 0,
                  }).format(plan.priceMonthly)}
                  <span className="text-[10px] font-normal text-muted-foreground">/bln</span>
                </p>
                <p className="text-[11px] text-muted-foreground line-clamp-2">
                  Hingga {plan.maxRooms} kamar, {plan.maxLocations} lokasi kost
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Nanti Saja
            </Button>
            <Button
              asChild
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5"
            >
              <Link href="/dashboard/langganan" onClick={() => onOpenChange(false)}>
                <Layers className="h-4 w-4" />
                <span>Lihat Paket & Upgrade Sekarang</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

interface LockedFeatureButtonProps {
  featureKey: keyof typeof LOCKED_FEATURE_PRESETS
  currentPlanName?: string
  label: string
  variant?: "default" | "outline" | "secondary" | "ghost"
  size?: "default" | "sm" | "lg"
  className?: string
}

export function LockedFeatureButton({
  featureKey,
  currentPlanName = "Gratis",
  label,
  variant = "outline",
  size = "sm",
  className,
}: LockedFeatureButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => setOpen(true)}
        className={className}
      >
        <Lock className="h-4 w-4 mr-1.5" />
        <span>{label}</span>
      </Button>

      <SubscriptionPromoModal
        open={open}
        onOpenChange={setOpen}
        featureKey={featureKey}
        currentPlanName={currentPlanName}
      />
    </>
  )
}
