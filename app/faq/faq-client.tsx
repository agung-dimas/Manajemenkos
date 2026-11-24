"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  Building2,
  ChevronDown,
  CreditCard,
  FileText,
  HelpCircle,
  Mail,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

type FaqCategory = "ALL" | "PENYEWA" | "PEMBAYARAN_REFUND" | "PEMILIK"

interface FaqItem {
  id: string
  category: Exclude<FaqCategory, "ALL">
  question: string
  answer: string
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "cara-booking",
    category: "PENYEWA",
    question: "Bagaimana cara mengajukan sewa kamar kos di Kota Palembang?",
    answer:
      "Pilih iklan kamar kos yang masih berstatus tersedia di halaman utama, tentukan tanggal mulai masuk (maksimal 30 hari ke depan) beserta durasi sewa (1, 3, 6, atau 12 bulan), lalu klik Ajukan Sewa. Anda akan diminta masuk atau mendaftar Akun Penyewa terlebih dahulu agar bukti pembayaran, e-Kuitansi PDF, dan hak pengembalian dana tercatat resmi di Portal Penghuni.",
  },
  {
    id: "opsi-dp-lunas",
    category: "PEMBAYARAN_REFUND",
    question:
      "Apa perbedaan opsi pembayaran DP 30% dan Bayar Lunas 100% saat reservasi?",
    answer:
      "Pada opsi DP 30%, Anda cukup membayar 30% dari tarif sewa ditambah Uang Jaminan Reservasi Rp 100.000 untuk mengunci kamar, sedangkan sisa 70% biaya sewa dilunasi melalui Portal Penghuni paling lambat saat tanggal mulai masuk. Pada opsi Bayar Lunas 100%, seluruh biaya sewa periode terpilih beserta Uang Jaminan Rp 100.000 langsung lunas dan sistem menerbitkan e-Kuitansi PDF resmi seketika.",
  },
  {
    id: "uang-jaminan",
    category: "PEMBAYARAN_REFUND",
    question: "Apa fungsi Uang Jaminan Reservasi sebesar Rp 100.000?",
    answer:
      "Uang Jaminan Reservasi Rp 100.000 ditempatkan di luar harga sewa kamar sebagai tanda keseriusan pemesanan agar kamar langsung dikunci untuk Anda dan tidak dapat dipesan calon penghuni lain. Saat Anda resmi masuk (check-in), uang jaminan ini diperhitungkan sebagai deposit kamar sesuai ketentuan kos.",
  },
  {
    id: "aturan-refund",
    category: "PEMBAYARAN_REFUND",
    question:
      "Bagaimana perhitungan pengembalian dana (refund) jika saya membatalkan reservasi?",
    answer:
      "Seluruh biaya sewa murni yang telah Anda bayarkan (baik DP 30% maupun Lunas 100%) dikembalikan 100% utuh ke rekening Anda. Potongan pembatalan hanya dikenakan dari Uang Jaminan Reservasi Rp 100.000 berdasarkan waktu pengajuan sebelum tanggal masuk: (1) Minimal H-7 sebelum tanggal masuk: potongan 50% jaminan (Rp 50.000), sehingga sewa 100% + Rp 50.000 kembali; (2) H-3 sampai H-6 sebelum tanggal masuk: potongan 75% jaminan (Rp 75.000), sehingga sewa 100% + Rp 25.000 kembali; (3) Kurang dari H-3 atau tidak hadir (No-Show): potongan 100% jaminan (Rp 100.000), sedangkan 100% biaya sewa murni tetap dikembalikan.",
  },
  {
    id: "batas-waktu-refund",
    category: "PEMBAYARAN_REFUND",
    question:
      "Sampai kapan saya bisa mengajukan pembatalan dan di mana melihat bukti transfer refund?",
    answer:
      "Pengajuan pembatalan dapat dilakukan melalui menu Portal Penghuni selama belum melewati H+1 sejak tanggal mulai kos yang dipilih. Setelah Super Admin memverifikasi dan mentransfer pengembalian dana ke rekening/e-wallet tujuan Anda, Anda akan menerima notifikasi dan dapat langsung membuka tautan Lihat Bukti Transfer Refund di Portal Penghuni.",
  },
  {
    id: "iklan-otomatis-hilang",
    category: "PENYEWA",
    question:
      "Mengapa iklan kamar yang baru saya pesan langsung tidak tampil lagi di halaman pencarian?",
    answer:
      "Sistem menyinkronkan ketersediaan kamar secara otomatis. Begitu pembayaran DP atau Lunas berhasil dikonfirmasi, status kamar berubah menjadi Terisi sehingga iklannya disembunyikan otomatis agar tidak terjadi pemesanan ganda. Apabila calon penghuni membatalkan reservasi, kamar kembali berstatus Kosong dan iklan otomatis tayang kembali.",
  },
  {
    id: "pencairan-mitra",
    category: "PEMILIK",
    question:
      "Kapan pembayaran online penghuni dapat dicairkan ke rekening pemilik kos?",
    answer:
      "Untuk pembayaran tagihan sewa bulanan rutin dari penghuni aktif, dana langsung masuk ke Saldo Siap Ditarik. Untuk transaksi reservasi penghuni baru dari halaman promosi, dana disimpan terlebih dahulu pada Saldo Menunggu Penyewa Masuk demi keamanan masa klaim pembatalan, lalu otomatis berpindah ke Saldo Siap Ditarik pada H+1 setelah tanggal mulai kos.",
  },
  {
    id: "komisi-dan-paket-mitra",
    category: "PEMILIK",
    question:
      "Berapa biaya pendaftaran dan komisi promosi bagi pemilik kos di Palembang?",
    answer:
      "Pendaftaran pemilik kos gratis melalui Paket Gratis yang mencakup pengelolaan hingga 5 pintu kamar dan 1 iklan promosi aktif. Komisi platform hanya sebesar 5% dari nilai sewa murni khusus untuk transaksi reservasi pertama yang berasal dari halaman promosi (tagihan perpanjangan bulanan berikutnya bebas komisi promosi). Pemilik kos juga dapat meningkatkan layanan ke Paket Basic atau Paket Pro untuk kuota kamar lebih besar, pengingat email otomatis, laporan PDF/Excel, dan multi-lokasi.",
  },
  {
    id: "cakupan-wilayah",
    category: "PENYEWA",
    question: "Apakah seluruh properti kos di platform ini berada di Kota Palembang?",
    answer:
      "Ya. Layanan difokuskan khusus untuk 18 kecamatan resmi di wilayah Kota Palembang (seperti Ilir Barat I, Kemuning, Plaju, Seberang Ulu, Ilir Timur, Sukarami, dan Jakabaring) agar verifikasi lokasi, patokan kampus/perkantoran, dan informasi fasilitas lebih akurat.",
  },
]

const CATEGORIES: {
  key: FaqCategory
  label: string
  icon: typeof HelpCircle
}[] = [
    { key: "ALL", label: "Semua Topik", icon: HelpCircle },
    { key: "PENYEWA", label: "Pencari & Penyewa", icon: UserCheck },
    {
      key: "PEMBAYARAN_REFUND",
      label: "Pembayaran & Refund",
      icon: RotateCcw,
    },
    { key: "PEMILIK", label: "Pemilik & Pengelola Kos", icon: Building2 },
  ]

export function FaqClient({
  platformName,
  supportEmail,
}: {
  platformName: string
  supportEmail: string
}) {
  const [activeCategory, setActiveCategory] = useState<FaqCategory>("ALL")
  const [search, setSearch] = useState("")
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id)

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return FAQ_ITEMS.filter((item) => {
      if (activeCategory !== "ALL" && item.category !== activeCategory) {
        return false
      }
      if (!q) return true
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      )
    })
  }, [activeCategory, search])

  const getCategoryBadgeLabel = (cat: Exclude<FaqCategory, "ALL">) => {
    switch (cat) {
      case "PENYEWA":
        return "Penyewa Kos"
      case "PEMBAYARAN_REFUND":
        return "Pembayaran & Refund"
      case "PEMILIK":
        return "Pemilik Kos"
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
      {/* Header */}
      <div className="space-y-4">
        <Badge
          variant="outline"
          className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs"
        >
          Pusat Informasi Resmi
        </Badge>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Pertanyaan yang Sering Diajukan (FAQ)
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
          Pelajari alur pengajuan sewa kamar, ketentuan DP 30% dan uang jaminan Rp 100.000, transparansi pengembalian dana (refund), serta sistem pengelolaan mitra kos di {platformName}.
        </p>

        {/* Search Input */}
        <div className="relative max-w-xl pt-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari topik pertanyaan (misal: refund, jaminan, DP 30%, pencairan)..."
            className="pl-10 h-11 rounded-xl"
          />
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setActiveCategory("PEMBAYARAN_REFUND")
            setOpenId("opsi-dp-lunas")
          }}
          className="text-left rounded-2xl border border-border bg-card hover:border-emerald-500/50 p-4 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="h-8 w-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CreditCard className="h-4 w-4" />
            </div>
            <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              Rp 0 Biaya Admin
            </Badge>
          </div>
          <p className="text-xs sm:text-sm font-bold text-foreground">
            DP 30% atau Lunas 100%
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Kunci kamar dengan DP 30% dan lunasi sisa 70% saat masuk, atau bayar penuh langsung terbit e-Kuitansi PDF.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveCategory("PEMBAYARAN_REFUND")
            setOpenId("uang-jaminan")
          }}
          className="text-left rounded-2xl border border-border bg-card hover:border-emerald-500/50 p-4 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="h-8 w-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              Deposit Kunci Kamar
            </Badge>
          </div>
          <p className="text-xs sm:text-sm font-bold text-foreground">
            Uang Jaminan Rp 100.000
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Di luar harga sewa agar kamar langsung dikunci berstatus Terisi dan diperhitungkan sebagai deposit saat check-in.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveCategory("PEMBAYARAN_REFUND")
            setOpenId("aturan-refund")
          }}
          className="text-left rounded-2xl border border-border bg-card hover:border-emerald-500/50 p-4 space-y-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="h-8 w-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <RotateCcw className="h-4 w-4" />
            </div>
            <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              Sewa Kembali 100%
            </Badge>
          </div>
          <p className="text-xs sm:text-sm font-bold text-foreground">
            Refund Transparan + Bukti Transfer
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Biaya sewa murni kembali 100% utuh; potongan hanya pada jaminan (H-7: 50%, H-3..H-6: 75%, &lt;H-3: 100%).
          </p>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon
          const active = activeCategory === cat.key
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                active
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                  : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-emerald-500/40"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{cat.label}</span>
            </button>
          )
        })}
      </div>

      {/* Accordion List */}
      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-10 text-center space-y-2">
            <HelpCircle className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm font-semibold text-foreground">
              Tidak ada pertanyaan yang cocok dengan kata kunci tersebut
            </p>
            <p className="text-xs text-muted-foreground">
              Silakan coba kata kunci lain atau pilih kategori Semua Topik.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const isOpen = openId === item.id
            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-2xl border bg-card transition-colors overflow-hidden",
                  isOpen
                    ? "border-emerald-500/50 shadow-xs"
                    : "border-border hover:border-emerald-500/30"
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenId((prev) => (prev === item.id ? null : item.id))
                  }
                  className="w-full px-5 py-4 text-left flex items-start justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="inline-block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {getCategoryBadgeLabel(item.category)}
                    </span>
                    <h2 className="text-sm sm:text-base font-bold text-foreground leading-snug">
                      {item.question}
                    </h2>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted-foreground shrink-0 mt-1 transition-transform duration-200",
                      isOpen && "rotate-180 text-emerald-600"
                    )}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 border-t border-border/50 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {item.answer}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Bottom Legal & Support Callout */}
      <div className="grid gap-4 sm:grid-cols-2 pt-2">
        <div className="rounded-2xl border bg-card p-5 flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-foreground">
              Kebijakan Privasi &amp; Ketentuan Layanan
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Baca rincian pelindungan data pribadi (NIK KTP &amp; transaksi) serta aturan hukum pengajuan sewa dan pencairan dana.
            </p>
            <Link
              href="/kebijakan-privasi"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline pt-0.5"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Buka Halaman Kebijakan Resmi</span>
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CreditCard className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-foreground">
              Butuh Bantuan Terkait Transaksi?
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tim administrasi platform siap membantu kendala pembayaran reservasi, pengembalian dana, maupun verifikasi akun mitra.
            </p>
            <div className="pt-0.5">
              <Button asChild variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                <a href={`mailto:${supportEmail}`}>
                  <Mail className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{supportEmail}</span>
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
