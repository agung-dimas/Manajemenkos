import Link from "next/link"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { getAllPlansForAdmin } from "@/src/lib/subscription"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  ArrowLeft,
  CreditCard,
  Users,
  TrendingUp,
  Tags,
} from "lucide-react"
import { PlansManagerClient, AdminPlanItem } from "./plans-manager-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminPlansPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  const rawPlans = await getAllPlansForAdmin()

  const serializedPlans: AdminPlanItem[] = rawPlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    priceMonthly: plan.priceMonthly,
    price3Months: plan.price3Months,
    price6Months: plan.price6Months,
    priceYearly: plan.priceYearly,
    maxLocations: plan.maxLocations,
    maxRooms: plan.maxRooms,
    maxStaff: plan.maxStaff,
    storageLimitMb: plan.storageLimitMb,
    enabledFeatures: plan.enabledFeatures || [],
    isActive: plan.isActive,
    totalSubscribers: plan._count.subscriptions,
    activeSubscribers: plan.subscriptions.length,
  }))

  const totalPlans = serializedPlans.length
  const activePlansCount = serializedPlans.filter((p) => p.isActive).length
  const inactivePlansCount = totalPlans - activePlansCount
  const totalActiveSubscribers = serializedPlans.reduce(
    (sum, p) => sum + p.activeSubscribers,
    0
  )
  const estimatedMrr = serializedPlans.reduce(
    (sum, p) => sum + p.priceMonthly * p.activeSubscribers,
    0
  )

  const paidPlans = serializedPlans.filter((p) => p.priceMonthly > 0)
  const minPaidPrice =
    paidPlans.length > 0 ? Math.min(...paidPlans.map((p) => p.priceMonthly)) : 0
  const maxPaidPrice =
    paidPlans.length > 0 ? Math.max(...paidPlans.map((p) => p.priceMonthly)) : 0

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Paket SaaS</h1>
          <p className="text-muted-foreground">
            Kustomisasi harga bulanan/tahunan, kuota lokasi & kamar, serta daftar fitur setiap paket langganan.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/super-admin">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Kembali ke Ringkasan
          </Link>
        </Button>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paket SaaS</CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalPlans} Paket</div>
            <p className="text-xs text-muted-foreground mt-1">
              {activePlansCount} aktif • {inactivePlansCount} nonaktif
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pelanggan Aktif</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalActiveSubscribers} Lokasi</div>
            <p className="text-xs text-muted-foreground mt-1">
              Kost berstatus ACTIVE atau TRIAL
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estimasi MRR Paket</CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(estimatedMrr)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Akumulasi harga bulanan pelanggan aktif
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rentang Harga Berbayar</CardTitle>
            <Tags className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold truncate">
              {paidPlans.length === 0
                ? "Belum ada paket berbayar"
                : minPaidPrice === maxPaidPrice
                ? formatRupiah(minPaidPrice)
                : `${formatRupiah(minPaidPrice)} – ${formatRupiah(maxPaidPrice)}`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {paidPlans.length} paket berbayar tersedia
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daftar & CRUD Paket */}
      <PlansManagerClient plans={serializedPlans} />
    </div>
  )
}
