"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Building2,
  BedDouble,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  Power,
  Search,
  ShieldAlert,
  Layers,
  Users,
  XCircle,
} from "lucide-react"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import {
  changeSubscriptionPlan,
  toggleKostActiveBySuperAdmin,
  updateSubscriptionStatus,
} from "@/src/actions/subscription.action"
import {
  approveListing,
  deactivateListingBySuperAdmin,
  rejectListing,
} from "@/src/actions/promosi.action"

export interface AdminPlanOption {
  id: string
  name: string
  priceMonthly: number
  maxRooms: number
  maxLocations: number
  isActive: boolean
}

export interface AdminSubscriptionRow {
  subscriptionId: string
  kostId: string
  kostName: string
  kostSlug: string
  kostType: "PUTRI" | "PUTRA" | "CAMPUR"
  kostCity: string
  kostPhone: string
  kostAddress: string
  isKostActive: boolean
  ownerName: string
  ownerEmail: string
  planId: string
  planName: string
  planPriceMonthly: number
  maxRooms: number
  totalRooms: number
  occupiedRooms: number
  emptyRooms: number
  activeTenants: number
  activeListings: number
  status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED"
  startedAt: string
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  updatedAt: string
}

export interface AdminListingModerationRow {
  id: string
  title: string
  photoUrl: string | null
  pricePerMonth: number
  status: "DRAFT" | "PENDING" | "ACTIVE" | "REJECTED" | "INACTIVE"
  rejectionReason: string | null
  viewCount: number
  inquiryCount: number
  roomNumber: string | null
  roomStatus: "KOSONG" | "TERISI" | "MAINTENANCE" | null
  roomAvailable: boolean
  isPubliclyVisible: boolean
  kostId: string
  kostName: string
  kostSlug: string
  kostCity: string
  kostType: "PUTRI" | "PUTRA" | "CAMPUR"
  isKostActive: boolean
  ownerName: string
  ownerEmail: string
  planName: string
  updatedAt: string
}

const formatRupiah = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0)

const formatDateId = (iso: string | null) => {
  if (!iso) return "-"
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function SubscriptionsManagerClient({
  initialTab = "subscriptions",
  plans,
  subscriptions,
  listings,
}: {
  initialTab?: "subscriptions" | "listings"
  plans: AdminPlanOption[]
  subscriptions: AdminSubscriptionRow[]
  listings: AdminListingModerationRow[]
}) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<"subscriptions" | "listings">(
    initialTab
  )
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  // State Filter Tab Lokasi & Langganan
  const [subSearch, setSubSearch] = useState("")
  const [planFilter, setPlanFilter] = useState("ALL")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [kostVisibilityFilter, setKostVisibilityFilter] = useState("ALL")
  const [selectedDurationMap, setSelectedDurationMap] = useState<
    Record<string, number>
  >({})

  // State Filter Tab Moderasi Iklan
  const [listingSearch, setListingSearch] = useState("")
  const [listingStatusFilter, setListingStatusFilter] = useState("ALL")
  const [listingVisibilityFilter, setListingVisibilityFilter] = useState("ALL")

  // Modal Tolak Iklan
  const [rejectingListing, setRejectingListing] =
    useState<AdminListingModerationRow | null>(null)
  const [rejectReason, setRejectReason] = useState("")

  // KPI Metrics
  const kpis = useMemo(() => {
    const totalKost = subscriptions.length
    const activeKostCount = subscriptions.filter((s) => s.isKostActive).length
    const inactiveKostCount = totalKost - activeKostCount

    const totalRooms = subscriptions.reduce((sum, s) => sum + s.totalRooms, 0)
    const occupiedRooms = subscriptions.reduce(
      (sum, s) => sum + s.occupiedRooms,
      0
    )
    const occupancyRate =
      totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0

    const activeSubsCount = subscriptions.filter(
      (s) => s.status === "ACTIVE" || s.status === "TRIAL"
    ).length
    const estimatedMrr = subscriptions
      .filter((s) => s.status === "ACTIVE" || s.status === "TRIAL")
      .reduce((sum, s) => sum + s.planPriceMonthly, 0)

    const liveListingsCount = listings.filter((l) => l.isPubliclyVisible).length
    const autoHiddenOccupiedCount = listings.filter(
      (l) => l.status === "ACTIVE" && !l.roomAvailable
    ).length
    const pendingModerationCount = listings.filter(
      (l) => l.status === "PENDING"
    ).length

    return {
      totalKost,
      activeKostCount,
      inactiveKostCount,
      totalRooms,
      occupiedRooms,
      occupancyRate,
      activeSubsCount,
      estimatedMrr,
      liveListingsCount,
      autoHiddenOccupiedCount,
      pendingModerationCount,
    }
  }, [subscriptions, listings])

  const filteredSubscriptions = useMemo(() => {
    const q = subSearch.trim().toLowerCase()
    return subscriptions.filter((row) => {
      if (planFilter !== "ALL" && row.planId !== planFilter) return false
      if (statusFilter !== "ALL" && row.status !== statusFilter) return false
      if (kostVisibilityFilter === "AKTIF" && !row.isKostActive) return false
      if (kostVisibilityFilter === "NONAKTIF" && row.isKostActive) return false

      if (q) {
        const hay = [
          row.kostName,
          row.kostCity,
          row.kostSlug,
          row.ownerName,
          row.ownerEmail,
          row.kostPhone,
          row.planName,
        ]
          .join(" ")
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    subscriptions,
    subSearch,
    planFilter,
    statusFilter,
    kostVisibilityFilter,
  ])

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase()
    return listings.filter((item) => {
      if (
        listingStatusFilter !== "ALL" &&
        item.status !== listingStatusFilter
      ) {
        return false
      }
      if (
        listingVisibilityFilter === "TAYANG_PUBLIK" &&
        !item.isPubliclyVisible
      ) {
        return false
      }
      if (
        listingVisibilityFilter === "TERSEMBUNYI_TERISI" &&
        !(item.status === "ACTIVE" && !item.roomAvailable)
      ) {
        return false
      }

      if (q) {
        const hay = [
          item.title,
          item.kostName,
          item.kostCity,
          item.ownerName,
          item.ownerEmail,
          item.roomNumber || "",
          item.planName,
        ]
          .join(" ")
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    listings,
    listingSearch,
    listingStatusFilter,
    listingVisibilityFilter,
  ])

  const handleExportSubscriptionsCsv = () => {
    const headers = [
      "Nama Kost",
      "Tipe",
      "Kota",
      "Status Kost",
      "Pemilik",
      "Email Pemilik",
      "No WhatsApp",
      "Paket SaaS",
      "Harga Bulanan",
      "Status Langganan",
      "Berlaku Sampai",
      "Kamar Terisi",
      "Total Kamar",
      "Kuota Kamar Paket",
      "Iklan Aktif",
    ]
    const rows = filteredSubscriptions.map((s) => [
      s.kostName,
      s.kostType,
      s.kostCity,
      s.isKostActive ? "AKTIF" : "NONAKTIF",
      s.ownerName,
      s.ownerEmail,
      s.kostPhone,
      s.planName,
      String(s.planPriceMonthly),
      s.status,
      formatDateId(s.currentPeriodEnd || s.trialEndsAt),
      String(s.occupiedRooms),
      String(s.totalRooms),
      String(s.maxRooms),
      String(s.activeListings),
    ])

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) =>
          r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
        )
        .join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `lokasi-langganan-mitra-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const renderSubscriptionStatusBadge = (status: AdminSubscriptionRow["status"]) => {
    switch (status) {
      case "ACTIVE":
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
            AKTIF
          </Badge>
        )
      case "TRIAL":
        return (
          <Badge
            variant="secondary"
            className="bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
          >
            TRIAL 14 HARI
          </Badge>
        )
      case "PAST_DUE":
        return (
          <Badge
            variant="outline"
            className="border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          >
            JATUH TEMPO
          </Badge>
        )
      case "CANCELED":
      case "EXPIRED":
        return <Badge variant="destructive">{status}</Badge>
    }
  }

  const handlePlanChange = (
    sub: AdminSubscriptionRow,
    nextPlanId: string
  ) => {
    const durationDays = selectedDurationMap[sub.subscriptionId] || 30
    setFeedback(null)
    startTransition(async () => {
      const res = await changeSubscriptionPlan(
        sub.subscriptionId,
        nextPlanId,
        durationDays
      )
      if ("error" in res && res.error) {
        setFeedback({ type: "error", text: res.error })
        return
      }
      setFeedback({
        type: "success",
        text: `Paket langganan "${sub.kostName}" berhasil diperbarui.`,
      })
      router.refresh()
    })
  }

  const handleStatusChange = (
    sub: AdminSubscriptionRow,
    nextStatus: AdminSubscriptionRow["status"]
  ) => {
    setFeedback(null)
    startTransition(async () => {
      await updateSubscriptionStatus(sub.subscriptionId, nextStatus)
      setFeedback({
        type: "success",
        text: `Status langganan "${sub.kostName}" diubah menjadi ${nextStatus}.`,
      })
      router.refresh()
    })
  }

  const handleToggleKostActive = (sub: AdminSubscriptionRow) => {
    setFeedback(null)
    startTransition(async () => {
      const res = await toggleKostActiveBySuperAdmin(
        sub.kostId,
        !sub.isKostActive
      )
      if (!res.success) {
        setFeedback({
          type: "error",
          text: res.error || "Gagal mengubah visibilitas kost.",
        })
        return
      }
      setFeedback({
        type: "success",
        text: res.message || "Visibilitas kost diperbarui.",
      })
      router.refresh()
    })
  }

  const handleApproveListing = (item: AdminListingModerationRow) => {
    setFeedback(null)
    startTransition(async () => {
      const res = await approveListing(item.id)
      if (!res.success) {
        setFeedback({
          type: "error",
          text: res.error || "Gagal menyetujui iklan.",
        })
        return
      }
      setFeedback({
        type: "success",
        text: `Iklan "${item.title}" berhasil disetujui dan siap tayang publik.`,
      })
      router.refresh()
    })
  }

  const handleDeactivateListing = (item: AdminListingModerationRow) => {
    setFeedback(null)
    startTransition(async () => {
      const res = await deactivateListingBySuperAdmin(item.id)
      if (!res.success) {
        setFeedback({
          type: "error",
          text: res.error || "Gagal menonaktifkan iklan.",
        })
        return
      }
      setFeedback({
        type: "success",
        text: `Iklan "${item.title}" dinonaktifkan sementara.`,
      })
      router.refresh()
    })
  }

  const handleConfirmRejectListing = () => {
    if (!rejectingListing) return
    const target = rejectingListing
    const reason = rejectReason.trim()
    if (reason.length < 5) {
      setFeedback({
        type: "error",
        text: "Tuliskan alasan penolakan minimal 5 karakter agar pengelola dapat memperbaikinya.",
      })
      return
    }

    setFeedback(null)
    startTransition(async () => {
      const res = await rejectListing(target.id, reason)
      if (!res.success) {
        setFeedback({
          type: "error",
          text: res.error || "Gagal menolak iklan.",
        })
        return
      }
      setRejectingListing(null)
      setRejectReason("")
      setFeedback({
        type: "success",
        text: `Iklan "${target.title}" ditolak dan notifikasi perbaikan telah dikirim ke pemilik kost.`,
      })
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Lokasi Kost, Langganan &amp; Moderasi Iklan
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Kelola seluruh lokasi mitra kost, paket langganan SaaS, visibilitas direktori publik, serta moderasi iklan promosi kamar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportSubscriptionsCsv}
          >
            <Download className="h-4 w-4 mr-1.5" />
            Export CSV Mitra
          </Button>
          <Button
            asChild
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Link href="/super-admin/plans">
              <Layers className="h-4 w-4 mr-1.5" />
              Konfigurasi Paket SaaS
            </Link>
          </Button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={cn(
            "rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          )}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 4 Kartu KPI */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Lokasi Kost Mitra
            </CardTitle>
            <Building2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.totalKost} Lokasi</div>
            <p className="text-xs text-muted-foreground mt-1">
              {kpis.activeKostCount} aktif publik •{" "}
              {kpis.inactiveKostCount} dinonaktifkan
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Langganan Aktif &amp; MRR
            </CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(kpis.estimatedMrr)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {kpis.activeSubsCount} dari {kpis.totalKost} kost berstatus Aktif / Trial
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Okupansi Kamar Mitra
            </CardTitle>
            <BedDouble className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.occupancyRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {kpis.occupiedRooms} terisi dari {kpis.totalRooms} total kamar
            </p>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "shadow-2xs",
            kpis.pendingModerationCount > 0 && "border-l-4 border-l-amber-500"
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Iklan Promosi Kamar
            </CardTitle>
            <Megaphone className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {kpis.liveListingsCount} Tayang
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {kpis.autoHiddenOccupiedCount} disembunyikan (terisi) •{" "}
              {kpis.pendingModerationCount} menunggu review
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tab Selector */}
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "subscriptions" ? "default" : "outline"}
          onClick={() => setActiveTab("subscriptions")}
          className={cn(
            activeTab === "subscriptions" &&
              "bg-emerald-600 hover:bg-emerald-700 text-white"
          )}
        >
          <Building2 className="h-4 w-4 mr-1.5" />
          Lokasi Kost &amp; Langganan ({subscriptions.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "listings" ? "default" : "outline"}
          onClick={() => setActiveTab("listings")}
          className={cn(
            activeTab === "listings" &&
              "bg-emerald-600 hover:bg-emerald-700 text-white"
          )}
        >
          <Megaphone className="h-4 w-4 mr-1.5" />
          Moderasi Iklan Promosi ({listings.length})
          {kpis.pendingModerationCount > 0 && (
            <Badge className="ml-1.5 bg-amber-500 text-white text-[10px] px-1.5 py-0">
              {kpis.pendingModerationCount}
            </Badge>
          )}
        </Button>
      </div>

      {/* TAB 1: LOKASI KOST & LANGGANAN */}
      {activeTab === "subscriptions" && (
        <Card className="shadow-2xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg">
                  Daftar Lokasi Kost &amp; Langganan SaaS
                </CardTitle>
                <CardDescription>
                  Ubah paket langganan, masa aktif, maupun visibilitas setiap lokasi kost di direktori publik.
                </CardDescription>
              </div>
              <Badge variant="outline" className="w-fit">
                Menampilkan {filteredSubscriptions.length} dari{" "}
                {subscriptions.length} lokasi
              </Badge>
            </div>

            {/* Filter Bar */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari kost, kota, pemilik, email..."
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  className="pl-9 h-9 text-sm"
                />
              </div>

              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                aria-label="Filter Paket SaaS"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Paket SaaS</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    Paket {p.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter Status Langganan"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Status Langganan</option>
                <option value="ACTIVE">AKTIF</option>
                <option value="TRIAL">TRIAL 14 HARI</option>
                <option value="PAST_DUE">JATUH TEMPO</option>
                <option value="CANCELED">DITANGGUHKAN (CANCELED)</option>
                <option value="EXPIRED">KEDALUWARSA (EXPIRED)</option>
              </select>

              <select
                value={kostVisibilityFilter}
                onChange={(e) => setKostVisibilityFilter(e.target.value)}
                aria-label="Filter Visibilitas Kost"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Visibilitas Kost</option>
                <option value="AKTIF">Tampil Publik (Aktif)</option>
                <option value="NONAKTIF">Dinonaktifkan Sementara</option>
              </select>
            </div>
          </CardHeader>

          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lokasi Kost &amp; Visibilitas</TableHead>
                    <TableHead>Pemilik &amp; Kontak</TableHead>
                    <TableHead>Kamar &amp; Iklan</TableHead>
                    <TableHead>Paket &amp; Masa Aktif</TableHead>
                    <TableHead>Status SaaS</TableHead>
                    <TableHead className="text-right">
                      Kelola Langganan &amp; Kost
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubscriptions.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Tidak ada lokasi kost yang sesuai filter pencarian.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredSubscriptions.map((sub) => {
                      const overQuota = sub.totalRooms > sub.maxRooms
                      const selectedDur =
                        selectedDurationMap[sub.subscriptionId] || 30
                      return (
                        <TableRow
                          key={sub.subscriptionId}
                          className={cn(!sub.isKostActive && "bg-muted/30")}
                        >
                          <TableCell>
                            <div className="flex items-center gap-1.5 font-semibold text-sm">
                              <span>{sub.kostName}</span>
                              <Link
                                href={`/kost/${sub.kostSlug}`}
                                target="_blank"
                                className="text-emerald-600 hover:text-emerald-700"
                                title="Buka halaman publik kost"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {sub.kostCity} • Kost {sub.kostType}
                            </div>
                            <div className="mt-1.5">
                              {sub.isKostActive ? (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-emerald-300 text-emerald-700 dark:text-emerald-300"
                                >
                                  <Eye className="h-3 w-3 mr-1" />
                                  Aktif di Direktori
                                </Badge>
                              ) : (
                                <Badge
                                  variant="destructive"
                                  className="text-[10px]"
                                >
                                  <EyeOff className="h-3 w-3 mr-1" />
                                  Kost Dinonaktifkan
                                </Badge>
                              )}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="font-medium text-sm">
                              {sub.ownerName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {sub.ownerEmail}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              WA: {sub.kostPhone || "-"}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="text-xs font-medium flex items-center gap-1.5">
                              <BedDouble className="h-3.5 w-3.5 text-muted-foreground" />
                              <span
                                className={cn(
                                  overQuota && "text-amber-600 font-bold"
                                )}
                              >
                                {sub.totalRooms} / {sub.maxRooms} Kamar
                              </span>
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                              <Users className="h-3 w-3" />
                              <span>
                                {sub.occupiedRooms} terisi • {sub.emptyRooms}{" "}
                                kosong
                              </span>
                            </div>
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {sub.activeListings} iklan aktif
                            </div>
                          </TableCell>

                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                "font-semibold",
                                sub.planName === "Pro"
                                  ? "border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40"
                                  : sub.planName === "Basic"
                                  ? "border-blue-400 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40"
                                  : ""
                              )}
                            >
                              {sub.planName} (
                              {sub.planPriceMonthly === 0
                                ? "Gratis"
                                : `${formatRupiah(sub.planPriceMonthly)}/bln`}
                              )
                            </Badge>
                            <div className="text-[11px] text-muted-foreground mt-1">
                              {sub.currentPeriodEnd
                                ? `Berakhir: ${formatDateId(
                                    sub.currentPeriodEnd
                                  )}`
                                : sub.trialEndsAt
                                ? `Trial s/d: ${formatDateId(sub.trialEndsAt)}`
                                : "Tanpa batas waktu"}
                            </div>
                          </TableCell>

                          <TableCell>
                            {renderSubscriptionStatusBadge(sub.status)}
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <select
                                disabled={isPending}
                                value={selectedDur}
                                aria-label="Durasi aktif paket"
                                onChange={(e) =>
                                  setSelectedDurationMap((prev) => ({
                                    ...prev,
                                    [sub.subscriptionId]: Number(
                                      e.target.value
                                    ),
                                  }))
                                }
                                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                                title="Durasi saat mengganti paket"
                              >
                                <option value={30}>1 Bln</option>
                                <option value={90}>3 Bln</option>
                                <option value={180}>6 Bln</option>
                                <option value={365}>12 Bln</option>
                              </select>

                              <select
                                disabled={isPending}
                                value={sub.planId}
                                aria-label="Pilih paket SaaS"
                                onChange={(e) =>
                                  handlePlanChange(sub, e.target.value)
                                }
                                className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
                              >
                                {plans.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    Paket {p.name}
                                  </option>
                                ))}
                              </select>

                              {sub.status !== "ACTIVE" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleStatusChange(sub, "ACTIVE")
                                  }
                                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                  Aktifkan
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleStatusChange(sub, "CANCELED")
                                  }
                                  className="h-8 text-xs text-amber-700 border-amber-300 hover:bg-amber-50 dark:text-amber-300 dark:border-amber-800"
                                >
                                  Tangguhkan
                                </Button>
                              )}

                              <Button
                                type="button"
                                size="sm"
                                variant={
                                  sub.isKostActive ? "outline" : "default"
                                }
                                disabled={isPending}
                                onClick={() => handleToggleKostActive(sub)}
                                className={cn(
                                  "h-8 text-xs",
                                  sub.isKostActive
                                    ? "text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50"
                                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                                )}
                                title={
                                  sub.isKostActive
                                    ? "Sembunyikan lokasi kost ini dari halaman depan"
                                    : "Tampilkan kembali lokasi kost ini di halaman depan"
                                }
                              >
                                <Power className="h-3.5 w-3.5 mr-1" />
                                {sub.isKostActive
                                  ? "Nonaktifkan Kost"
                                  : "Aktifkan Kost"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: MODERASI IKLAN PROMOSI */}
      {activeTab === "listings" && (
        <Card className="shadow-2xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg">
                  Moderasi Iklan Promosi Kamar Kost
                </CardTitle>
                <CardDescription>
                  Pantau kelayakan foto, harga, ketersediaan kamar otomatis, serta setujui atau tolak iklan mitra.
                </CardDescription>
              </div>
              <Badge variant="outline" className="w-fit">
                Menampilkan {filteredListings.length} dari {listings.length}{" "}
                iklan
              </Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari judul iklan, kost, kamar, pemilik..."
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  className="pl-9 h-9 text-sm"
                />
              </div>

              <select
                value={listingStatusFilter}
                onChange={(e) => setListingStatusFilter(e.target.value)}
                aria-label="Filter Status Moderasi Iklan"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Status Moderasi</option>
                <option value="ACTIVE">Disetujui (ACTIVE)</option>
                <option value="PENDING">Menunggu Review (PENDING)</option>
                <option value="REJECTED">Ditolak (REJECTED)</option>
                <option value="INACTIVE">Nonaktif (INACTIVE)</option>
                <option value="DRAFT">Draft</option>
              </select>

              <select
                value={listingVisibilityFilter}
                onChange={(e) => setListingVisibilityFilter(e.target.value)}
                aria-label="Filter Ketersediaan Tayang"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Semua Status Tayang Publik</option>
                <option value="TAYANG_PUBLIK">
                  Sedang Tayang Publik (Kamar Kosong)
                </option>
                <option value="TERSEMBUNYI_TERISI">
                  Disembunyikan Otomatis (Kamar Terisi)
                </option>
              </select>
            </div>
          </CardHeader>

          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Iklan &amp; Kamar</TableHead>
                    <TableHead>Lokasi Kost &amp; Pemilik</TableHead>
                    <TableHead>Tarif &amp; Interaksi</TableHead>
                    <TableHead>Status Tayang</TableHead>
                    <TableHead className="text-right">Aksi Moderasi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredListings.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-28 text-center text-muted-foreground"
                      >
                        Tidak ada iklan promosi yang sesuai filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredListings.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex items-start gap-3">
                            {item.photoUrl ? (
                              <img
                                src={item.photoUrl}
                                alt={item.title}
                                className="h-12 w-16 rounded-md object-cover border shrink-0"
                              />
                            ) : (
                              <div className="h-12 w-16 rounded-md bg-muted flex items-center justify-center text-[10px] text-muted-foreground shrink-0">
                                Tanpa Foto
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-sm flex items-center gap-1.5">
                                <span className="line-clamp-1">
                                  {item.title}
                                </span>
                                <Link
                                  href={`/iklan/${item.id}`}
                                  target="_blank"
                                  className="text-emerald-600 hover:text-emerald-700 shrink-0"
                                  title="Buka halaman iklan"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                {item.roomNumber
                                  ? `Kamar ${item.roomNumber} (${item.roomStatus || "-"})`
                                  : "Tipe Kamar Umum"}
                              </div>
                              {item.rejectionReason && (
                                <div className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                                  Alasan tolak: {item.rejectionReason}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="font-medium text-sm">
                            {item.kostName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.kostCity} • {item.ownerName}
                          </div>
                          <Badge
                            variant="outline"
                            className="mt-1 text-[10px]"
                          >
                            Paket {item.planName}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <div className="font-semibold text-sm text-emerald-600 dark:text-emerald-400">
                            {formatRupiah(item.pricePerMonth)}
                            <span className="text-xs font-normal text-muted-foreground">
                              /bln
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {item.viewCount} dilihat • {item.inquiryCount}{" "}
                            peminat
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="space-y-1">
                            {item.status === "ACTIVE" ? (
                              <Badge className="bg-emerald-600 text-white">
                                ACTIVE
                              </Badge>
                            ) : item.status === "PENDING" ? (
                              <Badge className="bg-amber-500 text-white">
                                PENDING REVIEW
                              </Badge>
                            ) : item.status === "REJECTED" ? (
                              <Badge variant="destructive">DITOLAK</Badge>
                            ) : (
                              <Badge variant="secondary">{item.status}</Badge>
                            )}

                            <div className="text-[11px] text-muted-foreground">
                              {item.isPubliclyVisible
                                ? "Tayang di halaman depan"
                                : item.status === "ACTIVE" &&
                                  !item.roomAvailable
                                ? "Disembunyikan otomatis (Kamar Terisi)"
                                : !item.isKostActive
                                ? "Kost sedang nonaktif"
                                : "Tidak tampil di publik"}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {item.status !== "ACTIVE" && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleApproveListing(item)}
                                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                Setujui Tayang
                              </Button>
                            )}

                            {item.status === "ACTIVE" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => handleDeactivateListing(item)}
                                className="h-8 text-xs"
                              >
                                Nonaktifkan
                              </Button>
                            )}

                            {item.status !== "REJECTED" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => {
                                  setRejectingListing(item)
                                  setRejectReason(item.rejectionReason || "")
                                }}
                                className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50"
                              >
                                <XCircle className="h-3.5 w-3.5 mr-1" />
                                Tolak
                              </Button>
                            )}
                          </div>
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

      {/* Modal Alasan Penolakan Iklan */}
      {rejectingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border bg-background p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-base">
                  Tolak Iklan Promosi Kamar
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {rejectingListing.title} ({rejectingListing.kostName})
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">
                Alasan Penolakan / Catatan Perbaikan untuk Pengelola
              </label>
              <Textarea
                rows={3}
                placeholder="Contoh: Foto dalam kamar dan kamar mandi belum terlihat jelas, mohon unggah ulang foto asli..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => {
                  setRejectingListing(null)
                  setRejectReason("")
                }}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isPending}
                onClick={handleConfirmRejectListing}
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 mr-1.5" />
                )}
                Tolak &amp; Kirim Catatan
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
