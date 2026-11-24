import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getDashboardStats, getRevenueChartData } from "@/src/repositories/dashboard.repo"
import { getKostWalletSummary } from "@/src/repositories/pencairan.repo"
import { getKostSubscriptionSummary } from "@/src/lib/subscription"
import { RevenueChart } from "@/src/components/dashboard/revenue-chart"
import {
  BedDouble,
  Wallet,
  ArrowDownRight,
  TrendingUp,
  Landmark,
  ExternalLink,
  Layers,
  AlertTriangle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LockedFeatureButton } from "@/src/components/subscription/subscription-promo-modal"

export default async function DashboardPage() {
  // Fetch data dari database (berjalan di Server)
  const [stats, chartData, walletSummary, subSummary] = await Promise.all([
    getDashboardStats(),
    getRevenueChartData(),
    getKostWalletSummary(),
    getKostSubscriptionSummary(),
  ])
  const netProfit = stats.revenue - stats.expenses

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold tracking-tight">
              Dashboard{walletSummary?.kost?.name ? ` — ${walletSummary.kost.name}` : ""}
            </h1>
            {subSummary && (
              <Link href="/dashboard/langganan">
                <Badge
                  variant="outline"
                  className={cn(
                    "font-semibold gap-1 cursor-pointer transition-colors",
                    subSummary.isExpiredOrSuspended || subSummary.isOverRoomQuota
                      ? "border-amber-500/70 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                      : "border-emerald-500/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  )}
                >
                  <Layers className="h-3 w-3" />
                  Paket {subSummary.subscription.plan.name} ({stats.totalRooms}/{subSummary.effectiveMaxRooms} Kamar)
                </Badge>
              </Link>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Ringkasan operasional, halaman publik, dan dompet kost Anda.
          </p>
        </div>

        {walletSummary?.kost && (
          <div className="flex flex-wrap items-center gap-2">
            {subSummary?.hasPublicListingAccess ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/kost/${walletSummary.kost.slug}`} target="_blank">
                  <ExternalLink className="h-4 w-4 mr-1.5" />
                  Lihat Website Kost
                </Link>
              </Button>
            ) : (
              <LockedFeatureButton
                featureKey="public_listing"
                currentPlanName={subSummary?.subscription.plan.name || "Gratis"}
                label="Website Pribadi Kost"
                variant="outline"
                size="sm"
                className="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
              />
            )}
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/langganan">
                <Layers className="h-4 w-4 mr-1.5 text-emerald-600" />
                Langganan SaaS
              </Link>
            </Button>
            <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
              <Link href="/dashboard/pencairan">
                <Landmark className="h-4 w-4 mr-1.5" />
                Saldo Gateway:{" "}
                {new Intl.NumberFormat("id-ID", {
                  style: "currency",
                  currency: "IDR",
                  maximumFractionDigits: 0,
                }).format(walletSummary.availableBalance)}
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Peringatan jika Masa Langganan Habis atau Jumlah Kamar Melebihi Kuota Aktif */}
      {subSummary && (subSummary.isExpiredOrSuspended || subSummary.isOverRoomQuota) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/30 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 space-y-0.5">
              <p className="font-bold">
                {subSummary.isExpiredOrSuspended
                  ? `Masa aktif Paket ${subSummary.subscription.plan.name} telah berakhir`
                  : `Jumlah kamar kost Anda (${stats.totalRooms} kamar) melebihi kuota aktif (${subSummary.effectiveMaxRooms} kamar)`}
              </p>
              <p className="text-amber-900/80 dark:text-amber-200/80">
                Data kamar dan penghuni Anda tetap aman (tidak dihapus), namun{" "}
                {subSummary.overQuotaRoomCount > 0
                  ? `${subSummary.overQuotaRoomCount} kamar yang melebihi kuota gratis dikunci sementara untuk check-in penghuni baru.`
                  : "penambahan kamar baru dikunci sementara."}
              </p>
            </div>
          </div>
          <Button
            asChild
            size="sm"
            className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
          >
            <Link href="/dashboard/langganan">Perpanjang / Upgrade Paket</Link>
          </Button>
        </div>
      )}

      {/* Grid Statistik Utama */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Laba Bersih */}
        <Card className={cn(
          "border-l-4 shadow-sm",
          netProfit >= 0 ? "border-l-emerald-500" : "border-l-rose-500"
        )}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Laba Bersih Bulan Ini</CardTitle>
            {netProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            ) : (
              <ArrowDownRight className="h-4 w-4 text-rose-500" />
            )}
          </CardHeader>
          <CardContent>
            <div className={cn(
              "text-2xl font-bold",
              netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            )}>
              {new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(netProfit)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Pendapatan sewa (prorata) dikurangi pengeluaran
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Pendapatan Sewa Prorata */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pendapatan Sewa (Prorata)</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(stats.revenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Hak sewa kamar aktif bulan ini
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Pengeluaran */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Pengeluaran</CardTitle>
            <ArrowDownRight className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">
              {new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(stats.expenses)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Biaya operasional bulan ini
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Kamar Terisi */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Okupansi Kamar</CardTitle>
            <BedDouble className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.occupiedRooms} / {stats.totalRooms} Kamar
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.totalRooms > 0 ? Math.round((stats.occupiedRooms / stats.totalRooms) * 100) : 0}% Tingkat Hunian
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Grid Grafik */}
      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="col-span-full lg:col-span-4">
          <CardHeader>
            <CardTitle>Grafik Pendapatan Tahun Ini</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <RevenueChart data={chartData} />
          </CardContent>
        </Card>

        <Card className="col-span-full lg:col-span-3">
          <CardHeader>
            <CardTitle>Ringkasan Hunian & Penghuni</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center">
                <div className="ml-4 space-y-1">
                  <p className="text-sm font-medium leading-none">Total Penghuni Aktif</p>
                  <p className="text-sm text-muted-foreground">Penyewa kamar terdaftar</p>
                </div>
                <div className="ml-auto font-medium">{stats.totalTenants} Orang</div>
              </div>
              <div className="flex items-center">
                <div className="ml-4 space-y-1">
                  <p className="text-sm font-medium leading-none text-green-500">Kamar Terisi</p>
                  <p className="text-sm text-muted-foreground">Kamar berpenghuni</p>
                </div>
                <div className="ml-auto font-medium">{stats.occupiedRooms}</div>
              </div>
              <div className="flex items-center">
                <div className="ml-4 space-y-1">
                  <p className="text-sm font-medium leading-none text-blue-500">Kamar Kosong</p>
                  <p className="text-sm text-muted-foreground">Kamar siap huni</p>
                </div>
                <div className="ml-auto font-medium">{stats.emptyRooms}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
