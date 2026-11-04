"use client"

import { useRef, useState, useTransition } from "react"
import { Upload, Loader2, FileCheck2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { submitManualPayment } from "@/src/actions/pembayaran.action"

interface ManualPaymentFormProps {
  paymentId: string
  hasProof: boolean
}

export function ManualPaymentForm({ paymentId, hasProof }: ManualPaymentFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setMessage(null)
    startTransition(async () => {
      const result = await submitManualPayment(formData)
      setError(!result.success)
      setMessage(result.success ? "Bukti berhasil dikirim dan menunggu verifikasi pengelola." : result.error || "Bukti gagal dikirim.")
      if (result.success) formRef.current?.reset()
    })
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-3 dark:border-amber-800 dark:bg-amber-950/20">
      <input type="hidden" name="paymentId" value={paymentId} />
      <div className="flex items-start gap-2">
        <Upload className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Bayar manual</p>
            <p className="text-[11px] text-muted-foreground">
              Transfer ke rekening kost, lalu kirim bukti JPG, PNG, WEBP, atau PDF maksimal 5 MB.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input name="proofFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required={!hasProof} className="h-9 bg-background text-xs" />
            <Button type="submit" size="sm" disabled={isPending} className="shrink-0 gap-1.5">
              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCheck2 className="h-3.5 w-3.5" />}
              {isPending ? "Mengirim..." : hasProof ? "Kirim Ulang" : "Kirim Bukti"}
            </Button>
          </div>
          {message && <p className={`text-[11px] ${error ? "text-red-600" : "text-emerald-700"}`}>{message}</p>}
        </div>
      </div>
    </form>
  )
}
