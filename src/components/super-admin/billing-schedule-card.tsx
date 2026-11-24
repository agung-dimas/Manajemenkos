"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Terminal,
} from "lucide-react"
import {
  saveReminderSettings,
  triggerReminderTest,
  type ReminderSettings,
} from "@/src/actions/settings.action"
import { cn } from "@/lib/utils"

const DAY_PRESETS = [
  { label: "H-1", days: 1 },
  { label: "H-2", days: 2 },
  { label: "H-3 (Standar)", days: 3 },
  { label: "H-5", days: 5 },
  { label: "H-7", days: 7 },
  { label: "H-10", days: 10 },
  { label: "H-14", days: 14 },
]

export function BillingScheduleCard({
  initialSettings,
}: {
  initialSettings: ReminderSettings
}) {
  const router = useRouter()
  const [settings, setSettings] = useState<ReminderSettings>(initialSettings)
  const [daysInput, setDaysInput] = useState<string>(
    String(initialSettings.reminderDaysBefore)
  )

  const [isSaving, startSaving] = useTransition()
  const [isTesting, startTesting] = useTransition()

  const [saveBanner, setSaveBanner] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)
  const [forceTest, setForceTest] = useState(true)
  const [testResult, setTestResult] = useState<any>(null)
  const [testError, setTestError] = useState<string | null>(null)

  const handleSelectDays = (days: number) => {
    const clamped = Math.min(30, Math.max(1, days))
    setDaysInput(String(clamped))
    setSettings((prev) => ({ ...prev, reminderDaysBefore: clamped }))
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setSaveBanner(null)

    const parsedDays = parseInt(daysInput, 10)
    if (Number.isNaN(parsedDays) || parsedDays < 1 || parsedDays > 30) {
      setSaveBanner({
        type: "error",
        text: "Batas hari penerbitan tagihan harus diisi antara 1 sampai 30 hari.",
      })
      return
    }

    const payload: ReminderSettings = {
      reminderDaysBefore: parsedDays,
      autoDailyReminder: settings.autoDailyReminder,
      emailReminderActive: settings.emailReminderActive,
    }

    startSaving(async () => {
      const res = await saveReminderSettings(payload)
      if (!res.success) {
        setSaveBanner({
          type: "error",
          text: res.error || "Gagal menyimpan pengaturan waktu tagihan.",
        })
        return
      }

      setSettings(payload)
      setSaveBanner({
        type: "success",
        text: `Pengaturan waktu tagihan (H-${parsedDays}) berhasil disimpan dan diterapkan ke seluruh platform.`,
      })
      router.refresh()
    })
  }

  const handleRunTest = () => {
    setTestError(null)
    setTestResult(null)

    startTesting(async () => {
      const res = await triggerReminderTest(forceTest)
      if (!res.success) {
        setTestError((res as any).error || "Gagal menjalankan pemindaian tagihan.")
        return
      }
      setTestResult(res)
      router.refresh()
    })
  }

  const previewDays = Math.min(
    30,
    Math.max(1, parseInt(daysInput, 10) || settings.reminderDaysBefore)
  )

  return (
    <div className="space-y-6">
      {/* 1. KARTU PENGATURAN CUSTOM WAKTU TAGIHAN */}
      <Card className="shadow-xs">
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-5 w-5 text-emerald-600" />
                Pengaturan Custom Waktu Tagihan Otomatis
              </CardTitle>
              <CardDescription className="mt-1">
                Tentukan kapan invoice tagihan sewa bulanan otomatis diterbitkan untuk seluruh kost mitra sebelum tanggal jatuh tempo penghuni.
              </CardDescription>
            </div>
            <Badge className="w-fit bg-emerald-600 hover:bg-emerald-600 text-white text-[11px] gap-1 shrink-0">
              <ShieldCheck className="h-3 w-3" />
              Kontrol Terpusat Super Admin
            </Badge>
          </div>
        </CardHeader>

        <form onSubmit={handleSave}>
          <CardContent className="space-y-6 pt-6">
            {saveBanner && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-xl border p-3.5 text-sm",
                  saveBanner.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                    : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
                )}
              >
                {saveBanner.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{saveBanner.text}</span>
              </div>
            )}

            {/* Custom H-Hari Sebelum Jatuh Tempo */}
            <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="billingDaysBefore"
                  className="text-sm font-semibold flex items-center gap-2"
                >
                  <Calendar className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Mulai Penerbitan Tagihan (Hari Sebelum Jatuh Tempo)</span>
                </Label>
                <Badge
                  variant="secondary"
                  className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  H-{previewDays} sebelum jatuh tempo
                </Badge>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-2 w-full sm:w-52">
                  <span className="text-sm font-bold text-muted-foreground">H -</span>
                  <Input
                    id="billingDaysBefore"
                    type="number"
                    min={1}
                    max={30}
                    value={daysInput}
                    onChange={(e) => {
                      const raw = e.target.value
                      setDaysInput(raw)
                      const num = parseInt(raw, 10)
                      if (!Number.isNaN(num) && num >= 1 && num <= 30) {
                        setSettings((prev) => ({
                          ...prev,
                          reminderDaysBefore: num,
                        }))
                      }
                    }}
                    className="h-10 font-semibold"
                    required
                  />
                  <span className="text-xs text-muted-foreground shrink-0">hari</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground mr-1">Preset:</span>
                  {DAY_PRESETS.map((preset) => {
                    const isActive = previewDays === preset.days
                    return (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => handleSelectDays(preset.days)}
                        className={cn(
                          "rounded-md border px-2.5 py-1 text-xs transition-colors",
                          isActive
                            ? "border-emerald-600 bg-emerald-600 text-white font-semibold"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        )}
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                Tagihan sewa bulanan (invoice) untuk seluruh penghuni kost akan diterbitkan otomatis mulai{" "}
                <strong className="text-foreground">H-{previewDays}</strong> sebelum tanggal jatuh tempo mereka.
              </p>
            </div>

            {/* Opsi Pengiriman Berulang & Email Otomatis */}
            <div className="space-y-3">
              <label
                htmlFor="saAutoDaily"
                className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/15 p-4 cursor-pointer"
              >
                <input
                  id="saAutoDaily"
                  type="checkbox"
                  checked={settings.autoDailyReminder}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      autoDailyReminder: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 accent-emerald-600 cursor-pointer"
                />
                <div className="space-y-1">
                  <span className="text-sm font-semibold text-foreground block">
                    Kirim otomatis setiap hari jika tagihan belum lunas sampai hari jatuh tempo (H-0) &amp; saat terlambat
                  </span>
                  <span className="text-xs text-muted-foreground block leading-relaxed">
                    Sistem akan mengirimkan pembaruan invoice harian (maksimal 1x/hari) kepada penghuni berstatus BELUM BAYAR, TERKIRIM, SEBAGIAN, atau TERLAMBAT.
                  </span>
                </div>
              </label>

              <label
                htmlFor="saEmailActive"
                className="flex items-start gap-3 rounded-xl border bg-muted/20 p-4 cursor-pointer"
              >
                <input
                  id="saEmailActive"
                  type="checkbox"
                  checked={settings.emailReminderActive}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      emailReminderActive: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 accent-emerald-600 cursor-pointer"
                />
                <div className="space-y-1">
                  <span className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-emerald-600" />
                    Aktifkan pengiriman email invoice &amp; pengingat otomatis (Resend API)
                  </span>
                  <span className="text-xs text-muted-foreground block leading-relaxed">
                    Jika dinonaktifkan, sistem tetap menerbitkan record tagihan di dashboard tanpa mengirim email otomatis ke penghuni.
                  </span>
                </div>
              </label>
            </div>
          </CardContent>

          <CardFooter className="border-t border-border/60 pt-4 flex justify-end">
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Pengaturan Waktu Tagihan"
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* 2. KONSOL UJI COBA & EKSEKUSI MANUAL TAGIHAN */}
      <Card className="border-emerald-500/25 shadow-xs">
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-600" />
            Konsol Uji Coba &amp; Eksekusi Manual Tagihan (Live Test Console)
          </CardTitle>
          <CardDescription className="text-xs">
            Jalankan pemindaian tagihan sewa untuk seluruh penghuni aktif sekarang juga tanpa menunggu jadwal cron harian.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border bg-muted/20 p-4">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={forceTest}
                onChange={(e) => setForceTest(e.target.checked)}
                className="h-4 w-4 accent-emerald-600 cursor-pointer"
              />
              <span className="text-xs font-medium text-foreground">
                Paksa kirim uji coba (kirim ulang meski hari ini sudah dikirim)
              </span>
            </label>

            <Button
              type="button"
              onClick={handleRunTest}
              disabled={isTesting}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 text-xs shrink-0"
            >
              {isTesting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Memindai Tagihan...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Jalankan Pemindaian Tagihan Sekarang
                </>
              )}
            </Button>
          </div>

          {testError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{testError}</span>
            </div>
          )}

          {testResult && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between pb-2 border-b">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-bold text-foreground">
                    Hasil Pemindaian: {testResult.processedCount || 0} Tagihan Diproses
                  </span>
                </div>
                <Badge
                  variant={testResult.processedCount > 0 ? "default" : "secondary"}
                  className={cn(
                    "text-xs",
                    testResult.processedCount > 0 && "bg-emerald-600 text-white"
                  )}
                >
                  {testResult.processedCount > 0
                    ? "Ada Tagihan Diproses"
                    : "Tidak Ada Tagihan Jatuh Tempo"}
                </Badge>
              </div>

              {testResult.results && testResult.results.length > 0 ? (
                <div className="space-y-2">
                  {testResult.results.map((item: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground">
                            {item.tenantName}
                          </span>
                          <Badge variant="outline" className="text-[11px] font-semibold">
                            Kamar {item.roomNumber}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground">
                          Tagihan:{" "}
                          <strong className="text-foreground">
                            Rp {Number(item.amount).toLocaleString("id-ID")}
                          </strong>{" "}
                          • Periode: {item.periodLabel}
                        </p>
                        <p className="text-muted-foreground">
                          Jatuh Tempo:{" "}
                          <span className="font-medium text-foreground">
                            {item.dueDate}
                          </span>{" "}
                          (
                          {item.daysLeft < 0 ? (
                            <strong className="text-rose-600 dark:text-rose-400">
                              TERLAMBAT {Math.abs(item.daysLeft)} HARI
                            </strong>
                          ) : item.daysLeft === 0 ? (
                            <strong className="text-rose-500">HARI INI TERAKHIR</strong>
                          ) : (
                            <strong className="text-amber-600">
                              Tersisa {item.daysLeft} hari lagi
                            </strong>
                          )}
                          )
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <Badge
                          variant={item.emailSent ? "default" : "outline"}
                          className={cn(
                            "text-[11px] gap-1",
                            item.emailSent
                              ? "bg-emerald-600 text-white"
                              : "text-muted-foreground"
                          )}
                        >
                          <Mail className="h-3 w-3" />
                          {item.emailSent ? "Email Terkirim" : "Email Skip/Off"}
                        </Badge>
                        {!item.emailSent && item.emailError && (
                          <span className="text-[11px] text-rose-600 dark:text-rose-400 max-w-56">
                            {item.emailError}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-dashed text-center text-xs text-muted-foreground space-y-1">
                  <p className="font-medium">
                    Tidak ada penghuni yang memasuki masa tagihan saat ini.
                  </p>
                  <p>
                    Semua penghuni aktif sudah melunasi tagihan atau jatuh temponya masih di luar rentang H-{settings.reminderDaysBefore}.
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
