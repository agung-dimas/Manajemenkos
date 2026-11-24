"use client"

import { useState, useTransition } from "react"
import { requestWithdrawal, updateWithdrawalStatus } from "@/src/actions/pencairan.action"
import {
  calculateWithdrawalFee,
  type WithdrawalFeeConfig,
} from "@/src/lib/withdrawal-fee"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Wallet,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  AlertCircle,
  Banknote,
  ShieldCheck,
  ExternalLink,
} from "lucide-react"

interface WithdrawalClientProps {
  availableBalance: number
  withdrawalFeeConfig: WithdrawalFeeConfig
  defaultBankName: string
  defaultAccountNumber: string
  defaultAccountHolder: string
  withdrawals: any[]
  allPlatformWithdrawals: any[]
  isSuperAdmin: boolean
}

export function WithdrawalClient({
  availableBalance,
  withdrawalFeeConfig,
  defaultBankName,
  defaultAccountNumber,
  defaultAccountHolder,
  withdrawals,
  allPlatformWithdrawals,
  isSuperAdmin,
}: WithdrawalClientProps) {
  const [amount, setAmount] = useState<string>(availableBalance > 0 ? String(availableBalance) : "")
  const [bankName, setBankName] = useState(defaultBankName)
  const [accountNumber, setAccountNumber] = useState(defaultAccountNumber)
  const [accountHolder, setAccountHolder] = useState(defaultAccountHolder)
  const [notes, setNotes] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0)

  const parsedInputAmount = Math.max(0, Number(amount) || 0)
  const feePreview = calculateWithdrawalFee(parsedInputAmount, withdrawalFeeConfig)

  const resolveNetAmount = (item: { amount: number; feeAmount?: number; netAmount?: number }) =>
    item.netAmount && item.netAmount > 0
      ? item.netAmount
      : (item.feeAmount || 0) > 0
      ? Math.max(0, item.amount - (item.feeAmount || 0))
      : item.amount

  const handleWithdrawSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const formData = new FormData()
    formData.set("amount", amount)
    formData.set("bankName", bankName)
    formData.set("accountNumber", accountNumber)
    formData.set("accountHolder", accountHolder)
    formData.set("notes", notes)

    startTransition(async () => {
      const res = await requestWithdrawal(formData)
      if (res?.error) {
        setError(res.error)
      } else {
        setSuccess("Pengajuan pencairan dana berhasil dikirim! Dana akan segera ditransfer ke rekening Anda.")
        setAmount("")
        setNotes("")
      }
    })
  }

  const handleStatusChange = (id: string, status: "SELESAI" | "DITOLAK") => {
    startTransition(async () => {
      const res = await updateWithdrawalStatus(id, status)
      if (res?.error) {
        alert(res.error)
      }
    })
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Tarik Dana */}
        <Card className="lg:col-span-5 border-emerald-500/20 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Wallet className="h-5 w-5 text-emerald-600" />
              Ajukan Pencairan Dana (Withdraw)
            </CardTitle>
            <CardDescription>
              Cairkan saldo pembayaran sewa dari Payment Gateway ke rekening bank pribadi Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleWithdrawSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50 flex items-center justify-between">
                <div>
                  <span className="text-xs text-muted-foreground block">Saldo Tersedia</span>
                  <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatRupiah(availableBalance)}
                  </span>
                </div>
                {availableBalance > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAmount(String(availableBalance))}
                    className="h-8 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                  >
                    Tarik Semua
                  </Button>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wd-amount">Nominal Pencairan (Rp) *</Label>
                <Input
                  id="wd-amount"
                  type="number"
                  min={withdrawalFeeConfig.minWithdrawalAmount}
                  max={availableBalance > 0 ? availableBalance : undefined}
                  placeholder="Contoh: 1500000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  disabled={isPending || availableBalance <= 0}
                />
              </div>

              {/* Kotak Rincian Live Fee Tarik Saldo */}
              <div className="rounded-xl border bg-muted/40 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Nominal Diajukan (Potong Saldo)</span>
                  <span className="font-semibold">{formatRupiah(feePreview.grossAmount)}</span>
                </div>
                <div className="flex justify-between text-amber-700 dark:text-amber-400">
                  <span className="flex items-center gap-1.5">
                    <span>Fee Tarik Saldo ({withdrawalFeeConfig.feePercent}%)</span>
                    {feePreview.isCapped && (
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-amber-400 text-amber-700 dark:text-amber-300">
                        Maks. Cap
                      </Badge>
                    )}
                  </span>
                  <span className="font-semibold">- {formatRupiah(feePreview.feeAmount)}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t font-bold text-sm">
                  <span>Dana Bersih Diterima di Rekening</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {formatRupiah(feePreview.netAmount)}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground pt-1">
                  Penghuni bebas biaya admin (Rp 0) saat membayar via Payment Gateway.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wd-bank">Nama Bank Tujuan *</Label>
                <Input
                  id="wd-bank"
                  placeholder="Contoh: Bank Central Asia (BCA)"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  required
                  disabled={isPending}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wd-acc-num">Nomor Rekening *</Label>
                  <Input
                    id="wd-acc-num"
                    placeholder="Contoh: 8001298453"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    required
                    disabled={isPending}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wd-acc-holder">Atas Nama Rekening *</Label>
                  <Input
                    id="wd-acc-holder"
                    placeholder="Nama pemilik rekening"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    required
                    disabled={isPending}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wd-notes">Catatan Pencairan (Opsional)</Label>
                <Input
                  id="wd-notes"
                  placeholder="Contoh: Pencairan uang sewa bulan ini"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={isPending}
                />
              </div>

              <Button
                type="submit"
                disabled={isPending || availableBalance <= 0}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memproses Pengajuan...</span>
                  </>
                ) : (
                  <>
                    <ArrowUpRight className="h-4 w-4" />
                    <span>Tarik Dana ke Rekening Kost</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Riwayat Pencairan Kost Ini */}
        <Card className="lg:col-span-7 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Banknote className="h-5 w-5 text-primary" />
              Riwayat Pencairan Dana Kost Anda
            </CardTitle>
            <CardDescription>
              Daftar pengajuan transfer saldo dari Payment Gateway ke rekening bank kost Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {withdrawals.length === 0 ? (
              <div className="p-8 text-center border border-dashed rounded-xl text-muted-foreground space-y-2">
                <Wallet className="h-8 w-8 mx-auto opacity-40" />
                <p className="text-sm font-medium">Belum ada riwayat penarikan dana.</p>
                <p className="text-xs">
                  Setiap pembayaran online penghuni yang masuk ke Payment Gateway dapat Anda cairkan kapan saja melalui formulir di samping.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {withdrawals.map((w) => {
                  const netReceived = resolveNetAmount(w)
                  const feeDeducted = w.feeAmount || 0
                  return (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl border border-border/80 bg-card hover:bg-muted/20 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-base text-foreground">
                          {formatRupiah(netReceived)}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {feeDeducted > 0
                            ? `(Tarik: ${formatRupiah(w.amount)} • Fee ${w.feePercent || 0}%: -${formatRupiah(feeDeducted)})`
                            : "(Diterima Bersih)"}
                        </span>
                        <Badge
                          variant={
                            w.status === "SELESAI"
                              ? "default"
                              : w.status === "DITOLAK"
                                ? "destructive"
                                : "secondary"
                          }
                          className={
                            w.status === "SELESAI"
                              ? "bg-emerald-600 text-white"
                              : w.status === "DIPROSES"
                                ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-300"
                                : w.status === "PENDING"
                                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300"
                                  : ""
                          }
                        >
                          {w.status === "SELESAI" ? (
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Ditransfer
                            </span>
                          ) : w.status === "DITOLAK" ? (
                            <span className="flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> Ditolak
                            </span>
                          ) : w.status === "DIPROSES" ? (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" /> Sedang Diproses Transfer
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" /> Menunggu Transfer
                            </span>
                          )}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Tujuan: <strong>{w.bankName}</strong> — {w.accountNumber} a.n. {w.accountHolder}
                      </p>
                      {w.notes && (
                        <p className="text-xs text-muted-foreground italic whitespace-pre-line">
                          Catatan: {w.notes}
                        </p>
                      )}
                      {w.proofUrl && (
                        <div>
                          <a
                            href={w.proofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Lihat Bukti Transfer
                          </a>
                        </div>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        Diajukan: {new Date(w.requestedAt).toLocaleString("id-ID")}
                        {w.processedAt && ` • Diselesaikan: ${new Date(w.processedAt).toLocaleString("id-ID")}`}
                      </p>
                    </div>

                    {isSuperAdmin && (w.status === "PENDING" || w.status === "DIPROSES") && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleStatusChange(w.id, "SELESAI")}
                          className="h-8 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          title="Konfirmasi Dana Telah Ditransfer oleh Platform"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Tandai Sudah Cair
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => handleStatusChange(w.id, "DITOLAK")}
                          className="h-8 text-xs text-red-600 hover:bg-red-50"
                        >
                          Batalkan
                        </Button>
                      </div>
                    )}
                  </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Panel Super Admin Platform (Muncul jika ada pengajuan dari kost-kost mitra di seluruh platform) */}
      {isSuperAdmin && allPlatformWithdrawals.length > 0 && (
        <Card className="border-indigo-500/30 shadow-sm">
          <CardHeader className="bg-indigo-50/40 dark:bg-indigo-950/20 border-b">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Panel Admin Platform: Semua Pengajuan Pencairan Mitra Kost
            </CardTitle>
            <CardDescription>
              Kelola dan setujui pencairan saldo Payment Gateway dari seluruh pemilik kost yang terdaftar di platform.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {allPlatformWithdrawals.map((item) => {
                const netTransfer = resolveNetAmount(item)
                const feeAmt = item.feeAmount || 0
                return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="gap-1 font-semibold">
                        <Building2 className="h-3 w-3 text-emerald-600" />
                        {item.kost?.name}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Pengelola: {item.kost?.owner?.name} ({item.kost?.owner?.email})
                      </span>
                    </div>
                    <div className="text-base font-bold text-foreground">
                      Transfer: {formatRupiah(netTransfer)} → {item.bankName} ({item.accountNumber} a.n. {item.accountHolder})
                    </div>
                    {feeAmt > 0 && (
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                        Tarik Saldo: {formatRupiah(item.amount)} • Fee Platform ({item.feePercent || 0}%): +{formatRupiah(feeAmt)}
                      </div>
                    )}
                    <div className="text-[11px] text-muted-foreground">
                      Status: <strong>{item.status}</strong> • Diajukan: {new Date(item.requestedAt).toLocaleString("id-ID")}
                    </div>
                    {item.notes && (
                      <div className="text-xs text-muted-foreground whitespace-pre-line">
                        Catatan: {item.notes}
                      </div>
                    )}
                    {item.proofUrl && (
                      <div>
                        <a
                          href={item.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Lihat Bukti Transfer
                        </a>
                      </div>
                    )}
                  </div>

                  {(item.status === "PENDING" || item.status === "DIPROSES") && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleStatusChange(item.id, "SELESAI")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs"
                      >
                        Setujui & Transfer
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleStatusChange(item.id, "DITOLAK")}
                        className="h-8 text-xs text-red-600 border-red-200"
                      >
                        Tolak
                      </Button>
                    </div>
                  )}
                </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

