"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BedDouble,
  Building2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Landmark,
  MessageSquare,
  Percent,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react"
import type {
  SuperAdminReportTransaction,
  SuperAdminReportsData,
} from "@/src/repositories/super-admin-reports.repo"
import { cn } from "@/lib/utils"

type ActiveTab = "OVERVIEW" | "PARTNERS" | "TRANSACTIONS"
type TxTypeFilter = "ALL" | SuperAdminReportTransaction["type"]
type PartnerSort = "GATEWAY_DESC" | "OCCUPANCY_DESC" | "WALLET_DESC" | "NAME_ASC"

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
]

const FULL_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

const PLAN_COLORS = ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#06b6d4"]

function formatRupiah(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0)
}

function formatCompactAxis(val: number) {
  const abs = Math.abs(val)
  if (abs >= 1_000_000) {
    const jt = val / 1_000_000
    return `Rp${Number.isInteger(jt) ? jt : jt.toFixed(1)}jt`
  }
  if (abs >= 1_000) {
    return `Rp${Math.round(val / 1_000)}rb`
  }
  return `Rp${val}`
}

function formatDateTimeId(iso: string) {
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

function escapeCsvCell(val: string | number | null | undefined) {
  const str = String(val ?? "")
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str
  return `"${safe.replace(/"/g, '""')}"`
}

function getTxTypeLabel(type: SuperAdminReportTransaction["type"]) {
  switch (type) {
    case "PROMO_BOOKING":
      return "Reservasi Promosi"
    case "REGULAR_PAYMENT":
      return "Tagihan Rutin Online"
    case "WITHDRAWAL":
      return "Pencairan ke Bank"
    case "SAAS_WALLET":
      return "Auto-Debit SaaS"
    case "REFUND":
      return "Refund Pembatalan"
  }
}

function getSubscriptionStatusBadge(status: string) {
  switch (status) {
    case "ACTIVE":
      return (
        <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
          AKTIF
        </Badge>
      )
    case "TRIAL":
      return (
        <Badge
          variant="secondary"
          className="bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 text-[10px]"
        >
          TRIAL
        </Badge>
      )
    case "PAST_DUE":
      return (
        <Badge
          variant="outline"
          className="border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 text-[10px]"
        >
          JATUH TEMPO
        </Badge>
      )
    default:
      return (
        <Badge variant="destructive" className="text-[10px]">
          {status}
        </Badge>
      )
  }
}

export function ReportsClient({ data }: { data: SuperAdminReportsData }) {
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>("OVERVIEW")
  const [selectedYear, setSelectedYear] = useState<string>("ALL")

  // Filter Tab Performa Mitra
  const [partnerSearch, setPartnerSearch] = useState("")
  const [cityFilter, setCityFilter] = useState("ALL")
  const [planFilter, setPlanFilter] = useState("ALL")
  const [partnerSort, setPartnerSort] = useState<PartnerSort>("GATEWAY_DESC")

  // Filter Tab Buku Besar Transaksi
  const [txSearch, setTxSearch] = useState("")
  const [txTypeFilter, setTxTypeFilter] = useState<TxTypeFilter>("ALL")
  const [showAllTx, setShowAllTx] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { snapshot, withdrawalFeeConfig } = data
  const chartYear =
    selectedYear === "ALL"
      ? data.availableYears[0] || new Date().getFullYear()
      : Number(selectedYear)

  const periodLabel =
    selectedYear === "ALL" ? "Semua Waktu" : `Tahun ${selectedYear}`

  // Transaksi sesuai filter tahun utama
  const periodTransactions = useMemo(() => {
    if (selectedYear === "ALL") return data.transactions
    const y = Number(selectedYear)
    return data.transactions.filter((t) => t.year === y)
  }, [data.transactions, selectedYear])

  // Ringkasan angka keuangan untuk periode terpilih
  const periodSummary = useMemo(() => {
    let promoCommission = 0
    let withdrawalFee = 0
    let saasWallet = 0
    let gatewayVolume = 0
    let gatewayCount = 0
    let promoCount = 0
    let promoDpCount = 0
    let promoFullCount = 0
    let bankWithdrawal = 0
    let bankWithdrawalCount = 0
    let refundApprovedTotal = 0
    let refundApprovedCount = 0
    let guaranteePenaltyRetained = 0

    for (const tx of periodTransactions) {
      if (tx.type === "PROMO_BOOKING") {
        gatewayVolume += tx.grossAmount
        gatewayCount += 1
        promoCount += 1
        promoCommission += tx.platformRevenue
        if (tx.bookingType === "DP") promoDpCount += 1
        else if (tx.bookingType === "FULL") promoFullCount += 1
      } else if (tx.type === "REGULAR_PAYMENT") {
        gatewayVolume += tx.grossAmount
        gatewayCount += 1
      } else if (tx.type === "WITHDRAWAL") {
        bankWithdrawal += tx.netAmount
        bankWithdrawalCount += 1
        withdrawalFee += tx.platformRevenue
      } else if (tx.type === "SAAS_WALLET") {
        saasWallet += tx.platformRevenue
      } else if (tx.type === "REFUND") {
        refundApprovedTotal += tx.netAmount
        refundApprovedCount += 1
        guaranteePenaltyRetained += tx.guaranteeAmount
      }
    }

    const platformRevenueAllTime =
      snapshot.estimatedMrr + promoCommission + withdrawalFee
    const platformRevenueSelectedYear =
      promoCommission + withdrawalFee + saasWallet

    return {
      promoCommission,
      withdrawalFee,
      saasWallet,
      gatewayVolume,
      gatewayCount,
      promoCount,
      promoDpCount,
      promoFullCount,
      bankWithdrawal,
      bankWithdrawalCount,
      refundApprovedTotal,
      refundApprovedCount,
      guaranteePenaltyRetained,
      headlineRevenue:
        selectedYear === "ALL"
          ? platformRevenueAllTime
          : platformRevenueSelectedYear,
    }
  }, [periodTransactions, selectedYear, snapshot.estimatedMrr])

  // Rekap 12 bulan (Jan - Des) untuk chartYear
  const monthlyBreakdown = useMemo(() => {
    const months = SHORT_MONTHS.map((shortName, idx) => ({
      monthNumber: idx + 1,
      name: shortName,
      fullName: FULL_MONTHS[idx],
      txCount: 0,
      gatewayVolume: 0,
      promoCommission: 0,
      withdrawalFee: 0,
      saasWallet: 0,
      bankWithdrawal: 0,
      refundTotal: 0,
    }))

    for (const tx of data.transactions) {
      if (tx.year !== chartYear) continue
      const row = months[tx.month - 1]
      if (!row) continue

      if (tx.type === "PROMO_BOOKING") {
        row.txCount += 1
        row.gatewayVolume += tx.grossAmount
        row.promoCommission += tx.platformRevenue
      } else if (tx.type === "REGULAR_PAYMENT") {
        row.txCount += 1
        row.gatewayVolume += tx.grossAmount
      } else if (tx.type === "WITHDRAWAL") {
        row.bankWithdrawal += tx.netAmount
        row.withdrawalFee += tx.platformRevenue
      } else if (tx.type === "SAAS_WALLET") {
        row.saasWallet += tx.platformRevenue
      } else if (tx.type === "REFUND") {
        row.refundTotal += tx.netAmount
      }
    }

    return months
  }, [data.transactions, chartYear])

  const monthlyTotals = useMemo(
    () =>
      monthlyBreakdown.reduce(
        (acc, m) => ({
          txCount: acc.txCount + m.txCount,
          gatewayVolume: acc.gatewayVolume + m.gatewayVolume,
          promoCommission: acc.promoCommission + m.promoCommission,
          withdrawalFee: acc.withdrawalFee + m.withdrawalFee,
          saasWallet: acc.saasWallet + m.saasWallet,
          bankWithdrawal: acc.bankWithdrawal + m.bankWithdrawal,
          refundTotal: acc.refundTotal + m.refundTotal,
        }),
        {
          txCount: 0,
          gatewayVolume: 0,
          promoCommission: 0,
          withdrawalFee: 0,
          saasWallet: 0,
          bankWithdrawal: 0,
          refundTotal: 0,
        }
      ),
    [monthlyBreakdown]
  )

  // Data Donut Charts
  const roomStatusChartData = useMemo(
    () => [
      { name: "Kamar Terisi", value: snapshot.occupiedRooms, color: "#10b981" },
      { name: "Kamar Kosong", value: snapshot.emptyRooms, color: "#3b82f6" },
      {
        name: "Perawatan",
        value: snapshot.maintenanceRooms,
        color: "#f59e0b",
      },
    ],
    [snapshot]
  )

  const planChartData = useMemo(
    () =>
      snapshot.planDistribution.map((p, idx) => ({
        name: p.name,
        value: p.count,
        mrr: p.mrr,
        color: PLAN_COLORS[idx % PLAN_COLORS.length],
      })),
    [snapshot.planDistribution]
  )

  // Filter & Sort Mitra Kost
  const cityOptions = useMemo(
    () =>
      Array.from(new Set(data.partnerReports.map((p) => p.kostCity))).sort(),
    [data.partnerReports]
  )
  const planOptions = useMemo(
    () =>
      Array.from(new Set(data.partnerReports.map((p) => p.planName))).sort(),
    [data.partnerReports]
  )

  const filteredPartners = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase()
    const list = data.partnerReports.filter((p) => {
      if (cityFilter !== "ALL" && p.kostCity !== cityFilter) return false
      if (planFilter !== "ALL" && p.planName !== planFilter) return false
      if (!q) return true
      return (
        p.kostName.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.ownerEmail.toLowerCase().includes(q) ||
        p.kostCity.toLowerCase().includes(q)
      )
    })

    return list.sort((a, b) => {
      if (partnerSort === "OCCUPANCY_DESC") {
        return b.occupancyRate - a.occupancyRate || b.occupiedRooms - a.occupiedRooms
      }
      if (partnerSort === "WALLET_DESC") {
        return b.availableBalance - a.availableBalance
      }
      if (partnerSort === "NAME_ASC") {
        return a.kostName.localeCompare(b.kostName, "id")
      }
      return b.gatewayVolumeTotal - a.gatewayVolumeTotal || b.promoFeeTotal - a.promoFeeTotal
    })
  }, [data.partnerReports, partnerSearch, cityFilter, planFilter, partnerSort])

  // Filter Buku Besar Transaksi
  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase()
    return periodTransactions.filter((t) => {
      if (txTypeFilter !== "ALL" && t.type !== txTypeFilter) return false
      if (!q) return true
      return (
        t.kostName.toLowerCase().includes(q) ||
        t.actorName.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.statusLabel.toLowerCase().includes(q)
      )
    })
  }, [periodTransactions, txTypeFilter, txSearch])

  const displayedTransactions = showAllTx
    ? filteredTransactions
    : filteredTransactions.slice(0, 50)

  const listingConversionRate =
    snapshot.listingStats.totalViews > 0
      ? (
          (snapshot.allTimeTotals.promoBookingsCount /
            snapshot.listingStats.totalViews) *
          100
        ).toFixed(1)
      : "0.0"

  // ======================== EXPORT HANDLERS ========================
  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    const printedAt = new Date().toLocaleString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    })

    doc.setFontSize(15)
    doc.text(
      `Laporan Statistik & Keuangan Platform — ${data.platformName}`,
      14,
      16
    )
    doc.setFontSize(9.5)
    doc.setTextColor(100)
    doc.text(`Periode Data: ${periodLabel} • Dicetak: ${printedAt} WIB`, 14, 22)
    doc.setTextColor(0)

    autoTable(doc, {
      startY: 27,
      head: [["Indikator Utama Platform", "Nilai / Keterangan"]],
      body: [
        [
          selectedYear === "ALL"
            ? "Pendapatan Platform (MRR + Komisi + Fee)"
            : `Pendapatan Transaksi Platform (${periodLabel})`,
          formatRupiah(periodSummary.headlineRevenue),
        ],
        [
          "Estimasi MRR Langganan SaaS Aktif",
          `${formatRupiah(snapshot.estimatedMrr)} / bulan (${snapshot.totalKosts} kost mitra)`,
        ],
        [
          `Perputaran Pembayaran Online (${periodSummary.gatewayCount} transaksi)`,
          formatRupiah(periodSummary.gatewayVolume),
        ],
        [
          "Komisi Promosi (5%)",
          `${formatRupiah(periodSummary.promoCommission)} (${periodSummary.promoCount} reservasi promosi)`,
        ],
        [
          "Fee Tarik Saldo Mitra",
          `${formatRupiah(periodSummary.withdrawalFee)} (tarif ${withdrawalFeeConfig.feePercent}%)`,
        ],
        [
          "Pencairan Ditransfer ke Mitra",
          `${formatRupiah(periodSummary.bankWithdrawal)} (${periodSummary.bankWithdrawalCount} penarikan)`,
        ],
        [
          "Refund Pembatalan Disetujui",
          `${formatRupiah(periodSummary.refundApprovedTotal)} (${periodSummary.refundApprovedCount} pembatalan)`,
        ],
        [
          "Okupansi Kamar Platform",
          `${snapshot.occupiedRooms} / ${snapshot.totalRooms} kamar (${snapshot.occupancyRate}%) • ${snapshot.activeTenants} penghuni aktif`,
        ],
        [
          "Saldo Dompet Mitra Saat Ini",
          `Siap Ditarik: ${formatRupiah(snapshot.walletOverview.totalAvailableBalance)} • Menunggu Masuk H+1: ${formatRupiah(snapshot.walletOverview.totalWaitingCheckInBalance)}`,
        ],
      ],
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [5, 150, 105] },
    })

    const afterSummaryY = (doc as any).lastAutoTable?.finalY
      ? (doc as any).lastAutoTable.finalY + 8
      : 115

    doc.setFontSize(11)
    doc.text(`Rekap Keuangan Bulanan (Tahun ${chartYear})`, 14, afterSummaryY)

    autoTable(doc, {
      startY: afterSummaryY + 3,
      head: [
        [
          "Bulan",
          "Jml Online",
          "Perputaran Online",
          "Komisi 5%",
          "Fee Tarik",
          "Ditransfer Mitra",
          "Refund",
        ],
      ],
      body: [
        ...monthlyBreakdown.map((m) => [
          m.fullName,
          String(m.txCount),
          formatRupiah(m.gatewayVolume),
          formatRupiah(m.promoCommission),
          formatRupiah(m.withdrawalFee),
          formatRupiah(m.bankWithdrawal),
          formatRupiah(m.refundTotal),
        ]),
        [
          "TOTAL",
          String(monthlyTotals.txCount),
          formatRupiah(monthlyTotals.gatewayVolume),
          formatRupiah(monthlyTotals.promoCommission),
          formatRupiah(monthlyTotals.withdrawalFee),
          formatRupiah(monthlyTotals.bankWithdrawal),
          formatRupiah(monthlyTotals.refundTotal),
        ],
      ],
      theme: "grid",
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [30, 41, 59] },
    })

    if (data.partnerReports.length > 0) {
      doc.addPage()
      doc.setFontSize(11)
      doc.text("Ringkasan Performa Mitra Kost & Dompet", 14, 16)

      autoTable(doc, {
        startY: 20,
        head: [
          [
            "Nama Kost",
            "Kota",
            "Paket",
            "Kamar Terisi",
            "Volume Online",
            "Komisi 5%",
            "Saldo Siap Ditarik",
          ],
        ],
        body: data.partnerReports.map((p) => [
          p.kostName,
          p.kostCity,
          `${p.planName} (${p.subscriptionStatus})`,
          `${p.occupiedRooms}/${p.totalRooms} (${p.occupancyRate}%)`,
          formatRupiah(p.gatewayVolumeTotal),
          formatRupiah(p.promoFeeTotal),
          formatRupiah(p.availableBalance),
        ]),
        theme: "grid",
        styles: { fontSize: 7.5, cellPadding: 2 },
        headStyles: { fillColor: [5, 150, 105] },
      })
    }

    const fileSuffix = selectedYear === "ALL" ? "Semua_Waktu" : selectedYear
    doc.save(`Laporan_Platform_${data.platformName.replace(/\s+/g, "_")}_${fileSuffix}.pdf`)
  }

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new()

    const summaryRows = [
      { Indikator: "Platform", Nilai: data.platformName },
      { Indikator: "Periode Laporan", Nilai: periodLabel },
      {
        Indikator:
          selectedYear === "ALL"
            ? "Pendapatan Platform (MRR + Komisi + Fee)"
            : `Pendapatan Transaksi (${periodLabel})`,
        Nilai: periodSummary.headlineRevenue,
      },
      { Indikator: "Estimasi MRR Langganan SaaS Aktif", Nilai: snapshot.estimatedMrr },
      { Indikator: "Perputaran Pembayaran Online (Rp)", Nilai: periodSummary.gatewayVolume },
      { Indikator: "Jumlah Transaksi Online", Nilai: periodSummary.gatewayCount },
      { Indikator: "Komisi Promosi 5% (Rp)", Nilai: periodSummary.promoCommission },
      { Indikator: "Fee Tarik Saldo Mitra (Rp)", Nilai: periodSummary.withdrawalFee },
      { Indikator: "Auto-Debit Langganan via Dompet (Rp)", Nilai: periodSummary.saasWallet },
      { Indikator: "Pencairan Ditransfer ke Bank Mitra (Rp)", Nilai: periodSummary.bankWithdrawal },
      { Indikator: "Refund Pembatalan Disetujui (Rp)", Nilai: periodSummary.refundApprovedTotal },
      {
        Indikator: "Potongan Uang Jaminan Rp 100.000 Tertahan (Rp)",
        Nilai: periodSummary.guaranteePenaltyRetained,
      },
      { Indikator: "Total Kost Mitra", Nilai: snapshot.totalKosts },
      { Indikator: "Total Kamar Terisi", Nilai: snapshot.occupiedRooms },
      { Indikator: "Total Seluruh Kamar", Nilai: snapshot.totalRooms },
      { Indikator: "Okupansi (%)", Nilai: snapshot.occupancyRate },
      {
        Indikator: "Total Saldo Siap Ditarik Mitra (Rp)",
        Nilai: snapshot.walletOverview.totalAvailableBalance,
      },
      {
        Indikator: "Total Saldo Menunggu Masuk H+1 (Rp)",
        Nilai: snapshot.walletOverview.totalWaitingCheckInBalance,
      },
    ]

    const monthlyRows = monthlyBreakdown.map((m) => ({
      Tahun: chartYear,
      Bulan: m.fullName,
      "Transaksi Online": m.txCount,
      "Perputaran Online (Rp)": m.gatewayVolume,
      "Komisi Promosi 5% (Rp)": m.promoCommission,
      "Fee Tarik Saldo (Rp)": m.withdrawalFee,
      "Langganan via Dompet (Rp)": m.saasWallet,
      "Pencairan Ditransfer (Rp)": m.bankWithdrawal,
      "Refund Selesai (Rp)": m.refundTotal,
    }))

    const partnerRows = data.partnerReports.map((p) => ({
      "Nama Kost": p.kostName,
      Kota: p.kostCity,
      Tipe: p.kostType,
      Pemilik: p.ownerName,
      "Email Pemilik": p.ownerEmail,
      "Paket SaaS": p.planName,
      "Status Langganan": p.subscriptionStatus,
      "Kamar Terisi": p.occupiedRooms,
      "Total Kamar": p.totalRooms,
      "Okupansi (%)": p.occupancyRate,
      "Iklan Aktif": p.activeListings,
      "Total Dilihat": p.totalViews,
      "Klik Tanya": p.totalInquiries,
      "Reservasi Promosi": p.promoBookingsCount,
      "Volume Online (Rp)": p.gatewayVolumeTotal,
      "Komisi Promosi 5% (Rp)": p.promoFeeTotal,
      "Sudah Ditarik (Rp)": p.withdrawalCompletedTotal,
      "Fee Tarik Saldo (Rp)": p.withdrawalFeeTotal,
      "Saldo Siap Ditarik (Rp)": p.availableBalance,
      "Menunggu Masuk H+1 (Rp)": p.waitingCheckInBalance,
    }))

    const txRows = filteredTransactions.map((t) => ({
      Tanggal: formatDateTimeId(t.dateIso),
      Jenis: getTxTypeLabel(t.type),
      "Nama Kost": t.kostName,
      "Penyewa / Pemilik": t.actorName,
      Keterangan: t.description,
      "Nominal Bruto (Rp)": t.grossAmount,
      "Pendapatan Platform (Rp)": t.platformRevenue,
      "Dana Bersih / Refund (Rp)": t.netAmount,
      "Jaminan / Potongan (Rp)": t.guaranteeAmount,
      Status: t.statusLabel,
    }))

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "Ringkasan")
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthlyRows), "Rekap Bulanan")
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(partnerRows), "Performa Mitra")
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txRows), "Daftar Transaksi")

    const fileSuffix = selectedYear === "ALL" ? "Semua_Waktu" : selectedYear
    XLSX.writeFile(
      wb,
      `Laporan_Statistik_${data.platformName.replace(/\s+/g, "_")}_${fileSuffix}.xlsx`
    )
  }

  const handleExportCsv = () => {
    const headers = [
      "Tanggal",
      "Jenis Transaksi",
      "Nama Kost",
      "Penyewa / Pemilik",
      "Keterangan",
      "Nominal Bruto (Rp)",
      "Pendapatan Platform (Rp)",
      "Dana Bersih / Refund (Rp)",
      "Jaminan / Potongan (Rp)",
      "Status",
    ]
    const rows = filteredTransactions.map((t) => [
      formatDateTimeId(t.dateIso),
      getTxTypeLabel(t.type),
      t.kostName,
      t.actorName,
      t.description,
      t.grossAmount,
      t.platformRevenue,
      t.netAmount,
      t.guaranteeAmount,
      t.statusLabel,
    ])
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ]
    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `transaksi-platform-${selectedYear === "ALL" ? "semua" : selectedYear}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Header & Kontrol Utama */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Statistik &amp; Laporan Platform
          </h1>
          <p className="text-muted-foreground mt-1">
            Ringkasan pendapatan platform, perputaran pembayaran online, okupansi kamar, performa mitra kost, serta ekspor laporan keuangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border bg-background px-2.5 h-9">
            <CalendarRange className="h-4 w-4 text-muted-foreground" />
            <select
              aria-label="Filter Tahun Laporan"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-transparent text-sm font-medium focus:outline-none"
            >
              <option value="ALL">Semua Waktu</option>
              {data.availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportPdf}
            className="h-9 text-rose-600 border-rose-500/40 hover:bg-rose-50 dark:hover:bg-rose-950/30 gap-1.5"
          >
            <FileText className="h-4 w-4" />
            Export PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            className="h-9 text-emerald-600 border-emerald-500/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 gap-1.5"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filteredTransactions.length === 0}
            className="h-9 gap-1.5"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button asChild variant="outline" size="sm" className="h-9">
            <Link href="/super-admin">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Ringkasan
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Kartu KPI Eksekutif */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {selectedYear === "ALL"
                ? "Pendapatan Platform (MRR + Fee)"
                : `Pendapatan Transaksi (${selectedYear})`}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(periodSummary.headlineRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              {selectedYear === "ALL" ? (
                <>
                  MRR: {formatRupiah(snapshot.estimatedMrr)} • Komisi 5%:{" "}
                  {formatRupiah(periodSummary.promoCommission)} • Fee Tarik:{" "}
                  {formatRupiah(periodSummary.withdrawalFee)}
                </>
              ) : (
                <>
                  Komisi 5%: {formatRupiah(periodSummary.promoCommission)} • Fee Tarik:{" "}
                  {formatRupiah(periodSummary.withdrawalFee)} • SaaS Dompet:{" "}
                  {formatRupiah(periodSummary.saasWallet)} (MRR aktif:{" "}
                  {formatRupiah(snapshot.estimatedMrr)}/bln)
                </>
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Perputaran Pembayaran Online
            </CardTitle>
            <CreditCard className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(periodSummary.gatewayVolume)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {periodSummary.gatewayCount} transaksi Payment Gateway ({periodLabel}) • Admin penghuni Rp 0
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Tingkat Hunian &amp; Mitra Kost
            </CardTitle>
            <BedDouble className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{snapshot.occupancyRate}% Terisi</div>
            <p className="text-xs text-muted-foreground mt-1">
              {snapshot.occupiedRooms} / {snapshot.totalRooms} kamar di{" "}
              {snapshot.totalKosts} kost mitra • {snapshot.activeTenants} penghuni aktif
            </p>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "shadow-xs",
            (snapshot.walletOverview.pendingWithdrawalCount > 0 ||
              snapshot.walletOverview.pendingRefundCount > 0) &&
              "border-l-4 border-l-amber-500"
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Status Dana Dompet Mitra
            </CardTitle>
            <Wallet className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(snapshot.walletOverview.totalAvailableBalance)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Siap Ditarik • Menunggu H+1 Masuk:{" "}
              <strong>
                {formatRupiah(snapshot.walletOverview.totalWaitingCheckInBalance)}
              </strong>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3 Tab Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 rounded-2xl border bg-card p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab("OVERVIEW")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "OVERVIEW"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "OVERVIEW"
                  ? "bg-white/15 text-white"
                  : "bg-emerald-500/10 text-emerald-600"
              )}
            >
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Ringkasan &amp; Grafik Keuangan
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "OVERVIEW"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Tren pendapatan platform &amp; arus dana dompet
              </p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("PARTNERS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "PARTNERS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "PARTNERS"
                  ? "bg-white/15 text-white"
                  : "bg-blue-500/10 text-blue-600"
              )}
            >
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Performa Mitra &amp; Okupansi
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "PARTNERS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Hunian kamar, paket SaaS &amp; iklan direktori
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "PARTNERS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {snapshot.totalKosts}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("TRANSACTIONS")}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
            activeTab === "TRANSACTIONS"
              ? "bg-emerald-600 text-white shadow-sm"
              : "hover:bg-muted text-muted-foreground hover:text-foreground"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                activeTab === "TRANSACTIONS"
                  ? "bg-white/15 text-white"
                  : "bg-amber-500/10 text-amber-600"
              )}
            >
              <Coins className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">
                Rekap Bulanan &amp; Transaksi
              </p>
              <p
                className={cn(
                  "text-[11px] truncate",
                  activeTab === "TRANSACTIONS"
                    ? "text-emerald-50/90"
                    : "text-muted-foreground"
                )}
              >
                Statistik reservasi, refund &amp; buku besar
              </p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 font-bold",
              activeTab === "TRANSACTIONS" &&
                "bg-white/20 text-white hover:bg-white/20"
            )}
          >
            {periodTransactions.length}
          </Badge>
        </button>
      </div>

      {/* ======================================================= */}
      {/* TAB 1: RINGKASAN & GRAFIK KEUANGAN                      */}
      {/* ======================================================= */}
      {activeTab === "OVERVIEW" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Grafik 1: Tren Pendapatan Platform Bulanan */}
            <Card className="shadow-xs">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                  Tren Pendapatan Platform Bulanan (Tahun {chartYear})
                </CardTitle>
                <CardDescription>
                  Komisi promosi 5%, fee tarik saldo pemilik kost, dan auto-debit langganan SaaS dari dompet kost.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {mounted ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={monthlyBreakdown}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        className="stroke-border/60"
                      />
                      <XAxis
                        dataKey="name"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={formatCompactAxis}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--card)",
                          color: "var(--card-foreground)",
                          border: "1px solid var(--border)",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                        formatter={(value: unknown) =>
                          formatRupiah(Number(value || 0))
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="promoCommission"
                        name="Komisi Promosi (5%)"
                        stackId="rev"
                        fill="#10b981"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="withdrawalFee"
                        name="Fee Tarik Saldo"
                        stackId="rev"
                        fill="#3b82f6"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="saasWallet"
                        name="Langganan via Dompet"
                        stackId="rev"
                        fill="#8b5cf6"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] animate-pulse rounded-xl bg-muted/40" />
                )}
              </CardContent>
            </Card>

            {/* Grafik 2: Arus Dana Pembayaran Online vs Pencairan & Refund */}
            <Card className="shadow-xs">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-blue-600" />
                  Arus Dana Online vs Pencairan Mitra &amp; Refund ({chartYear})
                </CardTitle>
                <CardDescription>
                  Perbandingan dana masuk dari Payment Gateway dengan pencairan yang ditransfer ke rekening mitra dan refund ke calon penyewa.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {mounted ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={monthlyBreakdown}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        className="stroke-border/60"
                      />
                      <XAxis
                        dataKey="name"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={formatCompactAxis}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--card)",
                          color: "var(--card-foreground)",
                          border: "1px solid var(--border)",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                        formatter={(value: unknown) =>
                          formatRupiah(Number(value || 0))
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Area
                        type="monotone"
                        dataKey="gatewayVolume"
                        name="Dana Masuk Online"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="bankWithdrawal"
                        name="Ditransfer ke Mitra"
                        stroke="#3b82f6"
                        fill="#3b82f6"
                        fillOpacity={0.14}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="refundTotal"
                        name="Refund Penyewa"
                        stroke="#f43f5e"
                        fill="#f43f5e"
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] animate-pulse rounded-xl bg-muted/40" />
                )}
              </CardContent>
            </Card>
          </div>

          {/* 2 Kartu Rincian yang Mudah Dipahami */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Kiri: Sumber Pendapatan Platform */}
            <Card className="shadow-xs">
              <CardHeader className="border-b border-border/60">
                <CardTitle className="text-base flex items-center gap-2">
                  <Coins className="h-4 w-4 text-emerald-600" />
                  Rincian Sumber Pendapatan Platform ({periodLabel})
                </CardTitle>
                <CardDescription>
                  Penjelasan pos pendapatan NgekostHub yang berjalan otomatis di sistem.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3 rounded-xl border bg-muted/20 p-3.5">
                  <div>
                    <p className="font-semibold text-foreground">
                      1. Langganan Paket SaaS Mitra (MRR Aktif)
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Estimasi pendapatan bulanan dari paket{" "}
                      {snapshot.subscriptionStatusCounts.active} kost aktif &amp;{" "}
                      {snapshot.subscriptionStatusCounts.trial} masa trial.
                      {periodSummary.saasWallet > 0
                        ? ` (Terbayar via potong dompet: ${formatRupiah(periodSummary.saasWallet)})`
                        : ""}
                    </p>
                  </div>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {formatRupiah(snapshot.estimatedMrr)}/bln
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl border bg-muted/20 p-3.5">
                  <div>
                    <p className="font-semibold text-foreground">
                      2. Komisi Promosi Kamar (5% dari Sewa)
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Otomatis dipotong dari {periodSummary.promoCount} reservasi iklan promosi yang berhasil masuk (uang jaminan Rp 100.000 tidak dikenai komisi).
                    </p>
                  </div>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {formatRupiah(periodSummary.promoCommission)}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl border bg-muted/20 p-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">
                        3. Fee Tarik Saldo Pemilik Kost
                      </p>
                      <Badge variant="outline" className="text-[10px] py-0">
                        {withdrawalFeeConfig.feePercent}%
                        {withdrawalFeeConfig.maxFeeCap > 0
                          ? ` (Maks ${formatRupiah(withdrawalFeeConfig.maxFeeCap)})`
                          : ""}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Diambil ringan saat mitra mencairkan saldo dari{" "}
                      {periodSummary.bankWithdrawalCount} penarikan selesai.{" "}
                      <Link
                        href="/super-admin/settings"
                        className="text-emerald-600 hover:underline font-medium inline-flex items-center gap-0.5"
                      >
                        <Settings className="h-3 w-3" /> Ubah tarif fee
                      </Link>
                    </p>
                  </div>
                  <span className="font-bold text-blue-600 dark:text-blue-400 shrink-0">
                    {formatRupiah(periodSummary.withdrawalFee)}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-3 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    <strong className="text-foreground">
                      Gratis biaya admin (Rp 0) untuk penghuni:
                    </strong>{" "}
                    calon penghuni dan penghuni tidak dikenakan biaya admin saat membayar sewa maupun DP via Payment Gateway.
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Kanan: Kondisi Dana Dompet Mitra & Antrean Aksi */}
            <Card className="shadow-xs">
              <CardHeader className="border-b border-border/60">
                <CardTitle className="text-base flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-amber-500" />
                  Kondisi Dana Dompet Mitra &amp; Antrean Verifikasi
                </CardTitle>
                <CardDescription>
                  Pemantauan dana pemilik kost di Dompet Pembayaran Online dan antrean proses oleh Super Admin.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-500/30 p-3.5">
                    <p className="text-xs text-muted-foreground">
                      Total Saldo Siap Ditarik Mitra
                    </p>
                    <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {formatRupiah(snapshot.walletOverview.totalAvailableBalance)}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Sudah melewati H+1 masuk kos &amp; bebas ditarik pemilik kost
                    </p>
                  </div>

                  <div className="rounded-xl border bg-amber-50/40 dark:bg-amber-950/20 border-amber-500/30 p-3.5">
                    <p className="text-xs text-muted-foreground">
                      Saldo Menunggu Penyewa Masuk (H+1)
                    </p>
                    <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                      {formatRupiah(
                        snapshot.walletOverview.totalWaitingCheckInBalance
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Dari {snapshot.walletOverview.totalWaitingCheckInCount}{" "}
                      reservasi aktif yang belum melewati H+1 tanggal masuk
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">
                        Antrean Pencairan Dana Mitra
                      </p>
                      <Badge
                        variant={
                          snapshot.walletOverview.pendingWithdrawalCount > 0
                            ? "default"
                            : "secondary"
                        }
                        className={cn(
                          "text-[10px]",
                          snapshot.walletOverview.pendingWithdrawalCount > 0 &&
                            "bg-amber-500 hover:bg-amber-500 text-white"
                        )}
                      >
                        {snapshot.walletOverview.pendingWithdrawalCount} Pengajuan
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Wajib ditransfer:{" "}
                      <strong>
                        {formatRupiah(
                          snapshot.walletOverview.pendingWithdrawalNet
                        )}
                      </strong>{" "}
                      (Bruto:{" "}
                      {formatRupiah(
                        snapshot.walletOverview.pendingWithdrawalGross
                      )}
                      )
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline" className="w-fit h-8 text-xs gap-1">
                    <Link href="/super-admin/pencairan">
                      Proses Pencairan
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground">
                        Antrean Pembatalan &amp; Refund Penyewa
                      </p>
                      <Badge
                        variant={
                          snapshot.walletOverview.pendingRefundCount > 0
                            ? "destructive"
                            : "secondary"
                        }
                        className="text-[10px]"
                      >
                        {snapshot.walletOverview.pendingRefundCount} Pengajuan
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Estimasi transfer refund:{" "}
                      <strong>
                        {formatRupiah(snapshot.walletOverview.pendingRefundAmount)}
                      </strong>
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline" className="w-fit h-8 text-xs gap-1">
                    <Link href="/super-admin/refunds">
                      Proses Refund
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB 2: PERFORMA MITRA KOST & OKUPANSI                   */}
      {/* ======================================================= */}
      {activeTab === "PARTNERS" && (
        <div className="space-y-6">
          {/* 2 Grafik Donut */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Donut 1: Okupansi Kamar & Sebaran Kost */}
            <Card className="shadow-xs">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-emerald-600" />
                  Status Okupansi Kamar &amp; Sebaran Kost
                </CardTitle>
                <CardDescription>
                  Total {snapshot.totalRooms} kamar di {snapshot.totalKosts} kost mitra (
                  {snapshot.activeKosts} kost aktif).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                  <div className="h-[220px]">
                    {mounted && snapshot.totalRooms > 0 ? (
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie
                            data={roomStatusChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={82}
                            paddingAngle={3}
                          >
                            {roomStatusChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "var(--card)",
                              color: "var(--card-foreground)",
                              border: "1px solid var(--border)",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                            formatter={(value: unknown) => `${Number(value || 0)} Kamar`}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground">
                        {snapshot.totalRooms === 0
                          ? "Belum ada data kamar"
                          : "Memuat grafik..."}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {roomStatusChartData.map((item) => {
                      const pct =
                        snapshot.totalRooms > 0
                          ? Math.round((item.value / snapshot.totalRooms) * 100)
                          : 0
                      return (
                        <div
                          key={item.name}
                          className="flex items-center justify-between rounded-lg border p-2.5"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="font-medium text-foreground">
                              {item.name}
                            </span>
                          </div>
                          <span className="font-bold">
                            {item.value} ({pct}%)
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Ringkasan Tipe & Kota Teratas */}
                <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t text-xs">
                  <div>
                    <p className="font-semibold text-muted-foreground mb-1.5">
                      Jenis Kost Terdaftar
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {snapshot.kostTypeDistribution.map((t) => (
                        <Badge key={t.type} variant="outline" className="text-[11px]">
                          Kost {t.type}: {t.count}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="font-semibold text-muted-foreground mb-1.5">
                      Kota Teratas
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {snapshot.cityDistribution.slice(0, 4).map((c) => (
                        <Badge key={c.city} variant="secondary" className="text-[11px]">
                          {c.city}: {c.kostCount} kost ({c.roomCount} kmr)
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Donut 2: Distribusi Paket SaaS & Performa Iklan */}
            <Card className="shadow-xs">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-blue-600" />
                  Distribusi Paket SaaS &amp; Performa Iklan Direktori
                </CardTitle>
                <CardDescription>
                  Status langganan {snapshot.totalKosts} kost mitra dan efektivitas halaman promosi.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                  <div className="h-[220px]">
                    {mounted && planChartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie
                            data={planChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={82}
                            paddingAngle={3}
                          >
                            {planChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "var(--card)",
                              color: "var(--card-foreground)",
                              border: "1px solid var(--border)",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                            formatter={(value: unknown) => `${Number(value || 0)} Kost`}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground">
                        {planChartData.length === 0
                          ? "Belum ada data langganan"
                          : "Memuat grafik..."}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 text-xs">
                    {planChartData.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-lg border p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <div>
                            <p className="font-medium text-foreground">
                              Paket {item.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              MRR: {formatRupiah(item.mrr)}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold">{item.value} kost</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Status Langganan & Statistik Iklan */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t text-xs">
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground block">Iklan Aktif</span>
                    <span className="font-bold text-sm text-emerald-600">
                      {snapshot.listingStats.active} / {snapshot.listingStats.total}
                    </span>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground block">Iklan Pending</span>
                    <span className="font-bold text-sm text-amber-600">
                      {snapshot.listingStats.pending}
                    </span>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground block">Total Dilihat</span>
                    <span className="font-bold text-sm flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                      {snapshot.listingStats.totalViews.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <span className="text-muted-foreground block">Klik Tanya Kost</span>
                    <span className="font-bold text-sm flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                      {snapshot.listingStats.totalInquiries.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tabel Performa Seluruh Mitra Kost */}
          <Card className="shadow-xs">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5 text-emerald-600" />
                  Kinerja Seluruh Mitra Kost ({filteredPartners.length})
                </CardTitle>
                <CardDescription>
                  Ringkasan hunian kamar, iklan direktori, omzet Payment Gateway, komisi platform, dan saldo dompet tiap lokasi kost.
                </CardDescription>
              </div>

              <div className="grid gap-3 md:grid-cols-12">
                <div className="relative md:col-span-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder="Cari nama kost, pemilik, kota, atau email..."
                    className="pl-9"
                  />
                </div>
                <select
                  aria-label="Filter kota mitra"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="flex h-9 w-full md:col-span-2 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
                >
                  <option value="ALL">Semua Kota</option>
                  {cityOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter paket langganan"
                  value={planFilter}
                  onChange={(e) => setPlanFilter(e.target.value)}
                  className="flex h-9 w-full md:col-span-3 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
                >
                  <option value="ALL">Semua Paket SaaS</option>
                  {planOptions.map((p) => (
                    <option key={p} value={p}>
                      Paket {p}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Urutkan mitra kost"
                  value={partnerSort}
                  onChange={(e) => setPartnerSort(e.target.value as PartnerSort)}
                  className="flex h-9 w-full md:col-span-3 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
                >
                  <option value="GATEWAY_DESC">Volume Online Tertinggi</option>
                  <option value="OCCUPANCY_DESC">Okupansi Tertinggi</option>
                  <option value="WALLET_DESC">Saldo Siap Ditarik Tertinggi</option>
                  <option value="NAME_ASC">Nama Kost (A - Z)</option>
                </select>
              </div>
            </CardHeader>

            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mitra Kost &amp; Pemilik</TableHead>
                      <TableHead>Paket &amp; Status</TableHead>
                      <TableHead>Okupansi Kamar</TableHead>
                      <TableHead>Performa Iklan</TableHead>
                      <TableHead className="text-right">Online &amp; Komisi 5%</TableHead>
                      <TableHead className="text-right">Sudah Cair &amp; Fee</TableHead>
                      <TableHead className="text-right">Saldo Dompet</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPartners.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Tidak ada mitra kost yang sesuai filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPartners.map((p) => (
                        <TableRow key={p.kostId}>
                          <TableCell>
                            <div className="font-semibold text-sm">{p.kostName}</div>
                            <div className="text-xs text-muted-foreground">
                              {p.kostCity} • Kost {p.kostType}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {p.ownerName} ({p.ownerEmail})
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="font-medium text-xs">
                                {p.planName} (
                                {p.planPriceMonthly === 0
                                  ? "Gratis"
                                  : `${formatRupiah(p.planPriceMonthly)}/bln`}
                                )
                              </div>
                              {getSubscriptionStatusBadge(p.subscriptionStatus)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="min-w-[130px] space-y-1">
                              <div className="flex justify-between text-xs font-medium">
                                <span>
                                  {p.occupiedRooms}/{p.totalRooms} Kamar
                                </span>
                                <span className="text-emerald-600 font-bold">
                                  {p.occupancyRate}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-emerald-600"
                                  style={{ width: `${Math.min(100, p.occupancyRate)}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="font-medium">
                              {p.activeListings} iklan aktif
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {p.totalViews.toLocaleString("id-ID")} dilihat •{" "}
                              {p.totalInquiries.toLocaleString("id-ID")} tanya
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            <div className="font-bold">
                              {formatRupiah(p.gatewayVolumeTotal)}
                            </div>
                            <div className="text-[11px] text-emerald-600">
                              Komisi ({p.promoBookingsCount}x): +
                              {formatRupiah(p.promoFeeTotal)}
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            <div className="font-semibold">
                              {formatRupiah(p.withdrawalCompletedTotal)}
                            </div>
                            <div className="text-[11px] text-blue-600">
                              Fee Tarik: +{formatRupiah(p.withdrawalFeeTotal)}
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatRupiah(p.availableBalance)}
                            </div>
                            {p.waitingCheckInBalance > 0 && (
                              <div className="text-[11px] text-amber-600">
                                H+1 ({p.waitingCheckInCount}x):{" "}
                                {formatRupiah(p.waitingCheckInBalance)}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB 3: REKAP BULANAN, RESERVASI & BUKU BESAR TRANSAKSI */}
      {/* ======================================================= */}
      {activeTab === "TRANSACTIONS" && (
        <div className="space-y-6">
          {/* 4 Kartu Mini Statistik Reservasi & Refund */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Reservasi Promosi ({periodLabel})
                </CardTitle>
                <Building2 className="h-4 w-4 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {periodSummary.promoCount} Booking
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  DP 30%: {periodSummary.promoDpCount} • Lunas 100%:{" "}
                  {periodSummary.promoFullCount}
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Rasio Kunjungan → Booking
                </CardTitle>
                <Percent className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{listingConversionRate}%</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {snapshot.allTimeTotals.promoBookingsCount} reservasi dari{" "}
                  {snapshot.listingStats.totalViews.toLocaleString("id-ID")} views iklan
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Refund Disetujui ({periodLabel})
                </CardTitle>
                <RotateCcw className="h-4 w-4 text-rose-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                  {formatRupiah(periodSummary.refundApprovedTotal)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {periodSummary.refundApprovedCount} pembatalan telah dikembalikan ke penyewa
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Potongan Uang Jaminan Rp 100rb
                </CardTitle>
                <Clock className="h-4 w-4 text-amber-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {formatRupiah(periodSummary.guaranteePenaltyRetained)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Akumulasi potongan uang jaminan dari reservasi yang dibatalkan
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Tabel Rekap Keuangan Bulanan */}
          <Card className="shadow-xs">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-emerald-600" />
                Rekap Keuangan Bulanan Platform (Tahun {chartYear})
              </CardTitle>
              <CardDescription>
                Ringkasan pemasukan, komisi, fee tarik saldo, pencairan ke rekening mitra, dan refund per bulan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bulan</TableHead>
                      <TableHead className="text-right">Jml Online</TableHead>
                      <TableHead className="text-right">Perputaran Online</TableHead>
                      <TableHead className="text-right">Komisi Promosi (5%)</TableHead>
                      <TableHead className="text-right">Fee Tarik Saldo</TableHead>
                      <TableHead className="text-right">Ditransfer ke Mitra</TableHead>
                      <TableHead className="text-right">Refund Selesai</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthlyBreakdown.map((m) => (
                      <TableRow key={m.monthNumber}>
                        <TableCell className="font-medium">{m.fullName}</TableCell>
                        <TableCell className="text-right">{m.txCount}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatRupiah(m.gatewayVolume)}
                        </TableCell>
                        <TableCell className="text-right text-emerald-600 font-semibold">
                          {formatRupiah(m.promoCommission)}
                        </TableCell>
                        <TableCell className="text-right text-blue-600 font-semibold">
                          {formatRupiah(m.withdrawalFee)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatRupiah(m.bankWithdrawal)}
                        </TableCell>
                        <TableCell className="text-right text-rose-600">
                          {formatRupiah(m.refundTotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell>TOTAL {chartYear}</TableCell>
                      <TableCell className="text-right">
                        {monthlyTotals.txCount}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatRupiah(monthlyTotals.gatewayVolume)}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600">
                        {formatRupiah(monthlyTotals.promoCommission)}
                      </TableCell>
                      <TableCell className="text-right text-blue-600">
                        {formatRupiah(monthlyTotals.withdrawalFee)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatRupiah(monthlyTotals.bankWithdrawal)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600">
                        {formatRupiah(monthlyTotals.refundTotal)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Buku Besar Transaksi Platform */}
          <Card className="shadow-xs">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Buku Besar Transaksi Platform ({filteredTransactions.length})
                </CardTitle>
                <CardDescription>
                  Riwayat rinci pembayaran online, komisi promosi, penarikan dana mitra, auto-debit langganan SaaS, dan refund ({periodLabel}).
                </CardDescription>
              </div>

              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={txSearch}
                    onChange={(e) => {
                      setTxSearch(e.target.value)
                      setShowAllTx(false)
                    }}
                    placeholder="Cari nama kost, penyewa, pemilik, atau keterangan..."
                    className="pl-9"
                  />
                </div>
                <select
                  aria-label="Filter jenis transaksi"
                  value={txTypeFilter}
                  onChange={(e) => {
                    setTxTypeFilter(e.target.value as TxTypeFilter)
                    setShowAllTx(false)
                  }}
                  className="flex h-9 w-full md:w-64 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
                >
                  <option value="ALL">Semua Jenis Transaksi</option>
                  <option value="PROMO_BOOKING">Reservasi Promosi</option>
                  <option value="REGULAR_PAYMENT">Tagihan Rutin Online</option>
                  <option value="WITHDRAWAL">Pencairan Bank Mitra</option>
                  <option value="SAAS_WALLET">Auto-Debit Langganan SaaS</option>
                  <option value="REFUND">Refund Pembatalan</option>
                </select>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead>Mitra Kost &amp; Pihak Terkait</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead className="text-right">Nominal Bruto</TableHead>
                      <TableHead className="text-right">Pendapatan Platform</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayedTransactions.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Belum ada transaksi yang sesuai filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      displayedTransactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDateTimeId(tx.dateIso)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] whitespace-nowrap",
                                tx.type === "PROMO_BOOKING" &&
                                  "border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
                                tx.type === "WITHDRAWAL" &&
                                  "border-blue-500/40 text-blue-700 dark:text-blue-300",
                                tx.type === "SAAS_WALLET" &&
                                  "border-purple-500/40 text-purple-700 dark:text-purple-300",
                                tx.type === "REFUND" &&
                                  "border-rose-500/40 text-rose-700 dark:text-rose-300"
                              )}
                            >
                              {getTxTypeLabel(tx.type)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-semibold text-xs">{tx.kostName}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {tx.actorName}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs max-w-[300px]">
                            {tx.description}
                          </TableCell>
                          <TableCell className="text-right text-xs font-semibold whitespace-nowrap">
                            {formatRupiah(
                              tx.type === "REFUND" ? tx.netAmount : tx.grossAmount
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs font-bold whitespace-nowrap">
                            {tx.platformRevenue > 0 ? (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                +{formatRupiah(tx.platformRevenue)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Rp 0</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px] whitespace-nowrap">
                              {tx.statusLabel}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {filteredTransactions.length > 50 && (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAllTx((prev) => !prev)}
                  >
                    {showAllTx
                      ? "Tampilkan 50 Transaksi Terbaru Saja"
                      : `Tampilkan Semua (${filteredTransactions.length} Transaksi)`}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
