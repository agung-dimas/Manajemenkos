"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  AlertCircle,
  Banknote,
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Landmark,
  Loader2,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from "lucide-react"
import {
  processRefundWithProofBySuperAdmin,
  uploadRefundProofBySuperAdmin,
} from "@/src/actions/booking.action"
import { cn } from "@/lib/utils"

export interface SuperAdminReservationRefundItem {
  id: string
  invoiceNumber: string
  bookingType: "DP" | "FULL"
  status: string
  amount: number
  paidAmount: number
  guaranteeAmount: number
  platformFee: number
  ownerNetAmount: number
  periodLabel: string
  method: string
  paymentDate: string | null
  createdAt: string
  kostName: string
  kostCity: string
  ownerName: string
  roomNumber: string
  tenantName: string
  tenantEmail: string | null
  tenantPhone: string
  tenantNik: string
  joinDate: string
  refundStatus: string | null
  refundReason: string | null
  refundAmount: number
  refundBankName: string | null
  refundAccountNumber: string | null
  refundAccountHolder: string | null
  refundProcessedAt: string | null
  refundProofUrl?: string | null
  refundAdminNote?: string | null
}

type ActiveTab = "REFUND_REQUESTS" | "ALL_RESERVATIONS"

function formatRupiah(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0)
}

function formatDateId(iso: string | null) {
  if (!iso) return "-"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "-"
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  })
}

export function RefundsManagerClient({
  items,
}: {
  items: SuperAdminReservationRefundItem[]
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [activeTab, setActiveTab] = useState<ActiveTab>("REFUND_REQUESTS")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "REQUESTED" | "APPROVED" | "REJECTED"
  >("ALL")
  const [banner, setBanner] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  const [confirmModal, setConfirmModal] = useState<{
    item: SuperAdminReservationRefundItem
    decision: "APPROVED" | "REJECTED"
  } | null>(null)
  const [adminNote, setAdminNote] = useState("")
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [uploadOnlyTarget, setUploadOnlyTarget] =
    useState<SuperAdminReservationRefundItem | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const copyText = (key: string, text: string) => {
    if (!text) return
    navigator.clipboard?.writeText(text).catch(() => null)
    setCopiedKey(key)
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev))
    }, 1800)
  }

  useEffect(() => {
    setMounted(true)
  }, [])

  const refundItems = useMemo(
    () => items.filter((i) => Boolean(i.refundStatus)),
    [items]
  )

  const pendingRefunds = useMemo(
    () => refundItems.filter((i) => i.refundStatus === "REQUESTED"),
    [refundItems]
  )
  const approvedRefunds = useMemo(
    () => refundItems.filter((i) => i.refundStatus === "APPROVED"),
    [refundItems]
  )

  const pendingRefundTotal = useMemo(
    () => pendingRefunds.reduce((sum, i) => sum + i.refundAmount, 0),
    [pendingRefunds]
  )
  const approvedRefundTotal = useMemo(
    () => approvedRefunds.reduce((sum, i) => sum + i.refundAmount, 0),
    [approvedRefunds]
  )
  const totalGuaranteePenaltyRetained = useMemo(
    () =>
      approvedRefunds.reduce(
        (sum, i) => sum + Math.max(0, i.paidAmount - i.refundAmount),
        0
      ),
    [approvedRefunds]
  )

  const filteredRefundItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return refundItems.filter((i) => {
      if (statusFilter !== "ALL" && i.refundStatus !== statusFilter)
        return false
      if (!q) return true
      return (
        i.tenantName.toLowerCase().includes(q) ||
        i.tenantNik.toLowerCase().includes(q) ||
        i.kostName.toLowerCase().includes(q) ||
        i.roomNumber.toLowerCase().includes(q) ||
        i.invoiceNumber.toLowerCase().includes(q) ||
        (i.refundAccountNumber || "").toLowerCase().includes(q)
      )
    })
  }, [refundItems, search, statusFilter])

  const filteredAllReservations = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((i) => {
      if (!q) return true
      return (
        i.tenantName.toLowerCase().includes(q) ||
        i.kostName.toLowerCase().includes(q) ||
        i.roomNumber.toLowerCase().includes(q) ||
        i.invoiceNumber.toLowerCase().includes(q)
      )
    })
  }, [items, search])

  const handleConfirmDecision = () => {
    if (!confirmModal) return
    setBanner(null)

    const fd = new FormData()
    fd.set("paymentId", confirmModal.item.id)
    fd.set("decision", confirmModal.decision)
    if (adminNote.trim()) fd.set("adminNote", adminNote.trim())
    if (proofFile) fd.set("proofFile", proofFile)

    startTransition(async () => {
      const res = await processRefundWithProofBySuperAdmin(fd)
      setConfirmModal(null)
      setAdminNote("")
      setProofFile(null)

      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error || "Gagal memproses pengajuan refund.",
        })
        return
      }

      setBanner({
        type: "success",
        text:
          res.message ||
          "Status pengajuan pembatalan & refund berhasil diperbarui.",
      })
      router.refresh()
    })
  }

  const handleUploadProofOnly = () => {
    if (!uploadOnlyTarget || !proofFile) return
    setBanner(null)

    const fd = new FormData()
    fd.set("paymentId", uploadOnlyTarget.id)
    fd.set("proofFile", proofFile)
    if (adminNote.trim()) fd.set("adminNote", adminNote.trim())

    startTransition(async () => {
      const res = await uploadRefundProofBySuperAdmin(fd)
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error || "Gagal mengunggah bukti transfer refund.",
        })
        return
      }
      setUploadOnlyTarget(null)
      setProofFile(null)
      setAdminNote("")
      setBanner({
        type: "success",
        text: res.message || "Bukti transfer refund berhasil disimpan.",
      })
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      {/* 4 Kartu KPI */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card
          className={cn(
            "shadow-xs border-l-4",
            pendingRefunds.length > 0
              ? "border-l-amber-500"
              : "border-l-emerald-500"
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Menunggu Transfer Refund
            </CardTitle>
            <RotateCcw className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatRupiah(pendingRefundTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingRefunds.length} pengajuan menunggu eksekusi Super Admin
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Refund Selesai Ditransfer
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(approvedRefundTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {approvedRefunds.length} pembatalan telah dikembalikan ke penyewa
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Potongan Jaminan (Penalty)
            </CardTitle>
            <Banknote className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(totalGuaranteePenaltyRetained)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Potongan dari uang jaminan Rp 100.000 reservasi batal
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Reservasi Platform
            </CardTitle>
            <CalendarCheck className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{items.length} Reservasi</div>
            <p className="text-xs text-muted-foreground mt-1">
              Seluruh booking promosi dari kost mitra
            </p>
          </CardContent>
        </Card>
      </div>

      {banner && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border p-4 text-sm",
            banner.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300"
          )}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="rounded-full p-1 hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Tutup pesan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Switcher 2 Tab */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-2xl border bg-card p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab("REFUND_REQUESTS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "REFUND_REQUESTS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "REFUND_REQUESTS"
                  ? "bg-white/15 text-white"
                  : "bg-amber-500/10 text-amber-600"
              )}
            >
              <RotateCcw className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Pembatalan Reservasi &amp; Eksekusi Refund
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "REFUND_REQUESTS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Setujui pembatalan, kosongkan kamar &amp; konfirmasi transfer refund
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "REFUND_REQUESTS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {refundItems.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ALL_RESERVATIONS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "ALL_RESERVATIONS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "ALL_RESERVATIONS"
                  ? "bg-white/15 text-white"
                  : "bg-emerald-500/10 text-emerald-600"
              )}
            >
              <CalendarCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Pantauan Seluruh Reservasi Platform
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "ALL_RESERVATIONS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Monitoring seluruh reservasi kamar dari semua kost mitra
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "ALL_RESERVATIONS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {items.length}
          </Badge>
        </button>
      </div>

      {/* ======================================================= */}
      {/* TAB 1: PEMBATALAN RESERVASI & EKSEKUSI REFUND           */}
      {/* ======================================================= */}
      {activeTab === "REFUND_REQUESTS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <RotateCcw className="h-5 w-5 text-emerald-600" />
                  Antrean Pembatalan Reservasi &amp; Pencairan Refund ({filteredRefundItems.length})
                </CardTitle>
                <CardDescription>
                  Biaya sewa (DP 30% / Full 100%) dikembalikan 100% utuh ke rekening penyewa, sedangkan potongan hanya diambil dari uang jaminan Rp 100.000.
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama penyewa, nama kost, kamar, invoice, atau no. rekening..."
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter status pengajuan refund"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="flex h-9 w-full md:w-64 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="ALL">Semua Status Pembatalan</option>
                <option value="REQUESTED">Menunggu Refund (REQUESTED)</option>
                <option value="APPROVED">Selesai Ditransfer (APPROVED)</option>
                <option value="REJECTED">Ditolak (REJECTED)</option>
              </select>
            </div>
          </CardHeader>

          <CardContent>
            {filteredRefundItems.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500/40" />
                <p className="text-sm font-medium">
                  Belum ada pengajuan pembatalan reservasi
                </p>
                <p className="text-xs text-muted-foreground">
                  Pengajuan pembatalan sewa dari calon penyewa akan tampil di sini untuk diproses oleh Super Admin.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRefundItems.map((item) => {
                  const penaltyRetained = Math.max(
                    0,
                    item.paidAmount - item.refundAmount
                  )
                  const rentRefunded = Math.max(
                    0,
                    item.paidAmount - item.guaranteeAmount
                  )

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "rounded-xl border p-4 sm:p-5 space-y-4 bg-card transition-colors",
                        item.refundStatus === "REQUESTED" &&
                          "border-amber-400/70 bg-amber-50/20 dark:bg-amber-950/10"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className="font-semibold gap-1 border-emerald-500/40"
                          >
                            <Building2 className="h-3 w-3 text-emerald-600" />
                            {item.kostName} ({item.kostCity}) • Kamar{" "}
                            {item.roomNumber}
                          </Badge>
                          <span className="font-bold text-base text-foreground">
                            {item.tenantName}
                          </span>
                          <span className="text-xs font-mono text-muted-foreground">
                            ({item.invoiceNumber})
                          </span>
                        </div>

                        {item.refundStatus === "REQUESTED" ? (
                          <Badge className="bg-amber-500 text-white w-fit gap-1">
                            <Clock className="h-3 w-3" />
                            Menunggu Eksekusi Refund Super Admin
                          </Badge>
                        ) : item.refundStatus === "APPROVED" ? (
                          <Badge className="bg-emerald-600 text-white w-fit gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Refund Selesai Ditransfer
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="w-fit gap-1">
                            <XCircle className="h-3 w-3" />
                            Pembatalan Ditolak
                          </Badge>
                        )}
                      </div>

                      {/* Rincian Angka Refund & Rekening Tujuan */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl bg-muted/40 p-3 text-xs">
                          <div>
                            <span className="text-muted-foreground block">
                              Total Dibayar
                            </span>
                            <span className="font-bold text-sm">
                              {formatRupiah(item.paidAmount)}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">
                              Sewa Kembali 100%
                            </span>
                            <span className="font-bold text-sm text-emerald-600">
                              {formatRupiah(rentRefunded)}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">
                              Potongan Jaminan
                            </span>
                            <span className="font-bold text-sm text-amber-600">
                              - {formatRupiah(penaltyRetained)}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">
                              Wajib Transfer Refund
                            </span>
                            <span className="font-extrabold text-sm text-rose-600 dark:text-rose-400">
                              {formatRupiah(item.refundAmount)}
                            </span>
                          </div>
                        </div>

                        <div className="md:col-span-5 rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs space-y-1.5">
                          <span className="font-bold text-foreground flex items-center gap-1.5">
                            <Landmark className="h-3.5 w-3.5 text-emerald-600" />
                            Rekening / E-Wallet Tujuan Refund Penyewa:
                          </span>
                          {item.refundBankName ? (
                            <div className="space-y-1.5">
                              <p className="font-mono font-semibold text-foreground">
                                {item.refundBankName} - {item.refundAccountNumber}
                                <span className="block font-sans font-normal text-muted-foreground">
                                  a.n. <strong>{item.refundAccountHolder}</strong>
                                </span>
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.refundAccountNumber && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyText(
                                        `rek-${item.id}`,
                                        item.refundAccountNumber || ""
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium hover:bg-accent"
                                  >
                                    {copiedKey === `rek-${item.id}` ? (
                                      <Check className="h-3 w-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3 w-3 text-muted-foreground" />
                                    )}
                                    <span>
                                      {copiedKey === `rek-${item.id}`
                                        ? "Tersalin"
                                        : "Salin Rekening"}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(
                                      `nom-${item.id}`,
                                      String(Math.round(item.refundAmount))
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium hover:bg-accent"
                                >
                                  {copiedKey === `nom-${item.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3 text-muted-foreground" />
                                  )}
                                  <span>
                                    {copiedKey === `nom-${item.id}`
                                      ? "Tersalin"
                                      : "Salin Nominal"}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-muted-foreground italic">
                              Hubungi WA penyewa ({item.tenantPhone}) untuk konfirmasi rekening tujuan.
                            </p>
                          )}
                        </div>
                      </div>

                      {item.refundReason && (
                        <div className="rounded-lg border bg-muted/20 p-3 text-xs space-y-1">
                          <p className="font-semibold text-foreground">
                            Rincian Perhitungan &amp; Alasan Pembatalan Penyewa:
                          </p>
                          <p className="text-muted-foreground leading-relaxed">
                            {item.refundReason}
                          </p>
                        </div>
                      )}

                      {item.refundAdminNote && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-2.5 text-xs">
                          <span className="font-semibold text-foreground">
                            Catatan Eksekusi Super Admin:{" "}
                          </span>
                          <span className="text-muted-foreground">
                            {item.refundAdminNote}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t text-xs text-muted-foreground">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>
                            Calon Penyewa: <strong>{item.tenantName}</strong> (WA:{" "}
                            {item.tenantPhone})
                          </span>
                          <span>
                            Rencana Masuk:{" "}
                            <strong>{formatDateId(item.joinDate)}</strong>
                          </span>
                          {item.refundProcessedAt && (
                            <span>
                              Diproses:{" "}
                              <strong>
                                {formatDateId(item.refundProcessedAt)}
                              </strong>
                            </span>
                          )}
                        </div>

                        {item.refundStatus === "REQUESTED" ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPending}
                              onClick={() => {
                                setAdminNote("")
                                setProofFile(null)
                                setConfirmModal({
                                  item,
                                  decision: "APPROVED",
                                })
                              }}
                              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui &amp; Unggah Bukti Refund
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => {
                                setAdminNote("")
                                setProofFile(null)
                                setConfirmModal({
                                  item,
                                  decision: "REJECTED",
                                })
                              }}
                              className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30 gap-1.5"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak Pembatalan
                            </Button>
                          </div>
                        ) : item.refundStatus === "APPROVED" ? (
                          <div className="flex flex-wrap items-center gap-2">
                            {item.refundProofUrl && (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 gap-1.5"
                              >
                                <a
                                  href={item.refundProofUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Lihat Bukti Transfer
                                </a>
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => {
                                setProofFile(null)
                                setAdminNote(item.refundAdminNote || "")
                                setUploadOnlyTarget(item)
                              }}
                              className="h-8 text-xs gap-1.5"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              {item.refundProofUrl
                                ? "Ganti Bukti Transfer"
                                : "Unggah Bukti Transfer"}
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ======================================================= */}
      {/* TAB 2: PANTAUAN SELURUH RESERVASI PLATFORM              */}
      {/* ======================================================= */}
      {activeTab === "ALL_RESERVATIONS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-emerald-600" />
                Seluruh Reservasi Promosi di Platform ({filteredAllReservations.length})
              </CardTitle>
              <CardDescription>
                Daftar seluruh pengajuan sewa kamar dari halaman promosi di semua kost mitra.
              </CardDescription>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama penyewa, kost, nomor kamar, atau invoice..."
                className="pl-9"
              />
            </div>
          </CardHeader>

          <CardContent>
            {filteredAllReservations.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center text-xs text-muted-foreground">
                Belum ada data reservasi promosi.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAllReservations.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-semibold">
                          {item.kostName} • Kamar {item.roomNumber}
                        </Badge>
                        <span className="font-bold text-sm text-foreground">
                          {item.tenantName}
                        </span>
                        <span className="font-mono text-muted-foreground">
                          ({item.invoiceNumber})
                        </span>
                        <Badge
                          variant={
                            item.status === "LUNAS" ? "default" : "secondary"
                          }
                          className={cn(
                            item.status === "LUNAS" &&
                              "bg-emerald-600 text-white"
                          )}
                        >
                          {item.bookingType === "DP"
                            ? `DP 30% (${item.status})`
                            : `FULL 100% (${item.status})`}
                        </Badge>
                        {item.refundStatus && (
                          <Badge variant="destructive">
                            Refund: {item.refundStatus}
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground">
                        Mulai Kos: <strong>{formatDateId(item.joinDate)}</strong> •
                        Periode: {item.periodLabel} • Pengelola: {item.ownerName}
                      </p>
                    </div>

                    <div className="text-left sm:text-right space-y-0.5">
                      <p className="font-bold text-sm text-emerald-600">
                        Dibayar: {formatRupiah(item.paidAmount)}
                      </p>
                      <p className="text-muted-foreground">
                        Fee Promosi (5%): +{formatRupiah(item.platformFee)} •
                        Jaminan: {formatRupiah(item.guaranteeAmount)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ======================================================= */}
      {/* MODAL KONFIRMASI EKSEKUSI REFUND OLEH SUPER ADMIN       */}
      {/* ======================================================= */}
      {confirmModal &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setConfirmModal(null)}
          >
            <div
              className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border bg-card shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {confirmModal.decision === "APPROVED"
                      ? "Setujui Pembatalan & Konfirmasi Transfer Refund?"
                      : "Tolak Pengajuan Pembatalan Reservasi?"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {confirmModal.item.tenantName} • {confirmModal.item.kostName} (Kamar{" "}
                    {confirmModal.item.roomNumber})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isPending && setConfirmModal(null)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {confirmModal.decision === "APPROVED" ? (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/25 p-3.5 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Dana Dibayar</span>
                      <span className="font-semibold">
                        {formatRupiah(confirmModal.item.paidAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Potongan Jaminan Tertahan
                      </span>
                      <span className="font-semibold text-amber-600">
                        -{" "}
                        {formatRupiah(
                          Math.max(
                            0,
                            confirmModal.item.paidAmount -
                              confirmModal.item.refundAmount
                          )
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t font-bold text-sm">
                      <span>Nominal Refund ke Penyewa</span>
                      <span className="text-emerald-600">
                        {formatRupiah(confirmModal.item.refundAmount)}
                      </span>
                    </div>
                  </div>

                  {confirmModal.item.refundBankName && (
                    <div className="rounded-xl border bg-muted/30 p-3 space-y-0.5">
                      <span className="text-muted-foreground block">
                        Rekening / E-Wallet Tujuan Transfer:
                      </span>
                      <span className="font-bold text-foreground block">
                        {confirmModal.item.refundBankName} —{" "}
                        {confirmModal.item.refundAccountNumber}
                      </span>
                      <span className="text-muted-foreground block">
                        a.n. <strong>{confirmModal.item.refundAccountHolder}</strong>
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1">
                    <label className="font-semibold text-foreground block">
                      Unggah Bukti Transfer Refund (JPG, PNG, WEBP, atau PDF maks. 5 MB)
                    </label>
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                      className="text-xs cursor-pointer"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Bukti transfer ini akan tampil langsung di Portal Penghuni milik {confirmModal.item.tenantName}.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-foreground block">
                      Nomor Referensi / Catatan Transfer (Opsional)
                    </label>
                    <Input
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Contoh: Transfer via BCA ref #992813 lunas"
                      className="text-xs"
                    />
                  </div>

                  <p className="text-muted-foreground leading-relaxed">
                    Dengan menekan tombol konfirmasi di bawah, kamar{" "}
                    <strong>{confirmModal.item.roomNumber}</strong> akan otomatis dikembalikan ke status{" "}
                    <strong>KOSONG</strong> dan pengajuan refund ditandai selesai ditransfer.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <p className="text-muted-foreground leading-relaxed">
                    Jika pengajuan pembatalan ini ditolak, reservasi kamar{" "}
                    <strong>{confirmModal.item.roomNumber}</strong> untuk{" "}
                    <strong>{confirmModal.item.tenantName}</strong> tetap aktif dan status kamar tetap{" "}
                    <strong>TERISI</strong>.
                  </p>
                  <div className="space-y-1.5">
                    <label className="font-semibold text-foreground block">
                      Catatan / Alasan Penolakan (Opsional)
                    </label>
                    <Textarea
                      rows={2}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Tuliskan keterangan singkat kepada penyewa..."
                      className="text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setConfirmModal(null)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={handleConfirmDecision}
                  className={cn(
                    "text-white gap-1.5",
                    confirmModal.decision === "APPROVED"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  )}
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {confirmModal.decision === "APPROVED"
                    ? "Ya, Setujui & Simpan Refund"
                    : "Ya, Tolak Pembatalan"}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL UNGGAH SUSULAN / GANTI BUKTI TRANSFER REFUND */}
      {uploadOnlyTarget &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setUploadOnlyTarget(null)}
          >
            <div
              className="relative w-full max-w-md rounded-2xl border bg-card shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Unggah Bukti Transfer Refund
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {uploadOnlyTarget.tenantName} • Refund{" "}
                    {formatRupiah(uploadOnlyTarget.refundAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isPending && setUploadOnlyTarget(null)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground block">
                    File Bukti Transfer (JPG, PNG, WEBP, PDF maks. 5 MB) *
                  </label>
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    className="text-xs cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground block">
                    Catatan / Nomor Referensi (Opsional)
                  </label>
                  <Input
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Contoh: Bukti transfer m-Banking BCA"
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setUploadOnlyTarget(null)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending || !proofFile}
                  onClick={handleUploadProofOnly}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Simpan &amp; Kirim ke Penyewa
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
