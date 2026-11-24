"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Building2,
  X,
} from "lucide-react"

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: (result: any) => void
          onPending?: (result: any) => void
          onError?: (result: any) => void
          onClose?: () => void
        }
      ) => void
    }
  }
}

/**
 * Memuat script Midtrans Snap (snap.js) secara dinamis di browser
 */
export function loadMidtransSnapScript(
  clientKey: string,
  isProduction: boolean = false
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false)
    if (window.snap) return resolve(true)

    const existingScript = document.getElementById("midtrans-snap-script")
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(Boolean(window.snap)))
      return
    }

    const script = document.createElement("script")
    script.id = "midtrans-snap-script"
    script.src = isProduction
      ? "https://app.midtrans.com/snap/snap.js"
      : "https://app.sandbox.midtrans.com/snap/snap.js"
    script.setAttribute("data-client-key", clientKey)
    script.async = true
    script.onload = () => resolve(Boolean(window.snap))
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

interface MidtransSimulationModalProps {
  open: boolean
  onClose: () => void
  orderId: string
  amount: number
  itemName: string
  onConfirmSuccess: (methodType: string) => Promise<void>
}

const SIMULATED_METHODS = [
  { id: "qris", label: "QRIS (GoPay, OVO, DANA, ShopeePay, m-Banking)", icon: QrCode },
  { id: "bca_va", label: "BCA Virtual Account", icon: Building2 },
  { id: "bni_va", label: "BNI Virtual Account", icon: Building2 },
  { id: "bri_va", label: "BRI Virtual Account", icon: Building2 },
  { id: "mandiri_bill", label: "Mandiri Bill Payment", icon: Building2 },
  { id: "gopay", label: "GoPay / ShopeePay Instant", icon: Smartphone },
]

export function MidtransSimulationModal({
  open,
  onClose,
  orderId,
  amount,
  itemName,
  onConfirmSuccess,
}: MidtransSimulationModalProps) {
  const [selectedMethod, setSelectedMethod] = useState("qris")
  const [isProcessing, setIsProcessing] = useState(false)

  if (!open || typeof document === "undefined") return null

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)

  const handleComplete = async () => {
    setIsProcessing(true)
    try {
      await onConfirmSuccess(selectedMethod)
    } finally {
      setIsProcessing(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden border border-border bg-card shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header ala Midtrans Snap */}
        <div className="bg-gradient-to-r from-sky-900 via-blue-900 to-indigo-950 p-5 text-white">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-sky-300" />
              <span className="font-extrabold tracking-tight text-sm">
                MIDTRANS SNAP CHECKOUT
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge className="bg-amber-400 text-amber-950 hover:bg-amber-400 text-[10px] font-bold">
                SANDBOX SIMULASI
              </Badge>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1 text-white/80 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-white/15 flex items-baseline justify-between">
            <div>
              <p className="text-[11px] text-sky-200">{itemName}</p>
              <p className="text-[10px] text-sky-300/80 font-mono">Order ID: {orderId}</p>
            </div>
            <p className="text-xl font-extrabold text-white">{formatRupiah(amount)}</p>
          </div>
        </div>

        {/* Body Pilihan Metode Pembayaran */}
        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Pilih Metode Pembayaran Midtrans:
            </p>
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {SIMULATED_METHODS.map((m) => {
                const active = selectedMethod === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMethod(m.id)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                      active
                        ? "border-sky-600 bg-sky-50/70 dark:bg-sky-950/40 font-semibold text-foreground"
                        : "border-border hover:bg-muted/50 text-muted-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <m.icon className={`h-4 w-4 shrink-0 ${active ? "text-sky-600" : ""}`} />
                      <span>{m.label}</span>
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 text-sky-600 shrink-0" />}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>Info Mode Simulasi:</strong> Isi <code>MIDTRANS_SERVER_KEY</code> &{" "}
            <code>NEXT_PUBLIC_MIDTRANS_CLIENT_KEY</code> di file <code>.env</code> untuk menampilkan pop-up Midtrans Snap asli.
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isProcessing}>
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleComplete}
              disabled={isProcessing}
              className="bg-sky-600 hover:bg-sky-700 text-white font-semibold gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi Pembayaran...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Bayar Sekarang ({formatRupiah(amount)})
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
