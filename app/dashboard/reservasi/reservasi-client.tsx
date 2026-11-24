"use client"

import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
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
import {
  BedDouble,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { evaluateReservationFundStatus } from "@/src/lib/booking-policy"

export interface OwnerReservationItem {
  id: string
  invoiceNumber: string
  bookingType: "DP" | "FULL"
  status: string
  amount: number
  paidAmount: number
  guaranteeAmount: number
  platformFee: number
  ownerNetAmount: number
  durationMonth: number
  periodLabel: string
  method: string
  paymentDate: string | null
  createdAt: string
  proofUrl: string | null
  roomNumber: string
  tenantName: string
  tenantEmail: string | null
  tenantPhone: string
  tenantNik: string
  tenantGender: string
  tenantAddress: string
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

type ActiveTab = "ALL_RESERVATIONS" | "CANCELLATIONS"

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

function getDaysUntilCheckIn(joinDateIso: string) {
  const nowStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  const joinStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(joinDateIso))

  const nowMidnight = new Date(`${nowStr}T00:00:00+07:00`).getTime()
  const joinMidnight = new Date(`${joinStr}T00:00:00+07:00`).getTime()
  return Math.round((joinMidnight - nowMidnight) / 86_400_000)
}

export function ReservasiClient({
  kostName,
  reservations,
}: {
  kostName: string
  reservations: OwnerReservationItem[]
}) {
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>("ALL_RESERVATIONS")
  const [search, setSearch] = useState("")
  const [paymentFilter, setPaymentFilter] = useState<
    "ALL" | "DP" | "FULL" | "UNPAID"
  >("ALL")
  const [selectedItem, setSelectedItem] = useState<OwnerReservationItem | null>(
    null
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  const cancellationItems = useMemo(
    () => reservations.filter((r) => Boolean(r.refundStatus)),
    [reservations]
  )

  const pendingCancellationsCount = useMemo(
    () =>
      reservations.filter((r) => r.refundStatus === "REQUESTED").length,
    [reservations]
  )

  const activeReservationsCount = useMemo(
    () =>
      reservations.filter(
        (r) =>
          (r.status === "LUNAS" || r.status === "SEBAGIAN") &&
          r.refundStatus !== "APPROVED"
      ).length,
    [reservations]
  )

  const totalNetRevenue = useMemo(
    () =>
      reservations.reduce((sum, r) => {
        const effectivePaid =
          r.status === "SEBAGIAN" && r.paidAmount > 0
            ? r.paidAmount
            : r.status === "LUNAS"
            ? r.amount
            : 0
        if (effectivePaid <= 0) return sum
        if (r.refundStatus === "APPROVED") {
          return sum + Math.max(0, effectivePaid - r.refundAmount)
        }
        const rentPaid = Math.max(0, effectivePaid - r.guaranteeAmount)
        return sum + Math.max(0, rentPaid - r.platformFee)
      }, 0),
    [reservations]
  )

  const filteredReservations = useMemo(() => {
    const q = search.trim().toLowerCase()
    return reservations.filter((r) => {
      if (paymentFilter === "DP" && r.status !== "SEBAGIAN") return false
      if (paymentFilter === "FULL" && r.status !== "LUNAS") return false
      if (paymentFilter === "UNPAID" && r.status !== "BELUM_BAYAR") return false
      if (!q) return true
      return (
        r.tenantName.toLowerCase().includes(q) ||
        r.tenantNik.toLowerCase().includes(q) ||
        r.tenantPhone.toLowerCase().includes(q) ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.invoiceNumber.toLowerCase().includes(q)
      )
    })
  }, [reservations, search, paymentFilter])

  const filteredCancellations = useMemo(() => {
    const q = search.trim().toLowerCase()
    return cancellationItems.filter((r) => {
      if (!q) return true
      return (
        r.tenantName.toLowerCase().includes(q) ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.invoiceNumber.toLowerCase().includes(q) ||
        (r.refundReason || "").toLowerCase().includes(q)
      )
    })
  }, [cancellationItems, search])

  const openWaChat = (item: OwnerReservationItem) => {
    const cleanPhone = item.tenantPhone
      .replace(/[^0-9]/g, "")
      .replace(/^0/, "62")
    const msg =
      `Halo ${item.tenantName},\n\n` +
      `Kami dari pengelola *${kostName}* mengonfirmasi reservasi Kamar ${item.roomNumber} (${item.invoiceNumber}) untuk rencana mulai masuk tanggal ${formatDateId(item.joinDate)}.`
    window.open(
      `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`,
      "_blank"
    )
  }

  return (
    <div className="space-y-6">
      {/* 4 Kartu KPI */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Reservasi Masuk
            </CardTitle>
            <CalendarCheck className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{reservations.length} Reservasi</div>
            <p className="text-xs text-muted-foreground mt-1">
              Dari promosi iklan di direktori publik
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Reservasi Aktif (Siap Check-in)
            </CardTitle>
            <BedDouble className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {activeReservationsCount} Kamar
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              DP 30% atau Lunas 100% telah terverifikasi
            </p>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "shadow-xs",
            pendingCancellationsCount > 0 && "border-l-4 border-l-amber-500"
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pembatalan Reservasi
            </CardTitle>
            <RotateCcw className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {cancellationItems.length} Pengajuan
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingCancellationsCount} menunggu proses refund Super Admin
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Bersih Sewa &amp; Potongan Jaminan
            </CardTitle>
            <CreditCard className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(totalNetRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Pendapatan bersih reservasi masuk ke dompet
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher: Detail Reservasi vs Pembatalan Reservasi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-2xl border bg-card p-2 shadow-xs">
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
                Daftar &amp; Detail Reservasi
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "ALL_RESERVATIONS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Rincian calon penyewa, tanggal check-in, DP &amp; jaminan Rp 100rb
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
            {reservations.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("CANCELLATIONS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "CANCELLATIONS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "CANCELLATIONS"
                  ? "bg-white/15 text-white"
                  : "bg-amber-500/10 text-amber-600"
              )}
            >
              <RotateCcw className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Pembatalan Reservasi (Status Refund)
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "CANCELLATIONS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Pantau pengajuan batal &amp; pencairan refund oleh Super Admin
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "CANCELLATIONS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {cancellationItems.length}
          </Badge>
        </button>
      </div>

      {/* ================================================= */}
      {/* TAB 1: DAFTAR & DETAIL RESERVASI                  */}
      {/* ================================================= */}
      {activeTab === "ALL_RESERVATIONS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-emerald-600" />
                  Seluruh Reservasi Kamar ({filteredReservations.length})
                </CardTitle>
                <CardDescription>
                  Klik <strong>Detail Reservasi</strong> untuk melihat biodata lengkap KTP calon penyewa, rincian uang jaminan Rp 100.000, dan kuitansi.
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama calon penyewa, NIK, no. WA, kamar, atau no. invoice..."
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter status pembayaran reservasi"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value as any)}
                className="flex h-9 w-full md:w-60 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="ALL">Semua Status Pembayaran</option>
                <option value="DP">DP Masuk (30% + Jaminan)</option>
                <option value="FULL">Lunas (100% + Jaminan)</option>
                <option value="UNPAID">Menunggu Pembayaran</option>
              </select>
            </div>
          </CardHeader>

          <CardContent>
            {filteredReservations.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center space-y-2">
                <CalendarCheck className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="text-sm font-medium">
                  Belum ada data reservasi yang cocok
                </p>
                <p className="text-xs text-muted-foreground">
                  Setiap calon penyewa yang mengajukan sewa dari halaman promosi akan otomatis tercatat di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredReservations.map((item) => {
                  const daysLeft = getDaysUntilCheckIn(item.joinDate)
                  const rentTotal = Math.max(
                    0,
                    item.amount - item.guaranteeAmount
                  )
                  const remainingRent = Math.max(
                    0,
                    item.amount - item.paidAmount
                  )
                  const fundStatus = evaluateReservationFundStatus({
                    isPromotionBooking: true,
                    joinDate: item.joinDate,
                    refundStatus: item.refundStatus,
                  })

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border bg-card p-4 hover:bg-muted/15 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="bg-emerald-600 text-white text-xs">
                            Kamar {item.roomNumber}
                          </Badge>
                          <span className="font-bold text-base text-foreground">
                            {item.tenantName}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            ({item.invoiceNumber})
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[11px]",
                              item.bookingType === "DP"
                                ? "border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10"
                                : "border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10"
                            )}
                          >
                            {item.bookingType === "DP"
                              ? "Opsi DP 30% + Jaminan"
                              : "Opsi Lunas 100% + Jaminan"}
                          </Badge>

                          {item.refundStatus === "REQUESTED" ? (
                            <Badge className="bg-rose-600 text-white text-[11px]">
                              Mengajukan Pembatalan (Proses Super Admin)
                            </Badge>
                          ) : item.refundStatus === "APPROVED" ? (
                            <Badge variant="destructive" className="text-[11px]">
                              Dibatalkan &amp; Di-refund Super Admin
                            </Badge>
                          ) : item.paidAmount > 0 ? (
                            fundStatus.isReleased ? (
                              <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px]">
                                Sudah Masuk Saldo Siap Ditarik
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-500 text-white text-[11px]">
                                Saldo Menunggu Penyewa Masuk (Cair H+1: {fundStatus.releaseDateStr})
                              </Badge>
                            )
                          ) : null}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span>
                              Check-in:{" "}
                              <strong className="text-foreground">
                                {formatDateId(item.joinDate)}
                              </strong>{" "}
                              (
                              {daysLeft > 0
                                ? `H-${daysLeft} hari lagi`
                                : daysLeft === 0
                                ? "Hari Ini Masuk"
                                : "Sudah Lewat Jadwal Masuk"}
                              )
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>
                              Periode: <strong>{item.periodLabel}</strong>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span>
                              {item.tenantPhone} • NIK: {item.tenantNik}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1 border-t border-border/50">
                          <span>
                            Sewa:{" "}
                            <strong className="text-foreground">
                              {formatRupiah(rentTotal)}
                            </strong>
                          </span>
                          <span>
                            Jaminan Check-in:{" "}
                            <strong className="text-emerald-600">
                              {formatRupiah(item.guaranteeAmount)}
                            </strong>
                          </span>
                          <span>
                            Terbayar:{" "}
                            <strong className="text-emerald-600">
                              {formatRupiah(item.paidAmount)}
                            </strong>
                          </span>
                          {item.status === "SEBAGIAN" && remainingRent > 0 && (
                            <span className="text-amber-700 dark:text-amber-300 font-semibold">
                              Sisa Pelunasan 70%: {formatRupiah(remainingRent)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openWaChat(item)}
                          className="h-8 text-xs gap-1.5 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Chat WA
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setSelectedItem(item)}
                          className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail Reservasi
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ================================================= */}
      {/* TAB 2: PEMBATALAN RESERVASI (PROSES SUPER ADMIN)  */}
      {/* ================================================= */}
      {activeTab === "CANCELLATIONS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <RotateCcw className="h-5 w-5 text-amber-600" />
                  Daftar Pembatalan Reservasi &amp; Status Refund ({filteredCancellations.length})
                </CardTitle>
                <CardDescription>
                  Pengembalian dana (refund) kepada calon penyewa diverifikasi dan ditransfer langsung oleh <strong>Super Admin Platform</strong> dari dompet pembayaran online terpusat.
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="w-fit border-emerald-500/40 text-emerald-700 dark:text-emerald-300 gap-1"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Refund Dikelola Super Admin
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            {filteredCancellations.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500/50" />
                <p className="text-sm font-medium">
                  Tidak ada pengajuan pembatalan reservasi
                </p>
                <p className="text-xs text-muted-foreground">
                  Seluruh reservasi kamar kost Anda berjalan normal tanpa pengajuan pembatalan.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCancellations.map((item) => {
                  const penaltyRetained = Math.max(
                    0,
                    item.paidAmount - item.refundAmount
                  )
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border p-4 space-y-3 bg-card"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-semibold">
                            Kamar {item.roomNumber}
                          </Badge>
                          <span className="font-bold text-base">
                            {item.tenantName}
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            ({item.invoiceNumber})
                          </span>
                        </div>

                        {item.refundStatus === "REQUESTED" ? (
                          <Badge className="bg-amber-500 text-white w-fit gap-1">
                            <Clock className="h-3 w-3" />
                            Menunggu Verifikasi &amp; Refund Super Admin
                          </Badge>
                        ) : item.refundStatus === "APPROVED" ? (
                          <Badge className="bg-emerald-600 text-white w-fit gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Disetujui &amp; Refund Ditransfer oleh Super Admin
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="w-fit gap-1">
                            <XCircle className="h-3 w-3" />
                            Pembatalan Ditolak Super Admin
                          </Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-muted/40 p-3 text-xs">
                        <div>
                          <span className="text-muted-foreground block">
                            Total Dana Dibayar Penyewa
                          </span>
                          <span className="font-bold text-sm">
                            {formatRupiah(item.paidAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">
                            Potongan Uang Jaminan (Tertahan)
                          </span>
                          <span className="font-bold text-sm text-emerald-600">
                            + {formatRupiah(penaltyRetained)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">
                            Dana Refund ke Penyewa (oleh Super Admin)
                          </span>
                          <span className="font-bold text-sm text-rose-600">
                            {formatRupiah(item.refundAmount)}
                          </span>
                        </div>
                      </div>

                      {item.refundReason && (
                        <div className="rounded-lg border border-amber-200/70 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20 p-3 text-xs space-y-1">
                          <p className="font-semibold text-foreground">
                            Keterangan &amp; Alasan Pembatalan Penyewa:
                          </p>
                          <p className="text-muted-foreground">
                            {item.refundReason}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
                        <span>
                          Rencana Masuk: <strong>{formatDateId(item.joinDate)}</strong>
                          {item.refundProcessedAt &&
                            ` • Diproses Super Admin: ${formatDateId(item.refundProcessedAt)}`}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {item.refundProofUrl && (
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 gap-1.5"
                            >
                              <a
                                href={item.refundProofUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Bukti Refund
                              </a>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedItem(item)}
                            className="h-8 text-xs gap-1.5"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Lihat Detail Lengkap
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ================================================= */}
      {/* MODAL PORTAL: DETAIL RESERVASI LENGKAP            */}
      {/* ================================================= */}
      {selectedItem &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => setSelectedItem(null)}
          >
            <div
              className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border bg-card shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className="bg-emerald-600 text-white text-[10px]">
                      DETAIL RESERVASI KAMAR {selectedItem.roomNumber}
                    </Badge>
                    <span className="text-xs font-mono text-muted-foreground">
                      {selectedItem.invoiceNumber}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-foreground">
                    {selectedItem.tenantName}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Rencana Mulai Kos: {formatDateId(selectedItem.joinDate)} • Durasi:{" "}
                    {selectedItem.periodLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Tutup modal detail reservasi"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Biodata Calon Penyewa */}
              <div className="rounded-xl border bg-muted/30 p-4 space-y-2.5 text-xs">
                <p className="font-bold text-foreground flex items-center gap-1.5 text-sm">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  Biodata Calon Penyewa
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-muted-foreground block">Nama Sesuai KTP</span>
                    <span className="font-semibold text-foreground">
                      {selectedItem.tenantName} ({selectedItem.tenantGender})
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Nomor NIK KTP</span>
                    <span className="font-mono font-semibold text-foreground">
                      {selectedItem.tenantNik}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Nomor WhatsApp</span>
                    <span className="font-semibold text-foreground">
                      {selectedItem.tenantPhone}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Email Portal</span>
                    <span className="font-semibold text-foreground">
                      {selectedItem.tenantEmail || "-"}
                    </span>
                  </div>
                </div>
                <div className="pt-1 border-t">
                  <span className="text-muted-foreground block">Alamat Asal (KTP)</span>
                  <span className="font-medium text-foreground">
                    {selectedItem.tenantAddress}
                  </span>
                </div>
              </div>

              {/* Rincian Biaya Reservasi & Jaminan */}
              <div className="rounded-xl border p-4 space-y-2 text-xs">
                <p className="font-bold text-foreground text-sm">
                  Rincian Pembayaran Reservasi ({selectedItem.bookingType === "DP" ? "DP 30% + Jaminan" : "Lunas 100% + Jaminan"})
                </p>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Total Biaya Sewa ({selectedItem.periodLabel})
                  </span>
                  <span className="font-semibold">
                    {formatRupiah(
                      Math.max(0, selectedItem.amount - selectedItem.guaranteeAmount)
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Uang Jaminan Reservasi (Di luar DP/Full • Deposit Check-in)
                  </span>
                  <span className="font-semibold text-emerald-600">
                    + {formatRupiah(selectedItem.guaranteeAmount)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t font-bold text-sm">
                  <span>Dana Telah Dibayar Penyewa</span>
                  <span className="text-emerald-600">
                    {formatRupiah(selectedItem.paidAmount)}
                  </span>
                </div>
                {selectedItem.status === "SEBAGIAN" && (
                  <div className="flex justify-between text-amber-700 dark:text-amber-300 font-semibold">
                    <span>Sisa Pelunasan Sewa (70% saat masuk)</span>
                    <span>
                      {formatRupiah(
                        Math.max(0, selectedItem.amount - selectedItem.paidAmount)
                      )}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-1.5 border-t text-muted-foreground">
                  <span>Komisi Promosi Platform (5% dari sewa)</span>
                  <span>- {formatRupiah(selectedItem.platformFee)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-400">
                  <span>Pendapatan Bersih Sewa Masuk Dompet Kost</span>
                  <span>{formatRupiah(selectedItem.ownerNetAmount)}</span>
                </div>
              </div>

              {/* Status Pembatalan & Refund jika ada */}
              {selectedItem.refundStatus && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-foreground flex items-center gap-1.5">
                    <RotateCcw className="h-4 w-4 text-amber-600" />
                    Status Pembatalan Reservasi: {selectedItem.refundStatus}
                  </p>
                  <p className="text-muted-foreground">
                    Estimasi Refund ke Penyewa (oleh Super Admin):{" "}
                    <strong className="text-foreground">
                      {formatRupiah(selectedItem.refundAmount)}
                    </strong>{" "}
                    • Potongan Jaminan Tertahan:{" "}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {formatRupiah(
                        Math.max(0, selectedItem.paidAmount - selectedItem.refundAmount)
                      )}
                    </strong>
                  </p>
                  {selectedItem.refundBankName && (
                    <p className="text-muted-foreground">
                      Rekening Refund Penyewa:{" "}
                      <strong className="text-foreground">
                        {selectedItem.refundBankName} — {selectedItem.refundAccountNumber} a.n.{" "}
                        {selectedItem.refundAccountHolder}
                      </strong>
                    </p>
                  )}
                  {selectedItem.refundReason && (
                    <p className="text-muted-foreground pt-1">
                      {selectedItem.refundReason}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openWaChat(selectedItem)}
                    className="gap-1.5 text-xs"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                    Hubungi via WhatsApp
                  </Button>
                  {selectedItem.proofUrl && (
                    <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
                      <a
                        href={selectedItem.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>Lihat e-Kuitansi</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                </div>
                <Button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                >
                  Tutup
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
