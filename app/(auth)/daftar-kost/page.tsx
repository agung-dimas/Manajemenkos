"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { registerOwner } from "@/src/actions/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Building2,
  User,
  Mail,
  Lock,
  MapPin,
  Phone,
  CreditCard,
  Loader2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  BedDouble,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  PALEMBANG_CITY_NAME,
  PALEMBANG_DISTRICTS,
} from "@/src/lib/palembang-scope"

const DEFAULT_FACILITIES = [
  "Kasur",
  "Lemari Pakaian",
  "Kamar Mandi Dalam",
  "Meja & Kursi Belajar",
  "WiFi",
  "AC",
  "Kipas Angin",
  "Dapur Bersama",
  "Parkir Motor",
  "CCTV 24 Jam",
]

const STEPS = [
  { id: 1, title: "Akun Pemilik", subtitle: "Identitas & kontak pengelola", icon: User },
  { id: 2, title: "Data & Lokasi Kost", subtitle: "Profil, alamat & akses sekitar", icon: Building2 },
  { id: 3, title: "Kamar & Harga Awal", subtitle: "Jumlah kamar, tarif & fasilitas", icon: BedDouble },
  { id: 4, title: "Rekening Pencairan", subtitle: "Bank tujuan & konfirmasi akhir", icon: CreditCard },
]

export default function DaftarKostPage() {
  const [step, setStep] = useState<number>(1)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // State Langkah 1: Akun Pemilik
  const [name, setName] = useState("")
  const [kostPhone, setKostPhone] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  // State Langkah 2: Data & Lokasi Kost (Khusus Kota Palembang)
  const [kostName, setKostName] = useState("")
  const [kostType, setKostType] = useState<"PUTRI" | "PUTRA" | "CAMPUR">("CAMPUR")
  const kostCity = PALEMBANG_CITY_NAME
  const [kostDistrict, setKostDistrict] = useState<string>("Ilir Barat I")
  const [kostAddress, setKostAddress] = useState("")
  const [kostDescription, setKostDescription] = useState("")
  const [surveyHours, setSurveyHours] = useState(
    "Senin – Minggu: 08:00 – 20:00 WIB (Mohon konfirmasi sebelum datang)"
  )
  const [nearbyAccess, setNearbyAccess] = useState(
    "3 Menit ke Minimarket (Indomaret & Alfamart)\n5 Menit ke Stasiun LRT / Halte Trans Musi Palembang\n7 Menit ke Kampus (UNSRI / Polsri / UIN / Bina Darma)\nBanyak Pilihan Kuliner Palembang & Laundry Kiloan"
  )

  // State Langkah 3: Kamar & Harga Awal
  const [initialRoomCount, setInitialRoomCount] = useState<number>(3)
  const [initialRoomPrice, setInitialRoomPrice] = useState<string>("850000")
  const [initialRoomSize, setInitialRoomSize] = useState<string>("3x4")
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([
    "Kasur",
    "Lemari Pakaian",
    "Kamar Mandi Dalam",
    "WiFi",
  ])

  // State Langkah 4: Rekening Bank
  const [bankName, setBankName] = useState("Bank Central Asia (BCA)")
  const [accountNumber, setAccountNumber] = useState("")
  const [accountHolder, setAccountHolder] = useState("")

  const toggleFacility = (fac: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    )
  }

  const validateCurrentStep = (): boolean => {
    setError(null)
    if (step === 1) {
      if (!name.trim() || !kostPhone.trim() || !email.trim() || !password.trim()) {
        setError("Mohon lengkapi Nama Lengkap, Nomor WhatsApp, Email, dan Password.")
        return false
      }
      if (!email.includes("@")) {
        setError("Format alamat email tidak valid.")
        return false
      }
      if (password.length < 6) {
        setError("Password akun minimal harus 6 karakter.")
        return false
      }
    } else if (step === 2) {
      if (!kostName.trim() || !kostDistrict.trim() || !kostAddress.trim()) {
        setError("Mohon lengkapi Nama Kost, Kecamatan di Palembang, dan Alamat Lengkap Kost.")
        return false
      }
    } else if (step === 3) {
      const numericPrice = Number(initialRoomPrice.replace(/\D/g, ""))
      if (!numericPrice || numericPrice < 50000) {
        setError("Masukkan harga sewa kamar bulanan yang valid (minimal Rp 50.000).")
        return false
      }
    }
    return true
  }

  const handleNextStep = () => {
    if (validateCurrentStep()) {
      setStep((s) => Math.min(4, s + 1))
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  const handlePrevStep = () => {
    setError(null)
    setStep((s) => Math.max(1, s - 1))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleFinalSubmit = () => {
    if (!validateCurrentStep()) return

    const formData = new FormData()
    formData.set("name", name)
    formData.set("kostPhone", kostPhone)
    formData.set("email", email)
    formData.set("password", password)
    formData.set("kostName", kostName)
    formData.set("kostType", kostType)
    formData.set("kostCity", kostCity)
    formData.set("kostDistrict", kostDistrict)
    formData.set("kostAddress", kostAddress)
    formData.set("kostDescription", kostDescription)
    formData.set("surveyHours", surveyHours)
    formData.set("nearbyAccess", nearbyAccess)
    formData.set("initialRoomCount", String(initialRoomCount))
    formData.set("initialRoomPrice", initialRoomPrice.replace(/\D/g, ""))
    formData.set("initialRoomSize", initialRoomSize)
    formData.set("initialRoomFacilities", JSON.stringify(selectedFacilities))
    formData.set("bankName", bankName)
    formData.set("accountNumber", accountNumber)
    formData.set("accountHolder", accountHolder || name.toUpperCase())

    startTransition(async () => {
      try {
        const res = await registerOwner(formData)
        if (res?.error) {
          setError(res.error)
        }
      } catch (err: any) {
        if (
          !err?.message?.includes("NEXT_REDIRECT") &&
          !err?.digest?.includes("NEXT_REDIRECT")
        ) {
          setError(err?.message || "Terjadi kesalahan saat mendaftarkan kost.")
        }
      }
    })
  }

  const formatRupiah = (val: string | number) => {
    const num = typeof val === "number" ? val : Number(String(val).replace(/\D/g, ""))
    if (!num) return "Rp 0"
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(num)
  }

  return (
    <div className="relative min-h-screen w-full bg-gradient-to-br from-emerald-50/60 via-background to-sky-50/40 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 py-8 sm:py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Navigation & Brand */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Beranda
            </Link>
            <span className="text-border hidden sm:inline">|</span>
            <Link href="/" className="hidden sm:inline-flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-white dark:bg-white/95 p-0.5 flex items-center justify-center ring-1 ring-border/60 shadow-2xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-ngekosthub-mark.png"
                  alt="Logo NgekostHub Palembang"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="text-sm font-bold text-foreground">NgekostHub Palembang</span>
            </Link>
          </div>
          <Link
            href="/login"
            className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Sudah punya akun? Masuk di sini
          </Link>
        </div>

        {/* Stepper Progress Bar (Mamikos Style) */}
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {STEPS.map((item) => {
            const Icon = item.icon
            const isCompleted = step > item.id
            const isActive = step === item.id

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step) setStep(item.id)
                }}
                className={cn(
                  "flex flex-col items-start rounded-xl border p-3 text-left transition-all",
                  isActive
                    ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 shadow-xs"
                    : isCompleted
                    ? "border-emerald-500/40 bg-card hover:bg-muted/50 cursor-pointer"
                    : "border-border/60 bg-card/50 opacity-60 cursor-default"
                )}
              >
                <div className="flex items-center justify-between w-full mb-1.5">
                  <span
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold",
                      isActive || isCompleted
                        ? "bg-emerald-600 text-white"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : item.id}
                  </span>
                  <Icon
                    className={cn(
                      "h-4 w-4 hidden sm:block",
                      isActive ? "text-emerald-600" : "text-muted-foreground"
                    )}
                  />
                </div>
                <p className="text-xs font-bold text-foreground line-clamp-1">
                  {item.title}
                </p>
                <p className="text-[10px] text-muted-foreground hidden sm:block line-clamp-1">
                  {item.subtitle}
                </p>
              </button>
            )
          })}
        </div>

        {/* Main Wizard Card */}
        <Card className="shadow-xl border border-border/80 bg-card/95 backdrop-blur-md">
          <CardHeader className="space-y-2 border-b border-border/60 pb-5">
            <div className="flex items-center justify-between">
              <Badge
                variant="outline"
                className="border-emerald-500/50 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-xs"
              >
                Langkah {step} dari 4 — {STEPS[step - 1].title}
              </Badge>
              <span className="text-xs text-muted-foreground font-medium">
                NgekostHub Mitra Onboarding
              </span>
            </div>
            <CardTitle className="text-2xl font-extrabold tracking-tight pt-1">
              {step === 1 && "Buat Akun Pemilik / Pengelola Kost"}
              {step === 2 && "Lengkapi Profil & Lokasi Kost Anda"}
              {step === 3 && "Atur Kamar & Harga Sewa Awal"}
              {step === 4 && "Rekening Pencairan & Konfirmasi Akhir"}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground">
              {step === 1 &&
                "Masukkan data diri dan kontak WhatsApp aktif Anda untuk login ke dashboard serta dihubungi calon penyewa."}
              {step === 2 &&
                "Informasi ini akan membantu calon penyewa menemukan lokasi, tipe kost, dan akses strategis di sekitar kost Anda."}
              {step === 3 &&
                "Sistem akan otomatis membuatkan kamar awal sesuai jumlah, harga, dan fasilitas yang Anda pilih agar siap langsung dikelola."}
              {step === 4 &&
                "Masukkan rekening tujuan pencairan uang sewa online (Payment Gateway) dan periksa kembali ringkasan kost Anda."}
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            {error && (
              <div className="flex items-start gap-2.5 p-4 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl">
                <span className="font-bold text-xs mt-0.5 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50">
                  !
                </span>
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* ==================== LANGKAH 1: AKUN PEMILIK ==================== */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="name">Nama Lengkap Pemilik / Pengelola *</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Ibu Wati / Bapak Hendra"
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="kostPhone">Nomor WhatsApp Pengelola Aktif *</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="kostPhone"
                        value={kostPhone}
                        onChange={(e) => setKostPhone(e.target.value)}
                        placeholder="Contoh: 081234567890"
                        className="pl-9"
                        required
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Digunakan untuk menerima konfirmasi survey dan pertanyaan dari calon penghuni.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email Login Dashboard *</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="pengelola@email.com"
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password Akun *</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="pl-9"
                        required
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== LANGKAH 2: DATA & LOKASI KOST ==================== */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="kostName">Nama Properti Kost *</Label>
                  <Input
                    id="kostName"
                    value={kostName}
                    onChange={(e) => setKostName(e.target.value)}
                    placeholder="Contoh: Kost Putri Melati / Wisma Putra Sriwijaya"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label>Kategori / Tipe Penghuni Kost *</Label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(["PUTRI", "PUTRA", "CAMPUR"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setKostType(type)}
                        className={cn(
                          "flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer",
                          kostType === type
                            ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500 shadow-xs"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        )}
                      >
                        <span>
                          Kost{" "}
                          {type === "PUTRI"
                            ? "Putri"
                            : type === "PUTRA"
                            ? "Putra"
                            : "Campur"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="kostCity">Wilayah Kota Operasional</Label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600" />
                      <Input
                        id="kostCity"
                        value="Kota Palembang"
                        readOnly
                        className="pl-9 bg-muted/60 font-semibold text-foreground cursor-not-allowed"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Saat ini layanan NgekostHub difokuskan khusus area Kota Palembang.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="kostDistrict">Kecamatan di Palembang *</Label>
                    <select
                      id="kostDistrict"
                      value={kostDistrict}
                      onChange={(e) => setKostDistrict(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-2xs"
                    >
                      {PALEMBANG_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          Kec. {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="surveyHours">Jam Pelayanan Survey Lokasi</Label>
                  <Input
                    id="surveyHours"
                    value={surveyHours}
                    onChange={(e) => setSurveyHours(e.target.value)}
                    placeholder="Senin – Minggu: 08:00 – 20:00 WIB"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="kostAddress">Alamat Lengkap Kost (Jalan / Lorong / Nomor) *</Label>
                  <Textarea
                    id="kostAddress"
                    value={kostAddress}
                    onChange={(e) => setKostAddress(e.target.value)}
                    placeholder="Contoh: Jl. Srijaya Negara Lrg. Siguntang No. 12, Kel. Bukit Lama"
                    rows={2}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="kostDescription">Deskripsi & Keunggulan Kost</Label>
                  <Textarea
                    id="kostDescription"
                    value={kostDescription}
                    onChange={(e) => setKostDescription(e.target.value)}
                    placeholder="Ceritakan keunggulan kost Anda (misal: lingkungan tenang, bebas banjir, dekat kampus)..."
                    rows={2}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nearbyAccess">
                    Poin Akses & Lingkungan Sekitar (1 baris = 1 poin)
                  </Label>
                  <Textarea
                    id="nearbyAccess"
                    value={nearbyAccess}
                    onChange={(e) => setNearbyAccess(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
            )}

            {/* ==================== LANGKAH 3: KAMAR & HARGA AWAL ==================== */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 text-xs text-muted-foreground">
                  <p className="font-bold text-foreground flex items-center gap-1.5 mb-1">
                    <BedDouble className="h-4 w-4 text-emerald-600" />
                    Buat Kamar Pertama Secara Otomatis
                  </p>
                  <p>
                    Pada Paket Starter (Gratis), Anda dapat langsung membuat hingga{" "}
                    <strong>5 pintu kamar</strong> secara otomatis dan mempromosikan{" "}
                    <strong>1 kamar pilihan</strong> di halaman pencarian depan NgekostHub.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="initialRoomCount">Jumlah Pintu Kamar Awal *</Label>
                    <select
                      id="initialRoomCount"
                      value={initialRoomCount}
                      onChange={(e) => setInitialRoomCount(Number(e.target.value))}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-2xs"
                    >
                      <option value={1}>1 Kamar (Kamar 01)</option>
                      <option value={2}>2 Kamar (Kamar 01 - 02)</option>
                      <option value={3}>3 Kamar (Kamar 01 - 03)</option>
                      <option value={4}>4 Kamar (Kamar 01 - 04)</option>
                      <option value={5}>5 Kamar (Kamar 01 - 05)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="initialRoomPrice">Harga Sewa per Bulan (Rp) *</Label>
                    <Input
                      id="initialRoomPrice"
                      type="text"
                      value={initialRoomPrice}
                      onChange={(e) =>
                        setInitialRoomPrice(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="Contoh: 850000"
                      required
                    />
                    <p className="text-[11px] text-emerald-600 font-semibold">
                      {formatRupiah(initialRoomPrice)} / bulan
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="initialRoomSize">Ukuran Kamar (Meter)</Label>
                    <Input
                      id="initialRoomSize"
                      value={initialRoomSize}
                      onChange={(e) => setInitialRoomSize(e.target.value)}
                      placeholder="Contoh: 3x4 atau 3x3"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Label>Pilih Fasilitas Kamar (Klik untuk memilih)</Label>
                  <div className="flex flex-wrap gap-2">
                    {DEFAULT_FACILITIES.map((fac) => {
                      const active = selectedFacilities.includes(fac)
                      return (
                        <button
                          key={fac}
                          type="button"
                          onClick={() => toggleFacility(fac)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer",
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                              : "border-border bg-background text-muted-foreground hover:bg-muted"
                          )}
                        >
                          {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                          <span>{fac}</span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Anda tetap dapat mengubah foto, harga, dan fasilitas masing-masing kamar kapan saja di Dashboard.
                  </p>
                </div>
              </div>
            )}

            {/* ==================== LANGKAH 4: REKENING & KONFIRMASI ==================== */}
            {step === 4 && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="bankName">Nama Bank / E-Wallet</Label>
                    <Input
                      id="bankName"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="BCA / Mandiri / BRI / BSI"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="accountNumber">Nomor Rekening Pencairan</Label>
                    <Input
                      id="accountNumber"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="Contoh: 8001234567"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="accountHolder">Atas Nama Rekening</Label>
                    <Input
                      id="accountHolder"
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder={name ? name.toUpperCase() : "NAMA PEMILIK REKENING"}
                    />
                  </div>
                </div>

                {/* Ringkasan Konfirmasi */}
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                    <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Ringkasan Pendaftaran Kost Anda
                    </h4>
                    <Badge className="bg-emerald-600 text-white text-[10px]">
                      Siap Didaftarkan
                    </Badge>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Nama Pemilik & Kontak:</p>
                      <p className="font-semibold text-foreground">
                        {name} ({kostPhone})
                      </p>
                      <p className="text-muted-foreground">{email}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Properti Kost:</p>
                      <p className="font-semibold text-foreground">
                        {kostName} — Kost {kostType} (Kec. {kostDistrict}, {kostCity})
                      </p>
                      <p className="text-muted-foreground line-clamp-1">{kostAddress}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Kamar & Tarif Awal:</p>
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {initialRoomCount} Kamar Awal • {formatRupiah(initialRoomPrice)} / bln
                      </p>
                      <p className="text-muted-foreground">
                        Ukuran {initialRoomSize} m • {selectedFacilities.length} Fasilitas
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Rekening Pencairan:</p>
                      <p className="font-semibold text-foreground">{bankName}</p>
                      <p className="text-muted-foreground">
                        {accountNumber || "(Belum diisi)"} a.n.{" "}
                        {accountHolder || name.toUpperCase()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex items-center justify-between gap-3 border-t border-border/60 pt-5">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={handlePrevStep}
                disabled={isPending}
              >
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Langkah Sebelumnya
              </Button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <Button
                type="button"
                onClick={handleNextStep}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Lanjut ke Langkah {step + 1}
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6"
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Mendaftarkan Kost & Kamar...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Selesaikan & Masuk ke Dashboard
                  </>
                )}
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
