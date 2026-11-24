// app/kebijakan-privasi/page.tsx
import type { Metadata } from "next"
import Link from "next/link"
import prisma from "@/lib/prisma"
import { getPublicNavbarSession } from "@/src/lib/public-session"
import { LandingNavbar } from "@/components/landing/LandingNavbar"
import { LandingFooter } from "@/components/landing/LandingFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Building2,
  CreditCard,
  FileCheck2,
  HelpCircle,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Kebijakan Privasi & Ketentuan Layanan - NgekostHub Palembang",
  description:
    "Kebijakan pelindungan data pribadi, syarat pengajuan sewa kamar kos, ketentuan uang jaminan Rp 100.000, kebijakan refund, dan aturan pencairan dana mitra di Kota Palembang.",
}

const SECTIONS = [
  { id: "ruang-lingkup", label: "1. Ruang Lingkup Layanan" },
  { id: "data-pribadi", label: "2. Data Pribadi yang Dikumpulkan" },
  { id: "keamanan-data", label: "3. Pelindungan & Keamanan Data" },
  { id: "ketentuan-reservasi", label: "4. Reservasi, DP & Uang Jaminan" },
  { id: "ketentuan-refund", label: "5. Kebijakan Pembatalan & Refund" },
  { id: "pencairan-mitra", label: "6. Dompet Online & Pencairan Mitra" },
  { id: "hak-pengguna", label: "7. Hak Pengguna & Kontak Resmi" },
]

export default async function KebijakanPrivasiPage() {
  const [session, setting] = await Promise.all([
    getPublicNavbarSession(),
    prisma.platformSetting
      .findUnique({
        where: { id: "platform" },
        select: { platformName: true, supportEmail: true, updatedAt: true },
      })
      .catch(() => null),
  ])

  const platformName = setting?.platformName?.trim() || "NgekostHub Palembang"
  const supportEmail =
    setting?.supportEmail?.trim() || "support@ngekosthub.id"
  const lastUpdated = (setting?.updatedAt || new Date()).toLocaleDateString(
    "id-ID",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  )

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar session={session} />

      <main className="flex-1 pt-24 pb-16 sm:pt-28 sm:pb-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Header */}
          <div className="space-y-3 border-b border-border pb-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs gap-1"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Dokumen Resmi Platform</span>
              </Badge>
              <span className="text-xs text-muted-foreground">
                Pembaruan terakhir: {lastUpdated}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              Kebijakan Privasi &amp; Ketentuan Layanan
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-3xl leading-relaxed">
              Dokumen ini mengatur tata cara pengumpulan dan pelindungan data pribadi sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP), serta ketentuan transaksi reservasi kamar, pengembalian dana, dan pencairan dana mitra pada {platformName}.
            </p>
          </div>

          {/* 2-Column Layout: Sticky TOC + Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Sidebar Daftar Isi */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl border bg-card p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Daftar Isi Kebijakan
              </p>
              <nav className="grid gap-1.5 text-xs sm:text-sm">
                {SECTIONS.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="rounded-lg px-2.5 py-1.5 font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  >
                    {sec.label}
                  </a>
                ))}
              </nav>
              <div className="pt-3 border-t border-border/60">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full text-xs gap-1.5"
                >
                  <Link href="/faq">
                    <HelpCircle className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Buka Tanya Jawab (FAQ)</span>
                  </Link>
                </Button>
              </div>
            </aside>

            {/* Isi Dokumen */}
            <div className="lg:col-span-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
              {/* Section 1 */}
              <section
                id="ruang-lingkup"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <Building2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    1. Ruang Lingkup Layanan Kota Palembang
                  </h2>
                </div>
                <p>
                  {platformName} merupakan platform direktori pencarian kamar kos sekaligus perangkat lunak pengelolaan kos terpadu (SaaS) yang difokuskan khusus untuk wilayah operasional 18 kecamatan di Kota Palembang, Sumatera Selatan.
                </p>
                <p>
                  Platform menghubungkan tiga pihak utama: (a) Pencari dan Penghuni Kos yang mencari kamar, melakukan reservasi, serta membayar tagihan sewa; (b) Pemilik atau Pengelola Kos yang mengelola kamar, penghuni, promosi iklan, dan laporan keuangan; serta (c) Administrator Platform yang memoderasi kelayakan iklan, memverifikasi pengembalian dana reservasi, dan menyalurkan pencairan saldo pembayaran online mitra.
                </p>
              </section>

              {/* Section 2 */}
              <section
                id="data-pribadi"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <FileCheck2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    2. Data Pribadi yang Dikumpulkan
                  </h2>
                </div>
                <p>
                  Kami hanya mengumpulkan data yang relevan dan dibutuhkan secara sah untuk administrasi hunian kos serta keamanan transaksi keuangan:
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong className="text-foreground">Data Akun Penyewa / Penghuni Kos:</strong>{" "}
                    Nama lengkap sesuai KTP, Nomor Induk Kependudukan (NIK 16 digit) untuk tertib administrasi penghuni kos, jenis kelamin, alamat asal, nomor WhatsApp aktif, alamat email, bukti pembayaran manual (bila menggunakan transfer manual), serta nomor rekening/e-wallet tujuan apabila mengajukan pengembalian dana.
                  </li>
                  <li>
                    <strong className="text-foreground">Data Akun Pemilik / Pengelola Kos:</strong>{" "}
                    Nama pemilik/pengelola, alamat email login, nomor WhatsApp operasional, alamat lengkap properti kos di Kota Palembang, foto fasilitas kamar, serta informasi rekening bank resmi tujuan pencairan dana sewa online.
                  </li>
                </ul>
              </section>

              {/* Section 3 */}
              <section
                id="keamanan-data"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <Lock className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    3. Pelindungan &amp; Keamanan Data (Kepatuhan UU PDP)
                  </h2>
                </div>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Kata sandi seluruh akun disimpan dalam bentuk terenkripsi satu arah (hashing kriptografis) dan tidak pernah dapat dilihat dalam bentuk teks asli.
                  </li>
                  <li>
                    Pemrosesan pembayaran online (QRIS, Virtual Account, dan E-Wallet) dijalankan melalui mitra gerbang pembayaran resmi <strong>Midtrans</strong> menggunakan tanda tangan kriptografi SHA-512. {platformName} tidak menyimpan kredensial perbankan, PIN, maupun kode OTP pengguna.
                  </li>
                  <li>
                    Data identitas penghuni (termasuk NIK KTP) hanya dapat diakses oleh pengelola kos tempat penghuni tersebut menyewa dan administrator resmi platform untuk keperluan verifikasi hunian, penerbitan Invoice/e-Kuitansi PDF, serta penyelesaian sengketa reservasi. Kami tidak memperjualbelikan data pribadi kepada pihak ketiga mana pun.
                  </li>
                </ul>
              </section>

              {/* Section 4 */}
              <section
                id="ketentuan-reservasi"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <CreditCard className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    4. Ketentuan Reservasi, DP 30% &amp; Uang Jaminan Rp 100.000
                  </h2>
                </div>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Calon penghuni dapat memilih tanggal mulai masuk kos paling jauh <strong>30 hari (1 bulan)</strong> sejak tanggal pengajuan reservasi.
                  </li>
                  <li>
                    Tersedia dua skema pembayaran awal: <strong>Uang Muka (DP 30%)</strong> atau <strong>Bayar Lunas (100%)</strong> dari tarif sewa periode yang dipilih, masing-masing ditambah <strong>Uang Jaminan Reservasi sebesar Rp 100.000</strong> di luar biaya sewa.
                  </li>
                  <li>
                    Begitu pembayaran terkonfirmasi, kamar langsung dikunci berstatus Terisi untuk penyewa tersebut dan iklan kamar disembunyikan otomatis dari halaman promosi publik.
                  </li>
                  <li>
                    Bagi penyewa yang memilih opsi DP 30%, sisa pelunasan sewa sebesar 70% wajib diselesaikan melalui Portal Penghuni paling lambat pada tanggal mulai masuk kos. Saat penghuni resmi check-in, Uang Jaminan Rp 100.000 diperhitungkan sebagai deposit kamar.
                  </li>
                </ul>
              </section>

              {/* Section 5 */}
              <section
                id="ketentuan-refund"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-4"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <RotateCcw className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    5. Kebijakan Pembatalan &amp; Pengembalian Dana (Refund)
                  </h2>
                </div>
                <p>
                  Demi melindungi calon penyewa sekaligus memberikan kepastian kompensasi kamar kosong bagi pemilik kos, setiap pembatalan reservasi mengikuti ketentuan baku berikut:
                </p>

                <div className="rounded-xl border overflow-hidden text-xs">
                  <div className="grid grid-cols-3 bg-muted/60 font-bold text-foreground px-4 py-2.5 border-b">
                    <span>Waktu Pembatalan</span>
                    <span>Potongan Jaminan</span>
                    <span>Dana Kembali ke Penyewa</span>
                  </div>
                  <div className="divide-y">
                    <div className="grid grid-cols-3 px-4 py-2.5">
                      <span className="font-medium text-foreground">
                        Minimal H-7 sebelum masuk
                      </span>
                      <span>50% Jaminan (Rp 50.000)</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        100% Biaya Sewa + Rp 50.000
                      </span>
                    </div>
                    <div className="grid grid-cols-3 px-4 py-2.5">
                      <span className="font-medium text-foreground">
                        H-3 s.d. H-6 sebelum masuk
                      </span>
                      <span>75% Jaminan (Rp 75.000)</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        100% Biaya Sewa + Rp 25.000
                      </span>
                    </div>
                    <div className="grid grid-cols-3 px-4 py-2.5">
                      <span className="font-medium text-foreground">
                        Kurang dari H-3 / Batal Hadir
                      </span>
                      <span>100% Jaminan (Rp 100.000)</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        100% Biaya Sewa Utuh
                      </span>
                    </div>
                  </div>
                </div>

                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Biaya sewa murni yang sudah dibayarkan (DP 30% maupun Lunas 100%) selalu dikembalikan <strong>100% utuh</strong>; potongan penalti hanya diambil dari Uang Jaminan Rp 100.000.
                  </li>
                  <li>
                    Batas akhir pengajuan pembatalan adalah sebelum melewati <strong>H+1 sejak tanggal mulai kos</strong>. Setelah melewati batas tersebut, dana sewa telah diteruskan sepenuhnya ke dompet pemilik kos.
                  </li>
                  <li>
                    Pengembalian dana diverifikasi dan ditransfer oleh Super Admin ke rekening/e-wallet tujuan penyewa disertai unggahan <strong>Bukti Transfer Refund</strong> resmi yang dapat diakses di Portal Penghuni.
                  </li>
                </ul>
              </section>

              {/* Section 6 */}
              <section
                id="pencairan-mitra"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <Wallet className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    6. Dompet Pembayaran Online &amp; Pencairan Dana Mitra Kos
                  </h2>
                </div>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Pembayaran reservasi penghuni baru dari halaman promosi masuk ke <strong>Saldo Menunggu Penyewa Masuk</strong> dan otomatis berpindah ke <strong>Saldo Siap Ditarik</strong> pada H+1 setelah tanggal mulai kos. Pembayaran tagihan rutin bulanan langsung masuk ke Saldo Siap Ditarik.
                  </li>
                  <li>
                    Transaksi booking pertama dari iklan promosi dikenakan potongan komisi platform sebesar <strong>5% dari tarif sewa murni</strong> (tidak memotong uang jaminan).
                  </li>
                  <li>
                    Pemilik kos dapat mengajukan penarikan saldo kapan saja setelah memenuhi batas minimum penarikan. Setiap pencairan yang telah ditransfer oleh Super Admin dilengkapi nomor referensi dan unggahan Bukti Transfer pada menu Saldo &amp; Pencairan.
                  </li>
                </ul>
              </section>

              {/* Section 7 */}
              <section
                id="hak-pengguna"
                className="scroll-mt-24 rounded-2xl border bg-card p-6 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-foreground">
                  <Mail className="h-5 w-5 text-emerald-600 shrink-0" />
                  <h2 className="text-lg font-bold">
                    7. Hak Pengguna &amp; Kontak Layanan Pengaduan
                  </h2>
                </div>
                <p>
                  Setiap pengguna berhak mengakses riwayat transaksinya, memperbarui informasi profil dan rekening yang terdaftar, serta mengajukan penutupan akun apabila sudah tidak memiliki tagihan aktif atau kewajiban pencairan yang sedang berjalan.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Button
                    asChild
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    <a href={`mailto:${supportEmail}`}>
                      <Mail className="h-3.5 w-3.5" />
                      <span>Hubungi {supportEmail}</span>
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="gap-1.5">
                    <Link href="/faq">
                      <HelpCircle className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Pusat Bantuan &amp; FAQ</span>
                    </Link>
                  </Button>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  )
}
