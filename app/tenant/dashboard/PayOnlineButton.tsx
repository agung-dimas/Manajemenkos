"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { CreditCard, Loader2, ArrowUpRight, Calendar, Check } from "lucide-react"
import {
  createMidtransPaymentCheckout,
  confirmMidtransPaymentAction,
} from "@/src/actions/midtrans.action"
import {
  loadMidtransSnapScript,
  MidtransSimulationModal,
} from "@/src/components/payment/midtrans-snap-helper"
import { MonthStepper } from "@/components/ui/month-stepper"

interface PayOnlineButtonProps {
  paymentId: string
  amount: number
  monthlyPrice?: number
  initialMonths?: number
  allowCustomMonths?: boolean
  className?: string
}

export function PayOnlineButton({
  paymentId,
  amount,
  monthlyPrice,
  initialMonths = 1,
  allowCustomMonths = false,
  className,
}: PayOnlineButtonProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [selectedMonths, setSelectedMonths] = useState<number>(initialMonths || 1)
  const [simOrderId, setSimOrderId] = useState<string | null>(null)

  const effectivePrice = monthlyPrice || amount
  const displayAmount = allowCustomMonths
    ? effectivePrice * selectedMonths
    : amount

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)
  }

  const handlePay = async () => {
    setIsLoading(true)
    try {
      const res = await createMidtransPaymentCheckout(
        paymentId,
        allowCustomMonths ? selectedMonths : undefined
      )

      if (!res.success) {
        alert(res.error || "Gagal membuka halaman pembayaran Midtrans.")
        return
      }

      // Jika berjalan dalam mode simulasi (MIDTRANS_SERVER_KEY belum diisi di .env)
      if (res.isSimulation && res.orderId) {
        setSimOrderId(res.orderId)
        return
      }

      // Jika menggunakan Midtrans Snap JS Pop-up (token + clientKey tersedia)
      if (res.token && res.clientKey) {
        const scriptReady = await loadMidtransSnapScript(
          res.clientKey,
          Boolean(res.isProduction)
        )
        if (scriptReady && window.snap) {
          window.snap.pay(res.token, {
            onSuccess: async (result: any) => {
              await confirmMidtransPaymentAction(
                paymentId,
                result?.order_id || res.orderId || "",
                result?.payment_type
              )
              router.refresh()
            },
            onPending: () => {
              router.refresh()
            },
            onError: (err: any) => {
              console.error("[Midtrans Snap Error]", err)
              alert("Pembayaran Midtrans gagal diproses. Silakan coba kembali.")
            },
          })
          return
        }
      }

      // Fallback redirect ke halaman Midtrans Snap VTWeb jika clientKey tidak disetel
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl
        return
      }
    } catch (err: any) {
      alert(err.message || "Terjadi kesalahan saat memproses pembayaran Midtrans.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfirmSimulation = async (methodType: string) => {
    if (!simOrderId) return
    const res = await confirmMidtransPaymentAction(paymentId, simOrderId, methodType)
    if (res.success) {
      setSimOrderId(null)
      router.refresh()
    } else {
      alert(res.error || "Gagal memverifikasi pembayaran.")
    }
  }

  return (
    <div className="space-y-3 w-full">
      {allowCustomMonths && (
        <div className="p-3 rounded-lg border bg-background/80 dark:bg-zinc-900/60 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-primary" /> Pilih Durasi Pembayaran Sewa
            </span>
            <span className="text-[11px] text-muted-foreground">
              Tarif {formatRupiah(effectivePrice)}/bln
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t">
            <MonthStepper
              value={selectedMonths}
              onChange={setSelectedMonths}
              min={1}
              max={12}
            />
            <div className="text-left sm:text-right">
              <span className="text-[11px] text-muted-foreground block">Total Tagihan Baru:</span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatRupiah(displayAmount)}
              </span>
            </div>
          </div>
        </div>
      )}

      <Button
        type="button"
        onClick={handlePay}
        disabled={isLoading}
        className={`w-full gap-2 font-semibold shadow-md bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white ${className || ""}`}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Menghubungkan ke Midtrans...</span>
          </>
        ) : (
          <>
            <CreditCard className="h-4 w-4" />
            <span>
              Bayar Online via Midtrans ({formatRupiah(displayAmount)})
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
          </>
        )}
      </Button>

      <p className="text-[11px] text-center text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center justify-center gap-1 w-full">
        <Check className="h-3.5 w-3.5" />
        <span>Bebas biaya admin (Rp 0) untuk penghuni</span>
      </p>

      <MidtransSimulationModal
        open={Boolean(simOrderId)}
        onClose={() => setSimOrderId(null)}
        orderId={simOrderId || ""}
        amount={displayAmount}
        itemName={`Tagihan Sewa Kamar (${selectedMonths} Bulan)`}
        onConfirmSuccess={handleConfirmSimulation}
      />
    </div>
  )
}
