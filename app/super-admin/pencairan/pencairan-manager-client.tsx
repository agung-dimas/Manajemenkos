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
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Download,
  ExternalLink,
  Landmark,
  Loader2,
  MessageCircle,
  Search,
  Upload,
  Wallet,
  X,
  XCircle,
} from "lucide-react"
import {
  processWithdrawalBySuperAdmin,
  uploadWithdrawalProofBySuperAdmin,
} from "@/src/actions/pencairan.action"
import type { WithdrawalFeeConfig } from "@/src/lib/withdrawal-fee"
import { cn } from "@/lib/utils"

export interface SuperAdminWithdrawalItem {
  id: string
  kostId: string
  kostName: string
  kostCity: string
  kostPhone: string
  ownerId: string
  ownerName: string
  ownerEmail: string
  amount: number
  feePercent: number
  feeAmount: number
  netAmount: number
  bankName: string
  accountNumber: string
  accountHolder: string
  status: "PENDING" | "DIPROSES" | "SELESAI" | "DITOLAK"
  notes: string | null
  proofUrl: string | null
  requestedAt: string
  processedAt: string | null
}

export interface PartnerWalletSummaryItem {
  kostId: string
  kostName: string
  kostCity: string
  kostPhone: string
  ownerName: string
  ownerEmail: string
  bankName: string | null
  accountNumber: string | null
  accountHolder: string | null
  availableBalance: number
  waitingCheckInBalance: number
  waitingCheckInCount: number
  totalPendingWithdrawal: number
  pendingCount: number
  totalWithdrawn: number
  totalWithdrawalFees: number
  totalGatewayIncome: number
  totalPlatformPromoFee: number
}

type ActiveTab = "WITHDRAWALS" | "WALLETS"
type StatusFilter = "ALL" | "PENDING" | "DIPROSES" | "SELESAI" | "DITOLAK"
type CategoryFilter = "BANK_ONLY" | "ALL"
type WalletFilter = "ALL" | "HAS_AVAILABLE" | "HAS_PENDING" | "HAS_WAITING"

type ModalState =
  | { type: "APPROVE"; item: SuperAdminWithdrawalItem }
  | { type: "REJECT"; item: SuperAdminWithdrawalItem }
  | { type: "UPLOAD_PROOF"; item: SuperAdminWithdrawalItem }
  | null

function formatRupiah(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0)
}

function formatDateTimeId(iso: string | null) {
  if (!iso) return "-"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "-"
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  })
}

function resolveNetAmount(w: {
  amount: number
  feeAmount?: number
  netAmount?: number
}) {
  if (w.netAmount && w.netAmount > 0) return w.netAmount
  if ((w.feeAmount || 0) > 0) return Math.max(0, w.amount - (w.feeAmount || 0))
  return w.amount
}

function isAutoDebitSaas(w: Pick<SuperAdminWithdrawalItem, "accountNumber">) {
  return w.accountNumber === "AUTO-DEBIT-DOMPET"
}

function buildWaLink(phone: string, kostName: string) {
  const digits = (phone || "").replace(/\D/g, "")
  if (!digits) return null
  const normalized = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
    ? digits
    : `62${digits}`
  const text = encodeURIComponent(
    `Halo Pengelola ${kostName}, kami dari tim NgekostHub ingin mengonfirmasi terkait pengajuan pencairan dana Dompet Pembayaran Online Anda.`
  )
  return `https://wa.me/${normalized}?text=${text}`
}

function escapeCsvCell(val: string | number | null | undefined) {
  const str = String(val ?? "")
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str
  return `"${safe.replace(/"/g, '""')}"`
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ]
  const csvContent = `\uFEFF${lines.join("\r\n")}`
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function PencairanManagerClient({
  withdrawals,
  partnerWallets,
  feeConfig,
}: {
  withdrawals: SuperAdminWithdrawalItem[]
  partnerWallets: PartnerWalletSummaryItem[]
  feeConfig: WithdrawalFeeConfig
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [isPending, startTransition] = useTransition()

  const [activeTab, setActiveTab] = useState<ActiveTab>("WITHDRAWALS")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("BANK_ONLY")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const [walletSearch, setWalletSearch] = useState("")
  const [walletFilter, setWalletFilter] = useState<WalletFilter>("ALL")

  const [banner, setBanner] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const [modal, setModal] = useState<ModalState>(null)
  const [adminNote, setAdminNote] = useState("")
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const partnerWalletMap = useMemo(
    () => new Map(partnerWallets.map((w) => [w.kostId, w])),
    [partnerWallets]
  )

  const bankWithdrawals = useMemo(
    () => withdrawals.filter((w) => !isAutoDebitSaas(w)),
    [withdrawals]
  )

  const pendingBankWithdrawals = useMemo(
    () =>
      bankWithdrawals.filter(
        (w) => w.status === "PENDING" || w.status === "DIPROSES"
      ),
    [bankWithdrawals]
  )

  const completedBankWithdrawals = useMemo(
    () => bankWithdrawals.filter((w) => w.status === "SELESAI"),
    [bankWithdrawals]
  )

  const pendingTransferNetTotal = useMemo(
    () =>
      pendingBankWithdrawals.reduce(
        (sum, w) => sum + resolveNetAmount(w),
        0
      ),
    [pendingBankWithdrawals]
  )

  const pendingTransferGrossTotal = useMemo(
    () => pendingBankWithdrawals.reduce((sum, w) => sum + w.amount, 0),
    [pendingBankWithdrawals]
  )

  const completedTransferNetTotal = useMemo(
    () =>
      completedBankWithdrawals.reduce(
        (sum, w) => sum + resolveNetAmount(w),
        0
      ),
    [completedBankWithdrawals]
  )

  const totalFeeRevenue = useMemo(
    () =>
      withdrawals
        .filter((w) => w.status === "SELESAI")
        .reduce((sum, w) => sum + (w.feeAmount || 0), 0),
    [withdrawals]
  )

  const totalPartnerAvailableBalance = useMemo(
    () => partnerWallets.reduce((sum, w) => sum + w.availableBalance, 0),
    [partnerWallets]
  )

  const totalPartnerWaitingCheckIn = useMemo(
    () => partnerWallets.reduce((sum, w) => sum + w.waitingCheckInBalance, 0),
    [partnerWallets]
  )

  const filteredWithdrawals = useMemo(() => {
    const q = search.trim().toLowerCase()
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null

    return withdrawals.filter((w) => {
      if (categoryFilter === "BANK_ONLY" && isAutoDebitSaas(w)) return false
      if (statusFilter !== "ALL" && w.status !== statusFilter) return false

      const reqTime = new Date(w.requestedAt).getTime()
      if (fromTime !== null && reqTime < fromTime) return false
      if (toTime !== null && reqTime > toTime) return false

      if (!q) return true
      return (
        w.kostName.toLowerCase().includes(q) ||
        w.kostCity.toLowerCase().includes(q) ||
        w.ownerName.toLowerCase().includes(q) ||
        w.ownerEmail.toLowerCase().includes(q) ||
        w.bankName.toLowerCase().includes(q) ||
        w.accountNumber.toLowerCase().includes(q) ||
        w.accountHolder.toLowerCase().includes(q) ||
        (w.notes || "").toLowerCase().includes(q)
      )
    })
  }, [withdrawals, categoryFilter, statusFilter, dateFrom, dateTo, search])

  const filteredWallets = useMemo(() => {
    const q = walletSearch.trim().toLowerCase()
    return partnerWallets.filter((w) => {
      if (walletFilter === "HAS_AVAILABLE" && w.availableBalance <= 0)
        return false
      if (walletFilter === "HAS_PENDING" && w.totalPendingWithdrawal <= 0)
        return false
      if (walletFilter === "HAS_WAITING" && w.waitingCheckInBalance <= 0)
        return false

      if (!q) return true
      return (
        w.kostName.toLowerCase().includes(q) ||
        w.kostCity.toLowerCase().includes(q) ||
        w.ownerName.toLowerCase().includes(q) ||
        w.ownerEmail.toLowerCase().includes(q) ||
        (w.bankName || "").toLowerCase().includes(q) ||
        (w.accountNumber || "").toLowerCase().includes(q) ||
        (w.accountHolder || "").toLowerCase().includes(q)
      )
    })
  }, [partnerWallets, walletFilter, walletSearch])

  const hasWithdrawalFilters =
    Boolean(search.trim()) ||
    statusFilter !== "ALL" ||
    categoryFilter !== "BANK_ONLY" ||
    Boolean(dateFrom) ||
    Boolean(dateTo)

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 2000)
    } catch {
      setBanner({
        type: "error",
        text: "Gagal menyalin teks ke clipboard.",
      })
    }
  }

  const openModal = (nextModal: NonNullable<ModalState>) => {
    setModalError(null)
    setAdminNote("")
    setProofFile(null)
    setModal(nextModal)
  }

  const handleMarkInProgress = (item: SuperAdminWithdrawalItem) => {
    setBanner(null)
    const fd = new FormData()
    fd.set("withdrawalId", item.id)
    fd.set("decision", "DIPROSES")

    startTransition(async () => {
      const res = await processWithdrawalBySuperAdmin(fd)
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error || "Gagal menandai pengajuan sedang diproses.",
        })
        return
      }
      setBanner({
        type: "success",
        text:
          res.message ||
          "Status pengajuan pencairan diperbarui menjadi Sedang Diproses.",
      })
      router.refresh()
    })
  }

  const handleModalSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!modal) return
    setModalError(null)

    if (proofFile && proofFile.size > 5 * 1024 * 1024) {
      setModalError("Ukuran file bukti transfer maksimal 5 MB.")
      return
    }

    if (modal.type === "REJECT" && adminNote.trim().length < 5) {
      setModalError(
        "Mohon tuliskan alasan penolakan minimal 5 karakter agar pemilik kost mengetahuinya."
      )
      return
    }

    if (modal.type === "UPLOAD_PROOF" && (!proofFile || proofFile.size === 0)) {
      setModalError("Silakan pilih file bukti transfer (gambar atau PDF).")
      return
    }

    const fd = new FormData()
    fd.set("withdrawalId", modal.item.id)

    if (modal.type === "UPLOAD_PROOF") {
      if (proofFile) fd.set("proofFile", proofFile)
      startTransition(async () => {
        const res = await uploadWithdrawalProofBySuperAdmin(fd)
        if (!res.success) {
          setModalError(res.error || "Gagal mengunggah bukti transfer.")
          return
        }
        setModal(null)
        setBanner({
          type: "success",
          text: res.message || "Bukti transfer berhasil diunggah.",
        })
        router.refresh()
      })
      return
    }

    fd.set("decision", modal.type === "APPROVE" ? "SELESAI" : "DITOLAK")
    fd.set("adminNote", adminNote.trim())
    if (modal.type === "APPROVE" && proofFile) {
      fd.set("proofFile", proofFile)
    }

    startTransition(async () => {
      const res = await processWithdrawalBySuperAdmin(fd)
      if (!res.success) {
        setModalError(res.error || "Gagal memproses pengajuan pencairan.")
        return
      }
      setModal(null)
      setBanner({
        type: "success",
        text: res.message || "Pengajuan pencairan dana berhasil diproses.",
      })
      router.refresh()
    })
  }

  const handleExportWithdrawalsCsv = () => {
    const todayStr = new Date().toISOString().slice(0, 10)
    downloadCsvFile(
      `pencairan-dana-mitra-${todayStr}.csv`,
      [
        "ID Pengajuan",
        "Tanggal Pengajuan",
        "Tanggal Diproses",
        "Nama Kost",
        "Kota",
        "Pemilik Kost",
        "Email Pemilik",
        "Kategori",
        "Bank Tujuan",
        "Nomor Rekening",
        "Atas Nama",
        "Tarik Bruto (Rp)",
        "Fee (%)",
        "Fee Platform (Rp)",
        "Dana Bersih Transfer (Rp)",
        "Status",
        "Catatan",
        "URL Bukti Transfer",
      ],
      filteredWithdrawals.map((w) => [
        w.id,
        formatDateTimeId(w.requestedAt),
        formatDateTimeId(w.processedAt),
        w.kostName,
        w.kostCity,
        w.ownerName,
        w.ownerEmail,
        isAutoDebitSaas(w) ? "Auto-Debit SaaS" : "Transfer Bank Mitra",
        w.bankName,
        w.accountNumber,
        w.accountHolder,
        w.amount,
        w.feePercent,
        w.feeAmount,
        resolveNetAmount(w),
        w.status,
        w.notes || "",
        w.proofUrl || "",
      ])
    )
  }

  const handleExportWalletsCsv = () => {
    const todayStr = new Date().toISOString().slice(0, 10)
    downloadCsvFile(
      `rekap-dompet-mitra-${todayStr}.csv`,
      [
        "Nama Kost",
        "Kota",
        "Pemilik Kost",
        "Email Pemilik",
        "Bank Terdaftar",
        "Nomor Rekening",
        "Atas Nama",
        "Saldo Siap Ditarik (Rp)",
        "Menunggu Penyewa Masuk H+1 (Rp)",
        "Jumlah Reservasi Menunggu",
        "Sedang Diajukan Cair (Rp)",
        "Total Sudah Ditarik (Rp)",
        "Total Fee Tarik Saldo (Rp)",
        "Total Pendapatan Masuk Dompet (Rp)",
        "Total Komisi Promosi Platform (Rp)",
      ],
      filteredWallets.map((w) => [
        w.kostName,
        w.kostCity,
        w.ownerName,
        w.ownerEmail,
        w.bankName || "-",
        w.accountNumber || "-",
        w.accountHolder || "-",
        w.availableBalance,
        w.waitingCheckInBalance,
        w.waitingCheckInCount,
        w.totalPendingWithdrawal,
        w.totalWithdrawn,
        w.totalWithdrawalFees,
        w.totalGatewayIncome,
        w.totalPlatformPromoFee,
      ])
    )
  }

  const handleViewKostWithdrawals = (kostName: string) => {
    setSearch(kostName)
    setCategoryFilter("ALL")
    setStatusFilter("ALL")
    setDateFrom("")
    setDateTo("")
    setActiveTab("WITHDRAWALS")
  }

  return (
    <div className="space-y-6">
      {/* 4 Kartu KPI */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card
          className={cn(
            "shadow-xs border-l-4",
            pendingBankWithdrawals.length > 0
              ? "border-l-amber-500"
              : "border-l-emerald-500"
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Menunggu Transfer Mitra
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatRupiah(pendingTransferNetTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingBankWithdrawals.length} pengajuan aktif (Bruto:{" "}
              {formatRupiah(pendingTransferGrossTotal)})
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Sudah Ditransfer ke Mitra
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(completedTransferNetTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {completedBankWithdrawals.length} pencairan selesai ditransfer ke rekening
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pendapatan Fee Tarik Saldo
            </CardTitle>
            <Coins className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(totalFeeRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Tarif aktif: {feeConfig.feePercent}%
              {feeConfig.maxFeeCap > 0
                ? ` (Maks. ${formatRupiah(feeConfig.maxFeeCap)})`
                : ""}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Saldo Dompet Mitra
            </CardTitle>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(totalPartnerAvailableBalance)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Menunggu H+1 masuk kos: {formatRupiah(totalPartnerWaitingCheckIn)}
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
          onClick={() => setActiveTab("WITHDRAWALS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "WITHDRAWALS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "WITHDRAWALS"
                  ? "bg-white/15 text-white"
                  : "bg-amber-500/10 text-amber-600"
              )}
            >
              <Landmark className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Antrean &amp; Riwayat Pencairan Mitra
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "WITHDRAWALS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Verifikasi transfer bank, unggah bukti &amp; eksekusi pencairan saldo
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "WITHDRAWALS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {bankWithdrawals.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("WALLETS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "WALLETS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "WALLETS"
                  ? "bg-white/15 text-white"
                  : "bg-emerald-500/10 text-emerald-600"
              )}
            >
              <Wallet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Saldo Dompet Seluruh Mitra Kost
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "WALLETS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Audit Saldo Siap Ditarik &amp; Saldo Menunggu Penyewa Masuk (H+1)
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "WALLETS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {partnerWallets.length}
          </Badge>
        </button>
      </div>

      {/* ======================================================= */}
      {/* TAB 1: ANTREAN & RIWAYAT PENCAIRAN MITRA                */}
      {/* ======================================================= */}
      {activeTab === "WITHDRAWALS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-emerald-600" />
                  Daftar Pengajuan Pencairan Dana Mitra ({filteredWithdrawals.length})
                </CardTitle>
                <CardDescription>
                  Salin nomor rekening dan nominal transfer bersih, transfer ke rekening mitra, lalu konfirmasi dan unggah bukti pembayaran.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportWithdrawalsCsv}
                disabled={filteredWithdrawals.length === 0}
                className="w-fit gap-1.5"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>

            {/* Filter Toolbar */}
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kost, pemilik, bank, no. rekening..."
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter status pencairan"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="flex h-9 w-full md:col-span-3 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="ALL">Semua Status Pencairan</option>
                <option value="PENDING">Menunggu Verifikasi (PENDING)</option>
                <option value="DIPROSES">Sedang Diproses (DIPROSES)</option>
                <option value="SELESAI">Sudah Ditransfer (SELESAI)</option>
                <option value="DITOLAK">Ditolak (DITOLAK)</option>
              </select>
              <select
                aria-label="Filter kategori pencairan"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as CategoryFilter)
                }
                className="flex h-9 w-full md:col-span-3 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="BANK_ONLY">Penarikan Rekening Bank Mitra</option>
                <option value="ALL">Semua (Termasuk Auto-Debit SaaS)</option>
              </select>
              <div className="md:col-span-2 flex items-center gap-2">
                {hasWithdrawalFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearch("")
                      setStatusFilter("ALL")
                      setCategoryFilter("BANK_ONLY")
                      setDateFrom("")
                      setDateTo("")
                    }}
                    className="w-full h-9 text-xs text-muted-foreground"
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Label htmlFor="wd-date-from" className="text-muted-foreground">
                  Dari Tanggal:
                </Label>
                <Input
                  id="wd-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-8 w-40 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="wd-date-to" className="text-muted-foreground">
                  Sampai Tanggal:
                </Label>
                <Input
                  id="wd-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-8 w-40 text-xs"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {filteredWithdrawals.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500/40" />
                <p className="text-sm font-medium">
                  Tidak ada pengajuan pencairan dana yang sesuai filter
                </p>
                <p className="text-xs text-muted-foreground">
                  Pengajuan tarik saldo Dompet Pembayaran Online dari mitra kost akan tampil di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredWithdrawals.map((item) => {
                  const netTransfer = resolveNetAmount(item)
                  const walletInfo = partnerWalletMap.get(item.kostId)
                  const autoDebit = isAutoDebitSaas(item)
                  const waUrl = buildWaLink(item.kostPhone, item.kostName)

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "rounded-xl border p-4 sm:p-5 space-y-4 bg-card transition-colors",
                        item.status === "PENDING" &&
                          "border-amber-400/70 bg-amber-50/20 dark:bg-amber-950/10",
                        item.status === "DIPROSES" &&
                          "border-blue-400/70 bg-blue-50/20 dark:bg-blue-950/10"
                      )}
                    >
                      {/* Header Kartu */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className="font-semibold gap-1 border-emerald-500/40"
                          >
                            <Building2 className="h-3 w-3 text-emerald-600" />
                            {item.kostName} ({item.kostCity})
                          </Badge>
                          <span className="font-bold text-sm text-foreground">
                            {item.ownerName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({item.ownerEmail})
                          </span>
                          {autoDebit && (
                            <Badge variant="secondary" className="text-[10px]">
                              Auto-Debit Langganan SaaS
                            </Badge>
                          )}
                        </div>

                        {item.status === "PENDING" ? (
                          <Badge className="bg-amber-500 text-white w-fit gap-1">
                            <Clock className="h-3 w-3" />
                            Menunggu Verifikasi
                          </Badge>
                        ) : item.status === "DIPROSES" ? (
                          <Badge className="bg-blue-600 text-white w-fit gap-1">
                            <Clock className="h-3 w-3" />
                            Sedang Diproses Transfer
                          </Badge>
                        ) : item.status === "SELESAI" ? (
                          <Badge className="bg-emerald-600 text-white w-fit gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Sudah Ditransfer
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="w-fit gap-1">
                            <XCircle className="h-3 w-3" />
                            Ditolak
                          </Badge>
                        )}
                      </div>

                      {/* Grid Nominal & Rekening Tujuan */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-7 rounded-xl bg-muted/40 p-3.5 space-y-2.5 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <span className="text-muted-foreground block">
                                Tarik Saldo (Bruto)
                              </span>
                              <span className="font-bold text-sm">
                                {formatRupiah(item.amount)}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block">
                                Fee Platform ({item.feePercent || 0}%)
                              </span>
                              <span className="font-bold text-sm text-amber-600">
                                - {formatRupiah(item.feeAmount || 0)}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block">
                                {autoDebit
                                  ? "Nominal Auto-Debit"
                                  : "Wajib Ditransfer (Bersih)"}
                              </span>
                              <span className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                                {formatRupiah(netTransfer)}
                              </span>
                            </div>
                          </div>

                          {walletInfo && (
                            <div className="pt-2 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                              <span>
                                Saldo Siap Ditarik Kost Saat Ini:{" "}
                                <strong className="text-foreground">
                                  {formatRupiah(walletInfo.availableBalance)}
                                </strong>
                              </span>
                              {walletInfo.waitingCheckInBalance > 0 && (
                                <span>
                                  Menunggu H+1 Masuk:{" "}
                                  <strong className="text-amber-600">
                                    {formatRupiah(walletInfo.waitingCheckInBalance)}
                                  </strong>
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="md:col-span-5 rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 text-xs space-y-2">
                          <span className="font-bold text-foreground flex items-center gap-1.5">
                            <Landmark className="h-3.5 w-3.5 text-emerald-600" />
                            Rekening Bank Tujuan Mitra:
                          </span>
                          <div>
                            <p className="font-semibold text-foreground">
                              {item.bankName}
                            </p>
                            <p className="font-mono font-bold text-sm text-foreground">
                              {item.accountNumber}
                            </p>
                            <p className="text-muted-foreground">
                              a.n. <strong>{item.accountHolder}</strong>
                            </p>
                          </div>

                          {!autoDebit && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleCopy(item.accountNumber, `acc-${item.id}`)
                                }
                                className="h-7 px-2 text-[11px] gap-1 bg-background"
                              >
                                {copiedKey === `acc-${item.id}` ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    Tersalin!
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Salin No. Rek
                                  </>
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleCopy(String(netTransfer), `amt-${item.id}`)
                                }
                                className="h-7 px-2 text-[11px] gap-1 bg-background"
                              >
                                {copiedKey === `amt-${item.id}` ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    Tersalin!
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Salin Nominal
                                  </>
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      {item.notes && (
                        <div className="rounded-lg border bg-muted/20 p-3 text-xs space-y-1">
                          <p className="font-semibold text-foreground">
                            Catatan Pengajuan &amp; Verifikasi:
                          </p>
                          <p className="text-muted-foreground whitespace-pre-line leading-relaxed">
                            {item.notes}
                          </p>
                        </div>
                      )}

                      {/* Footer Aksi */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t text-xs text-muted-foreground">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>
                            Diajukan:{" "}
                            <strong>{formatDateTimeId(item.requestedAt)}</strong>
                          </span>
                          {item.processedAt && (
                            <span>
                              Diproses:{" "}
                              <strong>{formatDateTimeId(item.processedAt)}</strong>
                            </span>
                          )}
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-medium"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Hubungi WA Mitra
                            </a>
                          )}
                          {item.proofUrl && (
                            <a
                              href={item.proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Lihat Bukti Transfer
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.status === "PENDING" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => handleMarkInProgress(item)}
                              className="h-8 text-xs border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30 gap-1.5"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              Tandai Diproses
                            </Button>
                          )}

                          {(item.status === "PENDING" ||
                            item.status === "DIPROSES") && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isPending}
                                onClick={() =>
                                  openModal({ type: "APPROVE", item })
                                }
                                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Setujui &amp; Transfer
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() =>
                                  openModal({ type: "REJECT", item })
                                }
                                className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30 gap-1.5"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Tolak
                              </Button>
                            </>
                          )}

                          {item.status === "SELESAI" &&
                            !item.proofUrl &&
                            !autoDebit && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() =>
                                  openModal({ type: "UPLOAD_PROOF", item })
                                }
                                className="h-8 text-xs gap-1.5"
                              >
                                <Upload className="h-3.5 w-3.5" />
                                Unggah Bukti Transfer
                              </Button>
                            )}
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

      {/* ======================================================= */}
      {/* TAB 2: SALDO DOMPET SELURUH MITRA KOST                  */}
      {/* ======================================================= */}
      {activeTab === "WALLETS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-emerald-600" />
                  Ringkasan Dompet Pembayaran Online Mitra ({filteredWallets.length})
                </CardTitle>
                <CardDescription>
                  Pantau Saldo Siap Ditarik, Saldo Menunggu Penyewa Masuk (H+1), dana dalam antrean transfer, dan total komisi platform per kost mitra.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportWalletsCsv}
                disabled={filteredWallets.length === 0}
                className="w-fit gap-1.5"
              >
                <Download className="h-4 w-4" />
                Export Rekap Dompet CSV
              </Button>
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={walletSearch}
                  onChange={(e) => setWalletSearch(e.target.value)}
                  placeholder="Cari nama kost, kota, pemilik, bank, atau nomor rekening..."
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter saldo dompet mitra"
                value={walletFilter}
                onChange={(e) => setWalletFilter(e.target.value as WalletFilter)}
                className="flex h-9 w-full md:w-64 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="ALL">Semua Mitra Kost</option>
                <option value="HAS_AVAILABLE">Memiliki Saldo Siap Ditarik</option>
                <option value="HAS_PENDING">Sedang Mengajukan Pencairan</option>
                <option value="HAS_WAITING">Menunggu Penyewa Masuk H+1</option>
              </select>
            </div>
          </CardHeader>

          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mitra Kost &amp; Pemilik</TableHead>
                    <TableHead>Rekening Bank Terdaftar</TableHead>
                    <TableHead className="text-right">Saldo Siap Ditarik</TableHead>
                    <TableHead className="text-right">Menunggu Masuk (H+1)</TableHead>
                    <TableHead className="text-right">Sedang Diajukan Cair</TableHead>
                    <TableHead className="text-right">Sudah Ditarik &amp; Fee</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredWallets.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="h-24 text-center text-muted-foreground"
                      >
                        Tidak ada mitra kost yang sesuai filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredWallets.map((w) => (
                      <TableRow key={w.kostId}>
                        <TableCell>
                          <div className="font-semibold text-sm">{w.kostName}</div>
                          <div className="text-xs text-muted-foreground">
                            {w.kostCity} • {w.ownerName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {w.ownerEmail}
                          </div>
                        </TableCell>
                        <TableCell>
                          {w.bankName && w.accountNumber ? (
                            <div className="text-xs">
                              <div className="font-semibold">{w.bankName}</div>
                              <div className="font-mono">{w.accountNumber}</div>
                              <div className="text-muted-foreground">
                                a.n. {w.accountHolder || w.ownerName}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">
                              Belum diatur
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={cn(
                              "font-bold text-sm",
                              w.availableBalance > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                            )}
                          >
                            {formatRupiah(w.availableBalance)}
                          </span>
                          <div className="text-[11px] text-muted-foreground">
                            Masuk bersih: {formatRupiah(w.totalGatewayIncome)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={cn(
                              "font-semibold text-sm",
                              w.waitingCheckInBalance > 0
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted-foreground"
                            )}
                          >
                            {formatRupiah(w.waitingCheckInBalance)}
                          </span>
                          <div className="text-[11px] text-muted-foreground">
                            {w.waitingCheckInCount} reservasi
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-semibold text-sm">
                            {formatRupiah(w.totalPendingWithdrawal)}
                          </span>
                          <div className="text-[11px] text-muted-foreground">
                            {w.pendingCount} pengajuan
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="font-semibold text-sm">
                            {formatRupiah(w.totalWithdrawn)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Fee Tarik: {formatRupiah(w.totalWithdrawalFees)}
                            {w.totalPlatformPromoFee > 0
                              ? ` • Promo: ${formatRupiah(w.totalPlatformPromoFee)}`
                              : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewKostWithdrawals(w.kostName)}
                            className="h-8 text-xs gap-1"
                          >
                            <span>Lihat Pencairan</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ======================================================= */}
      {/* MODAL VERIFIKASI / PENOLAKAN / UNGGAH BUKTI TRANSFER    */}
      {/* ======================================================= */}
      {modal &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setModal(null)}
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
                    {modal.type === "APPROVE"
                      ? "Setujui & Konfirmasi Transfer Mitra"
                      : modal.type === "REJECT"
                      ? "Tolak Pengajuan Pencairan Dana?"
                      : "Unggah Bukti Transfer Pencairan"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {modal.item.kostName} • {modal.item.ownerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isPending && setModal(null)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                  aria-label="Tutup modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleModalSubmit} className="space-y-4">
                {modalError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{modalError}</span>
                  </div>
                )}

                {modal.type === "APPROVE" && (
                  <>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/25 p-3.5 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Tarik Saldo (Bruto)</span>
                        <span className="font-semibold">
                          {formatRupiah(modal.item.amount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Fee Platform ({modal.item.feePercent || 0}%)
                        </span>
                        <span className="font-semibold text-amber-600">
                          - {formatRupiah(modal.item.feeAmount || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1.5 border-t font-bold text-sm">
                        <span>Wajib Ditransfer (Bersih)</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(resolveNetAmount(modal.item))}
                        </span>
                      </div>
                      <div className="pt-1.5 border-t text-muted-foreground">
                        <span className="block font-semibold text-foreground">
                          Rekening Tujuan:
                        </span>
                        <span>
                          {modal.item.bankName} — {modal.item.accountNumber} a.n.{" "}
                          {modal.item.accountHolder}
                        </span>
                      </div>
                      {!isAutoDebitSaas(modal.item) && (
                        <div className="flex gap-1.5 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleCopy(modal.item.accountNumber, "modal-acc")
                            }
                            className="h-7 px-2 text-[11px] gap-1 bg-background"
                          >
                            {copiedKey === "modal-acc" ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                Tersalin!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Salin No. Rek
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleCopy(
                                String(resolveNetAmount(modal.item)),
                                "modal-amt"
                              )
                            }
                            className="h-7 px-2 text-[11px] gap-1 bg-background"
                          >
                            {copiedKey === "modal-amt" ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                Tersalin!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Salin Nominal
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="approve-proof-file" className="text-xs">
                        Bukti Transfer Bank / E-Wallet (Opsional, JPG/PNG/WEBP/PDF maks 5MB)
                      </Label>
                      <Input
                        id="approve-proof-file"
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) =>
                          setProofFile(e.target.files?.[0] || null)
                        }
                        disabled={isPending}
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="approve-admin-note" className="text-xs">
                        No. Referensi / Catatan Transfer (Opsional)
                      </Label>
                      <Input
                        id="approve-admin-note"
                        placeholder="Contoh: Ref transfer BCA #20261122-001"
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        disabled={isPending}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                {modal.type === "REJECT" && (
                  <>
                    <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/20 p-3.5 text-xs text-muted-foreground space-y-1">
                      <p className="font-semibold text-foreground">
                        Saldo Otomatis Dikembalikan ke Dompet Kost
                      </p>
                      <p>
                        Jika pengajuan sebesar{" "}
                        <strong>{formatRupiah(modal.item.amount)}</strong> ini ditolak, dana tersebut akan otomatis kembali tersedia di <strong>Saldo Siap Ditarik</strong> milik pengelola{" "}
                        <strong>{modal.item.kostName}</strong>.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="reject-reason" className="text-xs">
                        Alasan Penolakan * (min. 5 karakter)
                      </Label>
                      <textarea
                        id="reject-reason"
                        rows={3}
                        required
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        placeholder="Contoh: Nomor rekening tidak sesuai dengan nama pemilik kost, mohon perbarui rekening lalu ajukan ulang."
                        disabled={isPending}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>
                  </>
                )}

                {modal.type === "UPLOAD_PROOF" && (
                  <>
                    <div className="rounded-xl border bg-muted/40 p-3.5 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Nominal Ditransfer</span>
                        <span className="font-bold text-emerald-600">
                          {formatRupiah(resolveNetAmount(modal.item))}
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        Tujuan: {modal.item.bankName} — {modal.item.accountNumber} a.n.{" "}
                        {modal.item.accountHolder}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="upload-proof-file" className="text-xs">
                        Pilih File Bukti Transfer * (JPG/PNG/WEBP/PDF maks 5MB)
                      </Label>
                      <Input
                        id="upload-proof-file"
                        type="file"
                        accept="image/*,application/pdf"
                        required
                        onChange={(e) =>
                          setProofFile(e.target.files?.[0] || null)
                        }
                        disabled={isPending}
                        className="text-xs"
                      />
                    </div>
                  </>
                )}

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => setModal(null)}
                    className="h-9 text-xs"
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    variant={modal.type === "REJECT" ? "destructive" : "default"}
                    className={cn(
                      "h-9 text-xs gap-1.5",
                      modal.type !== "REJECT" &&
                        "bg-emerald-600 hover:bg-emerald-700 text-white"
                    )}
                  >
                    {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {modal.type === "APPROVE"
                      ? "Konfirmasi Dana Sudah Ditransfer"
                      : modal.type === "REJECT"
                      ? "Tolak Pengajuan Pencairan"
                      : "Simpan Bukti Transfer"}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
