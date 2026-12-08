'use client'

import { Suspense, useState, useTransition } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { login } from '@/src/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Mail, Lock, Loader2, PlusCircle, ArrowLeft, UserPlus } from 'lucide-react'

function LoginFormContent() {
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirect') || ''
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (formData: FormData) => {
    setError(null)
    startTransition(async () => {
      try {
        const res = await login(formData)
        if (res?.error) {
          setError(res.error)
        }
      } catch (err: any) {
        if (!err?.message?.includes('NEXT_REDIRECT') && !err?.digest?.includes('NEXT_REDIRECT')) {
          setError(err?.message || "Terjadi kesalahan saat masuk.")
        }
      }
    })
  }

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-slate-50 via-zinc-100 to-slate-50 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 px-4 py-8 overflow-hidden">
      <div className="absolute top-0 right-0 -z-10 h-[350px] w-[350px] rounded-full bg-emerald-500/10 blur-[80px] dark:bg-emerald-500/5" />
      <div className="absolute bottom-0 left-0 -z-10 h-[350px] w-[350px] rounded-full bg-sky-500/10 blur-[80px] dark:bg-sky-500/5" />

      <div className="w-full max-w-[420px] space-y-4">
        <Link
          href={redirectTo || "/"}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Halaman Sebelumnya
        </Link>

        <Card className="w-full shadow-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md">
          <CardHeader className="space-y-3 text-center pb-4">
            <div className="mx-auto inline-flex items-center justify-center rounded-2xl bg-white dark:bg-white/95 px-4 py-2.5 shadow-xs ring-1 ring-zinc-200/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-ngekosthub.png"
                alt="NgekostHub Palembang"
                className="h-24 w-auto object-contain"
              />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-xl font-extrabold tracking-tight text-foreground">
                Masuk ke Akun Anda
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-muted-foreground">
                Masuk sebagai Pencari/Penyewa Kos atau Pengelola Kos
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <form action={handleSubmit} className="space-y-4">
              <input type="hidden" name="redirectTo" value={redirectTo} />

              {error && (
                <div className="flex items-start gap-2.5 p-3.5 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 border border-red-200/60 dark:border-red-900/30 rounded-lg">
                  <span className="font-semibold text-xs mt-0.5 px-1.5 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50">!</span>
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="nama@email.com"
                    required
                    disabled={isPending}
                    className="pl-10 h-10.5 border-zinc-200 dark:border-zinc-800"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    required
                    disabled={isPending}
                    className="pl-10 h-10.5 border-zinc-200 dark:border-zinc-800"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-10.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-md shadow-emerald-600/15 transition-all flex items-center justify-center gap-2"
                disabled={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memproses Masuk...</span>
                  </>
                ) : (
                  <span>Masuk Sekarang</span>
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-border/60 space-y-2.5">
              <p className="text-xs text-center text-muted-foreground">
                Belum punya akun di NgekostHub?
              </p>
              <Link
                href={`/daftar-penyewa${redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`}
                className="block"
              >
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2 border-emerald-600/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold text-xs"
                >
                  <UserPlus className="h-4 w-4" />
                  Daftar Akun Pencari / Penyewa Kos
                </Button>
              </Link>
              <Link href="/daftar-kost" className="block">
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full gap-2 text-muted-foreground hover:text-foreground font-medium text-xs"
                >
                  <PlusCircle className="h-4 w-4" />
                  Pemilik Kos? Daftarkan Kos Anda
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormContent />
    </Suspense>
  )
}
