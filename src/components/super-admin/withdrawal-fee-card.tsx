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
  CheckCircle2,
  Coins,
  Info,
  Loader2,
  Percent,
  ShieldCheck,
} from "lucide-react"
import { saveWithdrawalFeeConfig } from "@/src/actions/settings.action"
import {
  calculateWithdrawalFee,
  type WithdrawalFeeConfig,
} from "@/src/lib/withdrawal-fee"
import { cn } from "@/lib/utils"

const PERCENT_PRESETS = [
  { label: "0% Gratis", value: 0 },
  { label: "0,25%", value: 0.25 },
  { label: "0,5% (Standar)", value: 0.5 },
  { label: "1%", value: 1 },
  { label: "1,5%", value: 1.5 },
]

const CAP_PRESETS = [
  { label: "Tanpa Batas", value: 0 },
  { label: "Rp 10.000", value: 10_000 },
  { label: "Rp 25.000 (Standar)", value: 25_000 },
  { label: "Rp 50.000", value: 50_000 },
]

const SIMULATION_AMOUNTS = [1_000_000, 5_000_000, 15_000_000]

export function WithdrawalFeeCard({
  initialConfig,
}: {
  initialConfig: WithdrawalFeeConfig
}) {
  const router = useRouter()
  const [percentInput, setPercentInput] = useState<string>(
    String(initialConfig.feePercent)
  )
  const [capInput, setCapInput] = useState<string>(
    String(initialConfig.maxFeeCap)
  )
  const [isSaving, startSaving] = useTransition()
  const [banner, setBanner] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0)

  const parsedPercent = Number(percentInput)
  const safePercent =
    Number.isFinite(parsedPercent) && parsedPercent >= 0 && parsedPercent <= 10
      ? Math.round(parsedPercent * 100) / 100
      : initialConfig.feePercent

  const parsedCap = Number(capInput)
  const safeCap =
    Number.isFinite(parsedCap) && parsedCap >= 0
      ? Math.round(parsedCap)
      : initialConfig.maxFeeCap

  const previewConfig: WithdrawalFeeConfig = {
    feePercent: safePercent,
    maxFeeCap: safeCap,
    minWithdrawalAmount: initialConfig.minWithdrawalAmount,
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setBanner(null)

    const feePercent = Number(percentInput)
    const maxFeeCap = Math.round(Number(capInput))

    if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 10) {
      setBanner({
        type: "error",
        text: "Persentase fee tarik saldo harus diisi antara 0% sampai 10%.",
      })
      return
    }

    if (!Number.isFinite(maxFeeCap) || maxFeeCap < 0) {
      setBanner({
        type: "error",
        text: "Batas maksimal fee (cap) harus minimal Rp 0.",
      })
      return
    }

    startSaving(async () => {
      const res = await saveWithdrawalFeeConfig({
        feePercent,
        maxFeeCap,
      })

      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error || "Gagal menyimpan pengaturan fee tarik saldo.",
        })
        return
      }

      setPercentInput(String(Math.round(feePercent * 100) / 100))
      setCapInput(String(maxFeeCap))
      setBanner({
        type: "success",
        text: `Fee tarik saldo berhasil diatur ke ${Math.round(feePercent * 100) / 100}%${maxFeeCap > 0 ? ` (maks. ${formatRupiah(maxFeeCap)})` : " (tanpa batas maksimal)"
          }.`,
      })
      router.refresh()
    })
  }

  return (
    <Card className="shadow-xs">
      <CardHeader className="border-b border-border/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Coins className="h-5 w-5 text-emerald-600" />
              Pengaturan Fee Tarik Saldo Pemilik Kost (Withdrawal Fee)
            </CardTitle>
            <CardDescription className="mt-1">
              Potongan ringan saat pemilik kost mencairkan saldo dari Payment Gateway ke rekening bank pribadinya.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <form onSubmit={handleSave}>
        <CardContent className="space-y-6 pt-6">
          {banner && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-xl border p-3.5 text-sm",
                banner.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                  : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
              )}
            >
              {banner.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Persentase Fee */}
            <div className="space-y-2.5 rounded-xl border bg-muted/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="withdrawalFeePercent"
                  className="text-sm font-semibold flex items-center gap-1.5"
                >
                  <Percent className="h-4 w-4 text-emerald-600" />
                  <span>Persentase Fee Tarik Saldo (%)</span>
                </Label>
                <Badge variant="secondary" className="font-mono text-xs">
                  {safePercent}%
                </Badge>
              </div>

              <Input
                id="withdrawalFeePercent"
                type="number"
                step="0.05"
                min={0}
                max={10}
                value={percentInput}
                onChange={(e) => setPercentInput(e.target.value)}
                className="h-10 font-semibold"
                required
              />

              <div className="flex flex-wrap gap-1.5">
                {PERCENT_PRESETS.map((preset) => {
                  const isActive = Math.abs(safePercent - preset.value) < 0.001
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setPercentInput(String(preset.value))}
                      className={cn(
                        "rounded-md border px-2 py-1 text-[11px] transition-colors",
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
              <p className="text-[11px] text-muted-foreground">
                Rentang yang diizinkan: 0% s/d 10% dari nominal penarikan.
              </p>
            </div>

            {/* Batas Maksimal Fee (Cap) */}
            <div className="space-y-2.5 rounded-xl border bg-muted/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="withdrawalFeeCap"
                  className="text-sm font-semibold flex items-center gap-1.5"
                >
                  <Coins className="h-4 w-4 text-emerald-600" />
                  <span>Batas Maksimal Fee / Cap (Rp)</span>
                </Label>
                <Badge variant="secondary" className="font-mono text-xs">
                  {safeCap === 0 ? "Tanpa Cap" : formatRupiah(safeCap)}
                </Badge>
              </div>

              <Input
                id="withdrawalFeeCap"
                type="number"
                min={0}
                step={1000}
                value={capInput}
                onChange={(e) => setCapInput(e.target.value)}
                className="h-10 font-semibold"
                required
              />

              <div className="flex flex-wrap gap-1.5">
                {CAP_PRESETS.map((preset) => {
                  const isActive = safeCap === preset.value
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setCapInput(String(preset.value))}
                      className={cn(
                        "rounded-md border px-2 py-1 text-[11px] transition-colors",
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
              <p className="text-[11px] text-muted-foreground">
                Isi <strong>0</strong> jika ingin tanpa batas maksimal per penarikan.
              </p>
            </div>
          </div>

          {/* Tabel Simulasi Real-Time */}
          <div className="rounded-xl border overflow-hidden">
            <div className="bg-muted/40 px-4 py-2.5 border-b flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Simulasi Perhitungan Real-Time Penarikan Pemilik Kost
              </span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                {safePercent}%{safeCap > 0 ? ` (Cap ${formatRupiah(safeCap)})` : ""}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/20 text-muted-foreground">
                    <th className="text-left font-semibold px-4 py-2.5">Nominal Tarik Saldo</th>
                    <th className="text-left font-semibold px-4 py-2.5">Potongan Fee Platform</th>
                    <th className="text-right font-semibold px-4 py-2.5">Dana Bersih Diterima Pemilik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {SIMULATION_AMOUNTS.map((sample) => {
                    const sim = calculateWithdrawalFee(sample, previewConfig)
                    return (
                      <tr key={sample} className="hover:bg-muted/10">
                        <td className="px-4 py-2.5 font-medium">{formatRupiah(sim.grossAmount)}</td>
                        <td className="px-4 py-2.5 text-amber-700 dark:text-amber-400 font-medium">
                          - {formatRupiah(sim.feeAmount)}
                          {sim.isCapped && (
                            <span className="ml-1.5 text-[10px] rounded bg-amber-500/15 px-1.5 py-0.5">
                              Maks. Cap
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(sim.netAmount)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Catatan Info Gratis Admin Penghuni */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-3.5 text-xs text-muted-foreground">
            <Info className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-foreground">Penghuni tetap bebas biaya admin (Rp 0)</strong> saat membayar sewa maupun DP via Payment Gateway. Fee ringan di atas hanya dikenakan ketika pemilik kost menarik saldo ke rekening banknya (potong saldo untuk bayar paket langganan SaaS tetap Rp 0).
            </p>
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
              "Simpan Pengaturan Fee Tarik Saldo"
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
