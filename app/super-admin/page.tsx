import { redirect } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/src/lib/supabase/server"
import prisma from "@/lib/prisma"
import { ensureAllKostSubscriptions } from "@/src/lib/subscription"
import {
  SUBSCRIPTION_FEATURE_LABELS,
  getPlanCyclePricing,
} from "@/src/lib/subscription-features"
import { SubscriptionActions, WithdrawalAdminActions } from "./subscription-actions"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Building2,
  Users,
  BedDouble,
  CreditCard,
  Wallet,
  ExternalLink,
  CheckCircle2,
  Layers,
  Settings,
  Clock,
  Landmark,
  RotateCcw,
  BarChart3,
} from "lucide-react"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

export default async function SuperAdminPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  await ensureAllKostSubscriptions()

  const [plans, subscriptions, users, kostCount, roomCount, tenantCount, withdrawals, promoStats, pendingRefundCount] =
    await Promise.all([
      prisma.subscriptionPlan.findMany({
        orderBy: [{ priceMonthly: "asc" }, { createdAt: "asc" }],
      }),
      prisma.kostSubscription.findMany({
        where: {
          kost: {
            owner: { role: { not: "SUPER_ADMIN" } },
          },
        },
        include: {
          kost: {
            include: {
              owner: true,
              _count: { select: { rooms: true } },
            },
          },
          plan: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          _count: { select: { kosts: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.kost.count({
        where: { owner: { role: { not: "SUPER_ADMIN" } } },
      }),
      prisma.room.count(),
      prisma.tenant.count({ where: { status: "AKTIF" } }),
      prisma.withdrawal.findMany({
        include: {
          kost: {
            include: {
              owner: {
                select: { name: true, email: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.aggregate({
        _sum: { platformFee: true },
        _count: { id: true },
        where: {
          isPromotionBooking: true,
          status: { in: ["LUNAS", "SEBAGIAN"] },
        },
      }),
      prisma.payment.count({
        where: { refundStatus: "REQUESTED" },
      }),
    ])

  const totalPromoCommission = promoStats._sum.platformFee || 0
  const totalPromoBookings = promoStats._count.id || 0

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)

  const estimatedMrr = subscriptions
    .filter((s) => s.status === "ACTIVE" || s.status === "TRIAL")
    .reduce((sum, s) => sum + (s.plan?.priceMonthly || 0), 0)

  const pendingWithdrawals = withdrawals.filter(
    (w) => w.status === "PENDING" || w.status === "DIPROSES"
  )
  const resolveWithdrawalNet = (w: (typeof withdrawals)[number]) =>
    w.netAmount && w.netAmount > 0
      ? w.netAmount
      : (w.feeAmount || 0) > 0
      ? Math.max(0, w.amount - (w.feeAmount || 0))
      : w.amount

  const pendingWithdrawalTotal = pendingWithdrawals.reduce((sum, w) => sum + w.amount, 0)
  const pendingWithdrawalNetTotal = pendingWithdrawals.reduce(
    (sum, w) => sum + resolveWithdrawalNet(w),
    0
  )
  const completedWithdrawalsWithFee = withdrawals.filter(
    (w) => w.status === "SELESAI" && (w.feeAmount || 0) > 0
  )
  const totalWithdrawalFeeRevenue = completedWithdrawalsWithFee.reduce(
    (sum, w) => sum + (w.feeAmount || 0),
    0
  )
  const completedWithdrawalFeeCount = completedWithdrawalsWithFee.length

  const getStatusBadge = (status: string) => {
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
            className="bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200"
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
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="space-y-8">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Control Center Platform</h1>
          <p className="text-muted-foreground">
            Pantau seluruh mitra pengelola kost, langganan SaaS, dan pencairan dana Payment Gateway.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/" target="_blank">
              <ExternalLink className="h-4 w-4 mr-1.5" />
              Direktori Publik
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/super-admin/reports">
              <BarChart3 className="h-4 w-4 mr-1.5 text-emerald-600" />
              Statistik &amp; Laporan
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/super-admin/refunds">
              <RotateCcw className="h-4 w-4 mr-1.5 text-amber-600" />
              Pembatalan &amp; Refund
              {pendingRefundCount > 0 && (
                <Badge className="ml-1.5 bg-amber-500 text-white text-[10px] px-1.5 py-0">
                  {pendingRefundCount}
                </Badge>
              )}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/super-admin/pencairan">
              <Wallet className="h-4 w-4 mr-1.5 text-emerald-600" />
              Pencairan Mitra
              {pendingWithdrawals.length > 0 && (
                <Badge className="ml-1.5 bg-amber-500 text-white text-[10px] px-1.5 py-0">
                  {pendingWithdrawals.length}
                </Badge>
              )}
            </Link>
          </Button>
          <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
            <Link href="/super-admin/settings">
              <Settings className="h-4 w-4 mr-1.5" />
              Pengaturan Platform
            </Link>
          </Button>
        </div>
      </div>

      {/* Ringkasan Statistik Utama (#reports) */}
      <section id="reports" className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Lokasi Kost</CardTitle>
            <Building2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kostCount} Kost</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total {roomCount} kamar terdaftar di platform
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pengguna & Penghuni</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{users.length} Akun</div>
            <p className="text-xs text-muted-foreground mt-1">
              {tenantCount} penghuni kost berstatus aktif
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pendapatan Platform (MRR + Fee)</CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(estimatedMrr + totalPromoCommission + totalWithdrawalFeeRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Langganan: {formatRupiah(estimatedMrr)} • Komisi Promosi ({totalPromoBookings}):{" "}
              {formatRupiah(totalPromoCommission)} • Fee Tarik Saldo ({completedWithdrawalFeeCount}):{" "}
              {formatRupiah(totalWithdrawalFeeRevenue)}
            </p>
          </CardContent>
        </Card>

        <Card
          className={cn(
            pendingWithdrawals.length > 0 && "border-l-4 border-l-amber-500"
          )}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Antrean Pencairan Mitra</CardTitle>
            <Wallet className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(pendingWithdrawalNetTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {pendingWithdrawals.length} pengajuan menunggu transfer
              {pendingWithdrawalTotal > pendingWithdrawalNetTotal
                ? ` (Tarik saldo: ${formatRupiah(pendingWithdrawalTotal)})`
                : ""}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Tabel Lokasi Kost & Langganan (#subscriptions) */}
      <section id="subscriptions">
        <Card className="shadow-xs">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building2 className="h-5 w-5 text-emerald-600" />
                  Lokasi Kost & Status Langganan SaaS
                </CardTitle>
                <CardDescription>
                  Atur paket langganan (`Gratis`, `Basic`, `Pro`) serta status aktif setiap lokasi kost.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="w-fit">
                  {subscriptions.length} Lokasi Terdaftar
                </Badge>
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <Link href="/super-admin/subscriptions">
                    <Building2 className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                    Kelola Lokasi &amp; Moderasi Iklan
                  </Link>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Kost & Kota</TableHead>
                    <TableHead>Pemilik / Pengelola</TableHead>
                    <TableHead>Kuota Kamar</TableHead>
                    <TableHead>Paket SaaS</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Kelola Paket & Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subscriptions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        Belum ada lokasi kost terdaftar.
                      </TableCell>
                    </TableRow>
                  ) : (
                    subscriptions.map((sub) => {
                      const usedRooms = sub.kost._count.rooms
                      const maxRooms = sub.plan.maxRooms
                      return (
                        <TableRow key={sub.id}>
                          <TableCell>
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{sub.kost.name}</span>
                              <Link
                                href={`/kost/${sub.kost.slug}`}
                                target="_blank"
                                className="text-emerald-600 hover:text-emerald-700"
                                title="Lihat halaman publik kost"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {sub.kost.city} • Kost {sub.kost.type}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-sm">{sub.kost.owner.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {sub.kost.owner.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 text-xs font-medium">
                              <BedDouble className="h-3.5 w-3.5 text-muted-foreground" />
                              <span
                                className={cn(
                                  usedRooms >= maxRooms && "text-amber-600 font-bold"
                                )}
                              >
                                {usedRooms} / {maxRooms} Kamar
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                "font-semibold",
                                sub.plan.name === "Pro"
                                  ? "border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40"
                                  : sub.plan.name === "Basic"
                                  ? "border-blue-400 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40"
                                  : ""
                              )}
                            >
                              {sub.plan.name} (
                              {sub.plan.priceMonthly === 0
                                ? "Gratis"
                                : `${formatRupiah(sub.plan.priceMonthly)}/bln`}
                              )
                            </Badge>
                          </TableCell>
                          <TableCell>{getStatusBadge(sub.status)}</TableCell>
                          <TableCell className="text-right">
                            <SubscriptionActions
                              subscriptionId={sub.id}
                              currentPlanId={sub.planId}
                              currentStatus={sub.status}
                              plans={plans}
                            />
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
      </section>

      {/* Tabel Persetujuan Pencairan Dana Mitra (#withdrawals) */}
      <section id="withdrawals">
        <Card className="shadow-xs">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Landmark className="h-5 w-5 text-emerald-600" />
                  Permintaan Pencairan Dana Mitra Kost (Dompet Pembayaran Online)
                </CardTitle>
                <CardDescription>
                  Daftar penarikan saldo Payment Gateway dari pengelola kost ke rekening bank masing-masing.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={pendingWithdrawals.length > 0 ? "default" : "secondary"}
                  className={cn(
                    pendingWithdrawals.length > 0 && "bg-amber-500 hover:bg-amber-500 text-white"
                  )}
                >
                  {pendingWithdrawals.length} Menunggu Pencairan
                </Badge>
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <Link href="/super-admin/pencairan">
                    <Wallet className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                    Kelola Pencairan Mitra
                  </Link>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Mitra Kost & Pengelola</TableHead>
                    <TableHead>Rekening Tujuan</TableHead>
                    <TableHead>Nominal Pencairan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Verifikasi Transfer</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawals.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        Belum ada pengajuan pencairan dana dari mitra kost.
                      </TableCell>
                    </TableRow>
                  ) : (
                    withdrawals.slice(0, 6).map((w) => (
                      <TableRow key={w.id}>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(w.requestedAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold text-sm">{w.kost.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {w.kost.owner.name} ({w.kost.owner.email})
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-semibold">{w.bankName}</div>
                          <div className="text-xs font-mono text-foreground">
                            {w.accountNumber} — a.n. {w.accountHolder}
                          </div>
                          {w.notes && (
                            <div className="text-[11px] text-muted-foreground mt-0.5 whitespace-pre-line">
                              Catatan: {w.notes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-emerald-600 dark:text-emerald-400">
                            {formatRupiah(resolveWithdrawalNet(w))}
                          </div>
                          {(w.feeAmount || 0) > 0 && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              Tarik: {formatRupiah(w.amount)} • Fee ({w.feePercent || 0}%): +{formatRupiah(w.feeAmount || 0)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {w.status === "SELESAI" ? (
                            <Badge className="bg-emerald-600 text-white">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Ditransfer
                            </Badge>
                          ) : w.status === "DITOLAK" ? (
                            <Badge variant="destructive">Ditolak</Badge>
                          ) : w.status === "DIPROSES" ? (
                            <Badge
                              variant="secondary"
                              className="bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
                            >
                              <Clock className="h-3 w-3 mr-1" /> Diproses
                            </Badge>
                          ) : (
                            <Badge
                              variant="secondary"
                              className="bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                            >
                              <Clock className="h-3 w-3 mr-1" /> Menunggu
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <WithdrawalAdminActions withdrawalId={w.id} status={w.status} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground pt-3">
              <span>
                Menampilkan {Math.min(6, withdrawals.length)} dari {withdrawals.length} pengajuan pencairan.
              </span>
              <Link
                href="/super-admin/pencairan"
                className="font-medium text-emerald-600 hover:underline"
              >
                Lihat semua pengajuan &amp; audit dompet mitra →
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Daftar Paket Langganan SaaS (#plans) */}
      <section id="plans" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <Layers className="h-5 w-5 text-emerald-600" />
              Daftar Paket Langganan SaaS
            </h2>
            <p className="text-sm text-muted-foreground">
              Konfigurasi kuota lokasi, kuota kamar, harga, dan fitur yang didapatkan oleh pengelola kost.
            </p>
          </div>
          <Button asChild size="sm" className="w-fit bg-emerald-600 hover:bg-emerald-700 text-white">
            <Link href="/super-admin/plans">
              <Settings className="h-4 w-4 mr-1.5" />
              Kelola &amp; Kustomisasi Paket
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {plans
            .filter((p) => p.isActive)
            .map((plan) => {
            const isPro = plan.name === "Pro"
            return (
              <Card
                key={plan.id}
                className={cn(
                  "relative flex flex-col justify-between shadow-xs",
                  isPro && "border-emerald-500 ring-1 ring-emerald-500/30"
                )}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{plan.name}</CardTitle>
                    {isPro && (
                      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
                        TERPOPULER
                      </Badge>
                    )}
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-2 space-y-1.5">
                    <div>
                      <span className="text-3xl font-extrabold">
                        {plan.priceMonthly === 0 ? "Gratis" : formatRupiah(plan.priceMonthly)}
                      </span>
                      {plan.priceMonthly > 0 && (
                        <span className="text-xs text-muted-foreground"> / 1 bulan</span>
                      )}
                    </div>
                    {plan.priceMonthly > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        3 Bln: {formatRupiah(getPlanCyclePricing(plan, "quarterly").price)} •{" "}
                        6 Bln: {formatRupiah(getPlanCyclePricing(plan, "semiannual").price)} •{" "}
                        12 Bln: {formatRupiah(getPlanCyclePricing(plan, "yearly").price)}
                      </p>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-center text-xs">
                    <div>
                      <p className="font-bold text-foreground">{plan.maxLocations}</p>
                      <p className="text-[11px] text-muted-foreground">Lokasi</p>
                    </div>
                    <div className="border-x border-border/60">
                      <p className="font-bold text-foreground">{plan.maxRooms}</p>
                      <p className="text-[11px] text-muted-foreground">Kamar</p>
                    </div>
                    <div>
                      <p className="font-bold text-foreground">{plan.maxStaff}</p>
                      <p className="text-[11px] text-muted-foreground">Pengelola</p>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <p className="font-semibold text-foreground">Fitur Termasuk:</p>
                    {plan.enabledFeatures.length === 0 ? (
                      <p className="text-muted-foreground">
                        • Manajemen dasar kamar, penghuni, dan pembayaran tunai
                      </p>
                    ) : (
                      plan.enabledFeatures.map((feat) => (
                        <div key={feat} className="flex items-center gap-2 text-muted-foreground">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>{SUBSCRIPTION_FEATURE_LABELS[feat] || feat}</span>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Tabel Seluruh Pengguna Platform (#users) */}
      <section id="users">
        <Card className="shadow-xs">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-emerald-600" />
                <span>Pengguna Platform &amp; Penyewa</span>
                <Badge variant="secondary" className="text-xs font-semibold">
                  {users.length} Pengguna Kost
                </Badge>
                <Badge variant="outline" className="text-xs font-semibold border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                  {tenantCount} Penyewa Aktif
                </Badge>
              </CardTitle>
              <CardDescription>
                Ringkasan akun pengelola kost dan administrator yang terdaftar di sistem.
              </CardDescription>
            </div>
            <Button asChild size="sm" className="w-fit bg-emerald-600 hover:bg-emerald-700 text-white">
              <Link href="/super-admin/users">
                <Users className="h-4 w-4 mr-1.5" />
                Kelola Pengguna &amp; Penyewa
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Lengkap</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Jumlah Lokasi Kost</TableHead>
                    <TableHead>Tanggal Terdaftar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.slice(0, 8).map((platformUser) => {
                    const roleLabel =
                      platformUser.role === "SUPER_ADMIN"
                        ? "Super Admin"
                        : platformUser.role === "ADMIN"
                        ? "Pemilik Kost"
                        : "Petugas"

                    return (
                      <TableRow key={platformUser.id}>
                        <TableCell className="font-medium">{platformUser.name}</TableCell>
                        <TableCell className="text-muted-foreground">{platformUser.email}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              platformUser.role === "SUPER_ADMIN" ? "default" : "secondary"
                            }
                            className={cn(
                              platformUser.role === "SUPER_ADMIN" &&
                                "bg-emerald-600 hover:bg-emerald-600 text-white"
                            )}
                          >
                            {roleLabel}
                          </Badge>
                        </TableCell>
                        <TableCell>{platformUser._count.kosts} Lokasi</TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {platformUser.createdAt.toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "long",
                            year: "numeric",
                          })}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            {users.length > 8 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                <span>Menampilkan 8 dari {users.length} pengguna kost terbaru.</span>
                <Link
                  href="/super-admin/users"
                  className="font-medium text-emerald-600 hover:underline"
                >
                  Lihat semua pengguna &amp; penyewa →
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
