"use client"

import { useState, useTransition } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  BedDouble,
  MapPin,
  Wallet,
  CreditCard,
  ShieldCheck,
  Loader2,
  CalendarClock,
  Lock,
  HelpCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  BILLING_CYCLE_OPTIONS,
  SUBSCRIPTION_FEATURE_LABELS,
  getPlanCyclePricing,
  type SubscriptionBillingCycle,
} from "@/src/lib/subscription-features"
import { upgradeKostSubscriptionByOwner } from "@/src/actions/subscription.action"
import { createMidtransSubscriptionCheckout } from "@/src/actions/midtrans.action"
import {
  loadMidtransSnapScript,
  MidtransSimulationModal,
} from "@/src/components/payment/midtrans-snap-helper"

interface PlanItem {
  id: string
  name: string
  description: string | null
  priceMonthly: number
  price3Months: number
  price6Months: number
  priceYearly: number
  maxLocations: number
  maxRooms: number
  maxStaff: number
  enabledFeatures: string[]
}

interface SubscriptionClientProps {
  kostName: string
  currentPlan: PlanItem
  status: string
  startedAt: string
  endDate: string | null
  daysRemaining: number | null
  usage: {
    rooms: number
    locations: number
  }
  effectiveMaxRooms: number
  effectiveMaxLocations: number
  isExpiredOrSuspended: boolean
  isOverRoomQuota: boolean
  overQuotaRoomCount: number
  walletBalance: number
  plans: PlanItem[]
}

export function SubscriptionClient({
  kostName,
  currentPlan,
  status,
  endDate,
  daysRemaining,
  usage,
  effectiveMaxRooms,
  effectiveMaxLocations,
  isExpiredOrSuspended,
  isOverRoomQuota,
  overQuotaRoomCount,
  walletBalance,
  plans,
}: SubscriptionClientProps) {
  const [billingCycle, setBillingCycle] =
    useState<SubscriptionBillingCycle>("monthly")
  const [isPending, startTransition] = useTransition()
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    type: "success" | "error"
    message: string
  } | null>(null)
  const [simSubCheckout, setSimSubCheckout] = useState<{
    planId: string
    planName: string
    orderId: string
    price: number
    periodDesc: string
  } | null>(null)

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val)

  const finalizeUpgrade = async (planId: string, method: "WALLET" | "TRANSFER") => {
    const res = await upgradeKostSubscriptionByOwner(planId, billingCycle, method)
    if (res.success) {
      setFeedback({
        type: "success",
        message: res.message || "Paket langganan berhasil diperbarui!",
      })
    } else {
      setFeedback({
        type: "error",
        message: res.error || "Gagal memperbarui paket langganan.",
      })
    }
    setSelectedPlanId(null)
  }

  const handleUpgrade = (planId: string, method: "WALLET" | "TRANSFER") => {
    setFeedback(null)
    setSelectedPlanId(`${planId}-${method}`)
    startTransition(async () => {
      // Jika memilih pembayaran online via Midtrans untuk paket berbayar
      const targetPlan = plans.find((p) => p.id === planId)
      const cyclePricing = targetPlan
        ? getPlanCyclePricing(targetPlan, billingCycle)
        : null
      const targetPrice = cyclePricing?.price || 0

      if (method === "TRANSFER" && targetPrice > 0) {
        const snapRes = await createMidtransSubscriptionCheckout(planId, billingCycle)
        if (!snapRes.success) {
          setFeedback({
            type: "error",
            message: snapRes.error || "Gagal memulai pembayaran Midtrans.",
          })
          setSelectedPlanId(null)
          return
        }

        if (snapRes.isSimulation && snapRes.orderId) {
          setSimSubCheckout({
            planId,
            planName: snapRes.planName || targetPlan?.name || "Basic",
            orderId: snapRes.orderId,
            price: snapRes.price || targetPrice,
            periodDesc: cyclePricing?.periodDesc || "1 Bulan (30 Hari)",
          })
          setSelectedPlanId(null)
          return
        }

        if (snapRes.token && snapRes.clientKey) {
          const ready = await loadMidtransSnapScript(
            snapRes.clientKey,
            Boolean(snapRes.isProduction)
          )
          if (ready && window.snap) {
            window.snap.pay(snapRes.token, {
              onSuccess: async () => {
                await finalizeUpgrade(planId, "TRANSFER")
              },
              onPending: () => {
                setSelectedPlanId(null)
              },
              onError: () => {
                setFeedback({
                  type: "error",
                  message: "Pembayaran Midtrans gagal diproses.",
                })
                setSelectedPlanId(null)
              },
              onClose: () => {
                setSelectedPlanId(null)
              },
            })
            return
          }
        }

        if (snapRes.redirectUrl) {
          window.location.href = snapRes.redirectUrl
          return
        }
      }

      await finalizeUpgrade(planId, method)
    })
  }

  const roomUsagePercent = Math.min(
    100,
    Math.round((usage.rooms / Math.max(1, effectiveMaxRooms)) * 100)
  )
  const locationUsagePercent = Math.min(
    100,
    Math.round((usage.locations / Math.max(1, effectiveMaxLocations)) * 100)
  )

  return (
    <div className="space-y-8">
      {/* Banner Peringatan jika Masa Langganan Habis ATAU Kamar Melebihi Kuota Gratis */}
      {(isExpiredOrSuspended || isOverRoomQuota) && (
        <div className="rounded-2xl border-2 border-amber-400/80 bg-amber-50/90 dark:bg-amber-950/30 dark:border-amber-700 p-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-base text-amber-950 dark:text-amber-200">
                  {isExpiredOrSuspended
                    ? `Masa Aktif Paket ${currentPlan.name} Anda Telah Berakhir`
                    : `Jumlah Kamar Anda Melebihi Kuota Paket Aktif (${usage.rooms}/${effectiveMaxRooms} Kamar)`}
                </h3>
                <Badge className="bg-amber-600 text-white text-[10px]">
                  MODE KUOTA TERBATAS (SOFT-LOCK)
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                <strong>Tenang, seluruh data kamar, penghuni, dan riwayat keuangan Anda 100% aman dan tidak dihapus.</strong>{" "}
                Namun karena kuota efektif Anda saat ini kembali ke batas{" "}
                <strong>Maksimal {effectiveMaxRooms} Kamar</strong> sedangkan kost Anda memiliki{" "}
                <strong>{usage.rooms} Kamar</strong>:
              </p>
              <ul className="text-xs text-amber-900 dark:text-amber-200/90 space-y-1 list-disc pl-5">
                <li>
                  <strong>{effectiveMaxRooms} kamar pertama</strong> Anda tetap aktif dan dapat dikelola seperti biasa.
                </li>
                {overQuotaRoomCount > 0 && (
                  <li>
                    <strong>{overQuotaRoomCount} kamar selebihnya</strong> berstatus{" "}
                    <span className="font-semibold underline">Terkunci Sementara (Over-Quota)</span>{" "}
                    — tidak dapat menerima check-in penghuni baru sampai Anda memperpanjang atau meningkatkan paket langganan di bawah ini.
                  </li>
                )}
                <li>
                  Penambahan kamar baru dan cabang lokasi baru dikunci sementara hingga paket diperbarui.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Notifikasi Hasil Upgrade / Perpanjang */}
      {feedback && (
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl border p-4 text-sm font-medium shadow-2xs",
            feedback.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Ringkasan Paket Aktif & Kuota Pemakaian */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 border-l-4 border-l-emerald-600 shadow-xs">
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardDescription className="text-xs uppercase tracking-wider font-semibold text-emerald-600 dark:text-emerald-400">
                  Status Langganan — {kostName}
                </CardDescription>
                <CardTitle className="text-2xl font-extrabold mt-1 flex items-center gap-2.5">
                  <span>Paket {currentPlan.name}</span>
                  {status === "ACTIVE" && (
                    <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
                      AKTIF
                    </Badge>
                  )}
                  {status === "TRIAL" && (
                    <Badge
                      variant="secondary"
                      className="bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                    >
                      MASA PERCOBAAN (TRIAL)
                    </Badge>
                  )}
                  {isExpiredOrSuspended && (
                    <Badge variant="destructive">KEDALUWARSA / NONAKTIF</Badge>
                  )}
                </CardTitle>
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold text-foreground">
                  {currentPlan.priceMonthly === 0
                    ? "Gratis"
                    : formatRupiah(currentPlan.priceMonthly)}
                </span>
                {currentPlan.priceMonthly > 0 && (
                  <span className="text-xs text-muted-foreground"> / bulan</span>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Bar Kuota Kamar & Lokasi */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold flex items-center gap-1.5">
                    <BedDouble className="h-4 w-4 text-emerald-600" />
                    Pemakaian Kuota Kamar
                  </span>
                  <span
                    className={cn(
                      "font-bold",
                      isOverRoomQuota
                        ? "text-rose-600"
                        : usage.rooms >= effectiveMaxRooms
                        ? "text-amber-600"
                        : "text-foreground"
                    )}
                  >
                    {usage.rooms} / {effectiveMaxRooms} Kamar
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      isOverRoomQuota
                        ? "bg-rose-500"
                        : roomUsagePercent >= 90
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                    )}
                    style={{ width: `${roomUsagePercent}%` }}
                  />
                </div>
                {isOverRoomQuota && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                    <Lock className="h-3 w-3" /> {overQuotaRoomCount} kamar melebihi batas kuota aktif
                  </p>
                )}
              </div>

              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    Pemakaian Lokasi Cabang Kost
                  </span>
                  <span className="font-bold text-foreground">
                    {usage.locations} / {effectiveMaxLocations} Lokasi
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${locationUsagePercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Dapat beralih lokasi kost melalui menu di bagian atas sidebar kiri.
                </p>
              </div>
            </div>

            {/* Info Masa Berlaku */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground border-t border-border/60">
              <div className="flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4 text-emerald-600" />
                {endDate ? (
                  <span>
                    Berlaku hingga:{" "}
                    <strong className="text-foreground" suppressHydrationWarning>
                      {new Date(endDate).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}
                    </strong>{" "}
                    {daysRemaining !== null && (
                      <span>
                        ({daysRemaining > 0 ? `${daysRemaining} hari lagi` : "Telah berakhir"})
                      </span>
                    )}
                  </span>
                ) : (
                  <span>Masa aktif tanpa batas waktu (Paket Gratis)</span>
                )}
              </div>
              <span>Perpanjangan otomatis menambahkan masa aktif dari tanggal berakhir.</span>
            </div>
          </CardContent>
        </Card>

        {/* Card Saldo Dompet untuk Pembayaran Instan */}
        <Card className="bg-gradient-to-br from-emerald-900 to-teal-950 text-white border-0 shadow-md flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge className="bg-emerald-500/20 text-emerald-200 border-emerald-400/30 hover:bg-emerald-500/20 text-[10px]">
                BAYAR LANGGANAN OTOMATIS
              </Badge>
              <Wallet className="h-5 w-5 text-emerald-300" />
            </div>
            <CardTitle className="text-lg mt-2 text-white">
              Saldo Dompet Gateway Anda
            </CardTitle>
            <CardDescription className="text-emerald-100/80 text-xs">
              Gunakan saldo hasil pembayaran sewa online penghuni untuk membayar atau memperpanjang paket SaaS secara instan tanpa perlu transfer manual.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl bg-white/10 backdrop-blur-xs p-4 border border-white/15">
              <p className="text-xs text-emerald-200">Saldo Tersedia Saat Ini</p>
              <p className="text-2xl font-extrabold text-white mt-0.5">
                {formatRupiah(walletBalance)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pilihan Siklus Tagihan Bulanan vs Tahunan */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-600" />
            Pilih Paket Langganan NgekostHub
          </h2>
          <p className="text-sm text-muted-foreground">
            Tingkatkan kuota kamar, cabang kost, dan fitur otomatisasi kapan saja.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center rounded-xl border bg-muted/60 p-1 w-fit gap-1">
          {BILLING_CYCLE_OPTIONS.map((opt) => {
            const active = billingCycle === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setBillingCycle(opt.key)}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  active
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{opt.label}</span>
                {opt.key === "yearly" && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-amber-400/20 text-amber-600 dark:text-amber-300"
                    )}
                  >
                    Paling Hemat
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Grid Kartu Paket Langganan */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => {
          const isCurrentPlan =
            plan.id === currentPlan.id && !isExpiredOrSuspended
          const isPro = plan.name === "Pro"
          const isBasic = plan.name === "Basic"
          const cycleInfo = getPlanCyclePricing(plan, billingCycle)
          const price = cycleInfo.price
          const canPayWithWallet = price > 0 && walletBalance >= price
          const cannotDowngradeToFree =
            plan.priceMonthly === 0 && usage.rooms > plan.maxRooms

          return (
            <Card
              key={plan.id}
              className={cn(
                "relative flex flex-col justify-between transition-all shadow-xs",
                isPro && "border-emerald-500 ring-2 ring-emerald-500/20",
                isCurrentPlan && "bg-emerald-50/20 dark:bg-emerald-950/10"
              )}
            >
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-xl font-bold">Paket {plan.name}</CardTitle>
                  {isCurrentPlan ? (
                    <Badge className="bg-emerald-600 text-white text-[10px]">
                      PAKET SAAT INI
                    </Badge>
                  ) : isPro ? (
                    <Badge className="bg-emerald-600 text-white text-[10px]">
                      PALING DIREKOMENDASIKAN
                    </Badge>
                  ) : isBasic ? (
                    <Badge variant="secondary" className="text-[10px]">
                      FAVORIT PEMILIK KOST
                    </Badge>
                  ) : null}
                </div>
                <CardDescription className="min-h-[36px] text-xs leading-relaxed">
                  {plan.description}
                </CardDescription>

                <div className="pt-3 border-t border-border/60 mt-2 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-3xl font-extrabold">
                      {price === 0 ? "Gratis" : formatRupiah(price)}
                    </span>
                    {price > 0 && (
                      <span className="text-xs text-muted-foreground">
                        / {cycleInfo.unitLabel}
                      </span>
                    )}
                    {cycleInfo.savingsPercent > 0 && (
                      <Badge
                        variant="outline"
                        className="border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 text-[10px] py-0 px-1.5"
                      >
                        Hemat {cycleInfo.savingsPercent}%
                      </Badge>
                    )}
                  </div>
                  {cycleInfo.months > 1 && price > 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      Setara{" "}
                      <strong className="text-foreground">
                        {formatRupiah(cycleInfo.equivalentMonthly)}
                      </strong>{" "}
                      / bulan ({cycleInfo.periodDesc})
                    </p>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4 flex-1">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/60 p-3 text-center text-xs">
                  <div>
                    <p className="font-extrabold text-sm text-foreground">
                      {plan.maxLocations}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Lokasi Kost</p>
                  </div>
                  <div className="border-x border-border/60">
                    <p className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                      {plan.maxRooms}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Maks Kamar</p>
                  </div>
                  <div>
                    <p className="font-extrabold text-sm text-foreground">
                      {plan.maxStaff}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Pengelola</p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-foreground">Keunggulan Paket:</p>
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Kelola hingga <strong>{plan.maxRooms} kamar</strong> &{" "}
                      <strong>{plan.maxLocations} lokasi kost</strong>
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Pencatatan penghuni, pengeluaran & cetak e-Kuitansi PDF</span>
                  </div>
                  {plan.enabledFeatures.length === 0 && (
                    <div className="flex items-start gap-2 text-amber-700 dark:text-amber-400">
                      <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Belum tampil di halaman iklan depan & katalog{" "}
                        <code>/kost/[slug]</code> (Tersedia di Basic & Pro)
                      </span>
                    </div>
                  )}
                  {plan.enabledFeatures.map((feat) => (
                    <div
                      key={feat}
                      className="flex items-start gap-2 text-foreground font-medium"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{SUBSCRIPTION_FEATURE_LABELS[feat] || feat}</span>
                    </div>
                  ))}
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-2 pt-4 border-t border-border/60">
                {price === 0 ? (
                  <Button
                    variant="outline"
                    className="w-full text-xs"
                    disabled={isCurrentPlan || isPending || cannotDowngradeToFree}
                    onClick={() => handleUpgrade(plan.id, "TRANSFER")}
                  >
                    {isCurrentPlan
                      ? "Paket Aktif Saat Ini"
                      : cannotDowngradeToFree
                      ? `Kamar Anda (${usage.rooms}) > Kuota Gratis (${plan.maxRooms})`
                      : "Gunakan Paket Gratis"}
                  </Button>
                ) : (
                  <>
                    <Button
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                      disabled={isPending}
                      onClick={() => handleUpgrade(plan.id, "TRANSFER")}
                    >
                      {isPending && selectedPlanId === `${plan.id}-TRANSFER` ? (
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4 mr-1.5" />
                      )}
                      {isCurrentPlan
                        ? `Perpanjang via Midtrans`
                        : `Bayar via Midtrans (QRIS/VA)`}
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full text-xs border-emerald-200 dark:border-emerald-800/60"
                      disabled={isPending || !canPayWithWallet}
                      onClick={() => handleUpgrade(plan.id, "WALLET")}
                      title={
                        !canPayWithWallet
                          ? "Saldo Dompet Gateway belum mencukupi untuk harga paket ini"
                          : "Potong otomatis dari Saldo Dompet Gateway kost Anda"
                      }
                    >
                      {isPending && selectedPlanId === `${plan.id}-WALLET` ? (
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      ) : (
                        <Wallet className="h-4 w-4 mr-1.5 text-emerald-600" />
                      )}
                      {canPayWithWallet
                        ? "Bayar Instan Pakai Saldo Dompet"
                        : "Saldo Dompet Belum Cukup"}
                    </Button>
                  </>
                )}
              </CardFooter>
            </Card>
          )
        })}
      </div>

      {/* Penjelasan Mekanisme Kuota & Masa Langganan Habis */}
      <Card className="bg-muted/30 shadow-2xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-emerald-600" />
            Bagaimana Jika Masa Langganan Habis Sedangkan Jumlah Kamar Melebihi Kuota Gratis?
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3 text-xs text-muted-foreground leading-relaxed">
          <div className="rounded-xl border bg-background p-3.5 space-y-1">
            <p className="font-bold text-foreground flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              1. Data Kamar & Penghuni 100% Aman
            </p>
            <p>
              Sistem <strong>tidak pernah menghapus</strong> data kamar, penghuni aktif, maupun riwayat laporan keuangan Anda meskipun masa langganan Basic/Pro Anda telah habis.
            </p>
          </div>
          <div className="rounded-xl border bg-background p-3.5 space-y-1">
            <p className="font-bold text-foreground flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-amber-600" />
              2. Sistem Soft-Lock (Kamar ke-6 dst)
            </p>
            <p>
              Saat langganan berakhir, kuota kembali ke <strong>5 kamar pertama (Paket Gratis)</strong>. Kamar ke-6 dan seterusnya ditandai <em>Over-Quota</em> (tidak bisa menerima check-in penghuni baru) hingga paket diperpanjang.
            </p>
          </div>
          <div className="rounded-xl border bg-background p-3.5 space-y-1">
            <p className="font-bold text-foreground flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              3. Terbuka Kembali Seketika
            </p>
            <p>
              Begitu Anda memperpanjang paket <strong>Basic</strong> atau <strong>Pro</strong> (baik via Transfer/QRIS maupun potong Saldo Dompet), seluruh kamar yang terkunci langsung aktif kembali detik itu juga.
            </p>
          </div>
        </CardContent>
      </Card>

      <MidtransSimulationModal
        open={Boolean(simSubCheckout)}
        onClose={() => setSimSubCheckout(null)}
        orderId={simSubCheckout?.orderId || ""}
        amount={simSubCheckout?.price || 0}
        itemName={`Langganan Paket ${simSubCheckout?.planName || ""} (${
          simSubCheckout?.periodDesc || "1 Bulan (30 Hari)"
        })`}
        onConfirmSuccess={async () => {
          if (!simSubCheckout) return
          const targetId = simSubCheckout.planId
          setSimSubCheckout(null)
          await finalizeUpgrade(targetId, "TRANSFER")
        }}
      />
    </div>
  )
}

