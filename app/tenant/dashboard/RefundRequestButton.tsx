"use client"

import { useState, useTransition } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { RotateCcw, Loader2, X, AlertCircle, CheckCircle2 } from "lucide-react"
import { requestBookingRefund } from "@/src/actions/booking.action"
import {
  RESERVATION_GUARANTEE_AMOUNT,
  calculateGuaranteeCancellationRefund,
  evaluateReservationFundStatus,
} from "@/src/lib/booking-policy"

interface RefundRequestButtonProps {
  paymentId: string
  paidAmount: number
  guaranteeAmount?: number
  joinDate?: string
  refundStatus?: string | null
  refundAmount?: number
  refundReason?: string | null
}

export function RefundRequestButton({
  paymentId,
  paidAmount,
  guaranteeAmount = RESERVATION_GUARANTEE_AMOUNT,
  joinDate,
  refundStatus,
  refundAmount = 0,
  refundReason,
}: RefundRequestButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [bankName, setBankName] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [accountHolder, setAccountHolder] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)

  if (refundStatus === "REQUESTED") {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-xs space-y-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Menunggu Verifikasi &amp; Transfer Refund oleh Super Admin
          </span>
          <Badge className="bg-amber-600 text-white border-0 text-[10px]">
            Estimasi Refund: {formatRupiah(refundAmount)}
          </Badge>
        </div>
        {refundReason && <p className="text-muted-foreground">{refundReason}</p>}
      </div>
    )
  }

  if (refundStatus === "APPROVED") {
    return (
      <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>
          Pembatalan reservasi disetujui &amp; dana refund sebesar{" "}
          <strong>{formatRupiah(refundAmount)}</strong> telah ditransfer oleh Super Admin Platform.
        </span>
      </div>
    )
  }

  if (refundStatus === "REJECTED") {
    return (
      <div className="rounded-xl border border-rose-300 bg-rose-50/70 dark:bg-rose-950/30 p-3 text-xs flex items-center gap-2 text-rose-800 dark:text-rose-300">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>Pengajuan pembatalan/refund ditolak oleh Super Admin sesuai ketentuan sewa.</span>
      </div>
    )
  }

  const refundPreview = joinDate
    ? calculateGuaranteeCancellationRefund({
        paidAmount,
        guaranteeAmount,
        joinDate,
      })
    : null

  const fundStatus = joinDate
    ? evaluateReservationFundStatus({
        isPromotionBooking: true,
        joinDate,
        refundStatus,
      })
    : null

  if (fundStatus && !fundStatus.canTenantCancel && !refundStatus) {
    return (
      <div className="rounded-xl border bg-muted/30 p-3 text-xs text-muted-foreground">
        Masa pengajuan pembatalan reservasi telah berakhir (melewati H+1 tanggal mulai kos) karena pembayaran sewa telah diteruskan ke saldo pengelola kost.
      </div>
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await requestBookingRefund(paymentId, reason, {
        bankName,
        accountNumber,
        accountHolder,
      })
      if (!res.success) {
        setError(res.error || "Gagal mengajukan refund.")
        return
      }
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="w-full text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30 gap-1.5"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Ajukan Pembatalan Sewa / Refund
      </Button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-card border border-border shadow-2xl p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-base text-foreground">
                    Ajukan Pembatalan Reservasi &amp; Refund
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Dana telah dibayar: <strong>{formatRupiah(paidAmount)}</strong> • Refund diproses oleh Super Admin
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {refundPreview && (
                <div className="rounded-xl border bg-muted/40 p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Dana Telah Dibayar</span>
                    <span className="font-semibold">{formatRupiah(paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Biaya Sewa (Kembali 100% Utuh)</span>
                    <span className="font-semibold">{formatRupiah(refundPreview.rentPaid)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600 dark:text-rose-400">
                    <span>
                      Potongan Jaminan ({refundPreview.penaltyPercent}% dari{" "}
                      {formatRupiah(refundPreview.effectiveGuarantee)})
                    </span>
                    <span className="font-semibold">
                      - {formatRupiah(refundPreview.penaltyAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t font-bold text-sm">
                    <span>Estimasi Total Dana Kembali</span>
                    <span className="text-emerald-600">
                      {formatRupiah(refundPreview.totalRefundAmount)}
                    </span>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 dark:bg-amber-950/25 p-3 text-[11px] space-y-1 text-muted-foreground">
                <p className="font-bold text-foreground">
                  Ketentuan Potongan Pembatalan (Hanya dari Jaminan {formatRupiah(RESERVATION_GUARANTEE_AMOUNT)}):
                </p>
                <p>• Biaya sewa (DP 30% maupun Full 100%) <strong>dikembalikan 100% utuh</strong>.</p>
                <p>• Pembatalan ≥ H-7 sebelum masuk: Potong <strong>50% jaminan (Rp 50.000)</strong>.</p>
                <p>• Pembatalan H-3 s/d H-6 sebelum masuk: Potong <strong>75% jaminan (Rp 75.000)</strong>.</p>
                <p>• Pembatalan &lt; H-3 / setelah tanggal masuk: Potong <strong>100% jaminan (Rp 100.000 hangus)</strong>.</p>
              </div>

              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Bank / E-Wallet Tujuan Refund *</Label>
                  <Input
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Contoh: BCA / Mandiri / BRI / DANA / OVO"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">No. Rekening / E-Wallet *</Label>
                    <Input
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="Contoh: 8001234567"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Atas Nama Penerima *</Label>
                    <Input
                      required
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder="Nama pemilik rekening"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Alasan Pembatalan / Refund *</Label>
                  <Textarea
                    required
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Jelaskan alasan pembatalan sewa kamar Anda (minimal 10 karakter)..."
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPending}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-semibold gap-1.5"
                  >
                    {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Kirim ke Super Admin
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
