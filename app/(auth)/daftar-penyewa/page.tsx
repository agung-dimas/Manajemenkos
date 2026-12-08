"use client"

import { Suspense, useState, useTransition } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { registerTenantAccount } from "@/src/actions/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  UserPlus,
  Mail,
  Lock,
  Phone,
  CreditCard,
  MapPin,
  Loader2,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react"

function RegisterTenantContent() {
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get("redirect") || ""
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (formData: FormData) => {
    setError(null)
    startTransition(async () => {
      try {
        const res = await registerTenantAccount(formData)
        if (res?.error) {
          setError(res.error)
        }
      } catch (err: any) {
        if (
          !err?.message?.includes("NEXT_REDIRECT") &&
          !err?.digest?.includes("NEXT_REDIRECT")
        ) {
          setError(err?.message || "Terjadi kesalahan saat mendaftarkan akun.")
        }
      }
    })
  }

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-slate-50 via-zinc-100 to-slate-50 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 px-4 py-10 overflow-hidden">
      <div className="w-full max-w-lg space-y-4">
        <Link
          href={redirectTo || "/"}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Halaman Sebelumnya
        </Link>

        <Card className="w-full shadow-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
          <CardHeader className="space-y-2.5 text-center pb-4">
            <div className="mx-auto inline-flex items-center justify-center rounded-2xl bg-white dark:bg-white/95 px-4 py-2 shadow-xs ring-1 ring-zinc-200/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-ngekosthub.png"
                alt="NgekostHub Palembang"
                className="h-20 w-auto object-contain"
              />
            </div>
            <CardTitle className="text-2xl font-extrabold tracking-tight">
              Buat Akun Pencari / Penyewa Kos
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground">
              Gunakan akun ini untuk mengajukan sewa kamar (DP / Lunas), memantau tagihan, dan mengunduh e-Kuitansi resmi.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <form action={handleSubmit} className="space-y-4">
              <input type="hidden" name="redirectTo" value={redirectTo} />

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="text-xs font-semibold">
                    Nama Lengkap (Sesuai KTP)
                  </Label>
                  <Input
                    id="name"
                    name="name"
                    required
                    disabled={isPending}
                    placeholder="Contoh: Budi Santoso"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nik" className="text-xs font-semibold">
                    Nomor Induk Kependudukan (NIK KTP)
                  </Label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="nik"
                      name="nik"
                      required
                      disabled={isPending}
                      placeholder="16 digit NIK KTP"
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold">
                    Email Aktif
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      required
                      disabled={isPending}
                      placeholder="nama@email.com"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-semibold">
                    Password Login
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      required
                      minLength={6}
                      disabled={isPending}
                      placeholder="Minimal 6 karakter"
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs font-semibold">
                    No. WhatsApp Aktif
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      required
                      disabled={isPending}
                      placeholder="081234567890"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="gender" className="text-xs font-semibold">
                    Jenis Kelamin
                  </Label>
                  <select
                    id="gender"
                    name="gender"
                    disabled={isPending}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="Pria">Putra (Laki-laki)</option>
                    <option value="Wanita">Putri (Perempuan)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address" className="text-xs font-semibold flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  Alamat Asal Sesuai KTP
                </Label>
                <Textarea
                  id="address"
                  name="address"
                  rows={2}
                  required
                  disabled={isPending}
                  placeholder="Masukkan alamat lengkap sesuai KTP"
                />
              </div>

              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-500/20 p-3 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Data identitas Anda dijamin aman dan hanya digunakan untuk verifikasi kontrak sewa kamar serta penerbitan e-Kuitansi resmi.
                </span>
              </div>

              <Button
                type="submit"
                disabled={isPending}
                className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    Membuat Akun...
                  </>
                ) : (
                  "Daftar & Lanjutkan"
                )}
              </Button>
            </form>

            <div className="pt-3 border-t text-center text-xs text-muted-foreground">
              Sudah punya akun penyewa?{" "}
              <Link
                href={`/login${redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`}
                className="font-bold text-emerald-600 hover:underline"
              >
                Masuk di sini
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function RegisterTenantPage() {
  return (
    <Suspense fallback={null}>
      <RegisterTenantContent />
    </Suspense>
  )
}
