"use client"

import { useState, useEffect, useTransition } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  CheckCircle2,
  Minus,
  Plus,
  Pencil,
  Power,
  Trash2,
  Loader2,
  X,
  Layers,
  AlertCircle,
  Check,
  Calculator,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  SUBSCRIPTION_FEATURE_CATALOG,
  getPlanCyclePricing,
  type PlanMutationInput,
} from "@/src/lib/subscription-features"
import {
  createSubscriptionPlan,
  updateSubscriptionPlan,
  toggleSubscriptionPlanActive,
  deleteSubscriptionPlan,
} from "@/src/actions/subscription.action"

export interface AdminPlanItem {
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
  storageLimitMb: number
  enabledFeatures: string[]
  isActive: boolean
  totalSubscribers: number
  activeSubscribers: number
}

const EMPTY_FORM: PlanMutationInput = {
  name: "",
  description: "",
  priceMonthly: 99000,
  price3Months: 279000,
  price6Months: 529000,
  priceYearly: 990000,
  maxLocations: 1,
  maxRooms: 15,
  maxStaff: 1,
  storageLimitMb: 500,
  enabledFeatures: [],
  isActive: true,
}

export function PlansManagerClient({ plans }: { plans: AdminPlanItem[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [mounted, setMounted] = useState(false)
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [form, setForm] = useState<PlanMutationInput>(EMPTY_FORM)

  useEffect(() => {
    setMounted(true)
  }, [])

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0)

  const getYearlyDiscountPercent = (monthly: number, yearly: number) => {
    if (monthly <= 0 || yearly <= 0 || yearly >= monthly * 12) return 0
    return Math.round(((monthly * 12 - yearly) / (monthly * 12)) * 100)
  }

  const openCreateModal = () => {
    setEditingPlanId(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (plan: AdminPlanItem) => {
    setEditingPlanId(plan.id)
    setForm({
      name: plan.name,
      description: plan.description || "",
      priceMonthly: plan.priceMonthly,
      price3Months: plan.price3Months || 0,
      price6Months: plan.price6Months || 0,
      priceYearly: plan.priceYearly,
      maxLocations: plan.maxLocations,
      maxRooms: plan.maxRooms,
      maxStaff: plan.maxStaff,
      storageLimitMb: plan.storageLimitMb,
      enabledFeatures: [...(plan.enabledFeatures || [])],
      isActive: plan.isActive,
    })
    setFormError(null)
    setModalOpen(true)
  }

  const toggleFeature = (key: string) => {
    setForm((prev) => {
      const exists = prev.enabledFeatures.includes(key)
      return {
        ...prev,
        enabledFeatures: exists
          ? prev.enabledFeatures.filter((k) => k !== key)
          : [...prev.enabledFeatures, key],
      }
    })
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    startTransition(async () => {
      const res = editingPlanId
        ? await updateSubscriptionPlan(editingPlanId, form)
        : await createSubscriptionPlan(form)

      if (!res.success) {
        setFormError(res.error || "Gagal menyimpan paket langganan.")
        return
      }

      setModalOpen(false)
      setBanner({
        type: "success",
        text: editingPlanId
          ? `Paket "${form.name.trim()}" berhasil diperbarui dan disinkronkan ke seluruh platform.`
          : `Paket baru "${form.name.trim()}" berhasil ditambahkan.`,
      })
      router.refresh()
    })
  }

  const handleToggleActive = (plan: AdminPlanItem) => {
    setBanner(null)
    startTransition(async () => {
      const res = await toggleSubscriptionPlanActive(plan.id, !plan.isActive)
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error || "Gagal mengubah status paket.",
        })
        return
      }
      setBanner({
        type: "success",
        text: `Paket "${plan.name}" berhasil ${!plan.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
      })
      router.refresh()
    })
  }

  const handleDelete = (plan: AdminPlanItem) => {
    if (plan.totalSubscribers > 0) return
    if (!confirm(`Hapus paket "${plan.name}" secara permanen?`)) return

    setBanner(null)
    startTransition(async () => {
      const res = await deleteSubscriptionPlan(plan.id)
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error || "Gagal menghapus paket.",
        })
        return
      }
      setBanner({
        type: "success",
        text: `Paket "${plan.name}" berhasil dihapus.`,
      })
      router.refresh()
    })
  }

  const q3Preview = getPlanCyclePricing(form, "quarterly")
  const q6Preview = getPlanCyclePricing(form, "semiannual")
  const y12Preview = getPlanCyclePricing(form, "yearly")

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-600" />
            Daftar Paket Langganan ({plans.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            Setiap perubahan harga, kuota, dan fitur langsung berlaku pada halaman langganan pemilik kost.
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateModal}
          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Tambah Paket Baru
        </Button>
      </div>

      {/* Feedback Banner */}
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
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Grid Kartu Paket */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => {
          const cycle3 = getPlanCyclePricing(plan, "quarterly")
          const cycle6 = getPlanCyclePricing(plan, "semiannual")
          const cycle12 = getPlanCyclePricing(plan, "yearly")

          return (
            <Card
              key={plan.id}
              className={cn(
                "flex flex-col justify-between shadow-xs transition-all",
                !plan.isActive && "opacity-75 border-dashed",
                plan.isActive && plan.name === "Pro" && "border-emerald-500 ring-1 ring-emerald-500/25"
              )}
            >
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-xl font-bold">{plan.name}</CardTitle>
                    {plan.isActive ? (
                      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[10px]">
                        Aktif
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">
                        Nonaktif
                      </Badge>
                    )}
                  </div>
                  <Badge variant="outline" className="text-[11px] font-semibold">
                    {plan.totalSubscribers} Lokasi Kost
                  </Badge>
                </div>

                <CardDescription className="min-h-[38px] text-xs leading-relaxed">
                  {plan.description || "Tidak ada deskripsi paket."}
                </CardDescription>

                {/* Harga Multi-Bulan (1, 3, 6, 12 Bulan) */}
                <div className="pt-2 border-t border-border/60 space-y-2.5">
                  <div>
                    <span className="text-3xl font-extrabold">
                      {plan.priceMonthly === 0 ? "Gratis" : formatRupiah(plan.priceMonthly)}
                    </span>
                    {plan.priceMonthly > 0 && (
                      <span className="text-xs text-muted-foreground"> / 1 bulan</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 rounded-lg border bg-muted/30 p-2 text-[11px]">
                    {[cycle3, cycle6, cycle12].map((cycle, idx) => (
                      <div
                        key={cycle.key}
                        className={cn(
                          "space-y-0.5 text-center",
                          idx > 0 && "border-l border-border/60 pl-1"
                        )}
                      >
                        <p className="text-[10px] text-muted-foreground font-medium">
                          {cycle.label}
                        </p>
                        <p className="font-bold text-foreground truncate">
                          {cycle.price === 0 ? "Gratis" : formatRupiah(cycle.price)}
                        </p>
                        {cycle.savingsPercent > 0 ? (
                          <span className="inline-block rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Hemat {cycle.savingsPercent}%
                          </span>
                        ) : !cycle.isCustomPrice && plan.priceMonthly > 0 ? (
                          <span className="inline-block text-[9px] text-muted-foreground">
                            Auto
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 flex-1">
                {/* Grid 4 Kuota */}
                <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-muted/60 p-2.5 text-center text-xs">
                  <div>
                    <p className="font-bold text-foreground">{plan.maxLocations}</p>
                    <p className="text-[10px] text-muted-foreground">Lokasi</p>
                  </div>
                  <div className="border-l border-border/60">
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      {plan.maxRooms}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Kamar</p>
                  </div>
                  <div className="border-l border-border/60">
                    <p className="font-bold text-foreground">{plan.maxStaff}</p>
                    <p className="text-[10px] text-muted-foreground">Staf</p>
                  </div>
                  <div className="border-l border-border/60">
                    <p className="font-bold text-foreground">{plan.storageLimitMb} MB</p>
                    <p className="text-[10px] text-muted-foreground">Storage</p>
                  </div>
                </div>

                {/* Daftar 6 Fitur */}
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-foreground">Status Fitur Paket:</p>
                  {SUBSCRIPTION_FEATURE_CATALOG.map((feat) => {
                    const enabled = plan.enabledFeatures.includes(feat.key)
                    return (
                      <div
                        key={feat.key}
                        className={cn(
                          "flex items-center gap-2",
                          enabled
                            ? "text-foreground font-medium"
                            : "text-muted-foreground/50 line-through"
                        )}
                      >
                        {enabled ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Minus className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
                        )}
                        <span className="truncate">{feat.label}</span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>

              <CardFooter className="flex flex-wrap items-center gap-2 pt-4 border-t border-border/60">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openEditModal(plan)}
                  disabled={isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit & Kustomisasi
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleActive(plan)}
                  disabled={isPending}
                  className="text-xs gap-1"
                >
                  <Power className="h-3.5 w-3.5" />
                  {plan.isActive ? "Nonaktifkan" : "Aktifkan"}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleDelete(plan)}
                  disabled={isPending || plan.totalSubscribers > 0}
                  title={
                    plan.totalSubscribers > 0
                      ? `Tidak dapat dihapus karena masih digunakan oleh ${plan.totalSubscribers} lokasi kost`
                      : "Hapus paket ini"
                  }
                  className="text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>

      {/* Modal Tambah / Edit Paket via Portal */}
      {modalOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setModalOpen(false)}
          >
            <div
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border bg-card shadow-2xl animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-card/95 backdrop-blur-xs px-6 py-4">
                <div>
                  <h3 className="text-lg font-bold">
                    {editingPlanId ? `Edit Paket "${form.name}"` : "Tambah Paket SaaS Baru"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Atur harga, kuota batas pemakaian, serta fitur yang tersedia pada paket ini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isPending && setModalOpen(false)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Tutup modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-6 space-y-6">
                {formError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Bagian 1: Identitas Paket */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    1. Identitas Paket
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-name">Nama Paket *</Label>
                      <Input
                        id="plan-name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Contoh: Basic / Pro / Enterprise"
                        required
                        disabled={isPending}
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={form.isActive}
                          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                          disabled={isPending}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span>Paket Berstatus Aktif (Tampil ke Pemilik Kost)</span>
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-desc">Deskripsi Paket</Label>
                    <Textarea
                      id="plan-desc"
                      rows={2}
                      value={form.description || ""}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Jelaskan keunggulan dan target pengguna paket ini..."
                      disabled={isPending}
                    />
                  </div>
                </div>

                {/* Bagian 2: Harga Langganan Multi-Durasi */}
                <div className="space-y-4 pt-4 border-t border-border/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      2. Harga Langganan Multi-Bulan (Bebas Kustom)
                    </h4>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          price3Months:
                            prev.priceMonthly === 0
                              ? 0
                              : Math.round((prev.priceMonthly * 3 * 0.95) / 1000) * 1000,
                          price6Months:
                            prev.priceMonthly === 0
                              ? 0
                              : Math.round((prev.priceMonthly * 6 * 0.9) / 1000) * 1000,
                          priceYearly: Math.max(0, Math.round(prev.priceMonthly * 10)),
                        }))
                      }
                      className="h-7 text-[11px] gap-1"
                    >
                      <Calculator className="h-3 w-3 text-emerald-600" />
                      Auto Hitung Diskon Multi-Bulan
                    </Button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-monthly">Harga 1 Bulan / 30 Hari (Rp)</Label>
                      <Input
                        id="plan-monthly"
                        type="number"
                        min={0}
                        step={1000}
                        value={form.priceMonthly}
                        onChange={(e) =>
                          setForm({ ...form, priceMonthly: Number(e.target.value) || 0 })
                        }
                        required
                        disabled={isPending}
                      />
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        Pratinjau: {form.priceMonthly === 0 ? "Gratis" : `${formatRupiah(form.priceMonthly)} / 1 bulan`}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="plan-3m">Harga 3 Bulan / 90 Hari (Rp)</Label>
                      <Input
                        id="plan-3m"
                        type="number"
                        min={0}
                        step={1000}
                        value={form.price3Months}
                        onChange={(e) =>
                          setForm({ ...form, price3Months: Number(e.target.value) || 0 })
                        }
                        required
                        disabled={isPending}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Efektif:{" "}
                        <strong className="text-foreground">
                          {q3Preview.price === 0 ? "Gratis" : `${formatRupiah(q3Preview.price)} / 3 bulan`}
                        </strong>
                        {q3Preview.savingsPercent > 0 && (
                          <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                            (Hemat {q3Preview.savingsPercent}%)
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="plan-6m">Harga 6 Bulan / 180 Hari (Rp)</Label>
                      <Input
                        id="plan-6m"
                        type="number"
                        min={0}
                        step={1000}
                        value={form.price6Months}
                        onChange={(e) =>
                          setForm({ ...form, price6Months: Number(e.target.value) || 0 })
                        }
                        required
                        disabled={isPending}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Efektif:{" "}
                        <strong className="text-foreground">
                          {q6Preview.price === 0 ? "Gratis" : `${formatRupiah(q6Preview.price)} / 6 bulan`}
                        </strong>
                        {q6Preview.savingsPercent > 0 && (
                          <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                            (Hemat {q6Preview.savingsPercent}%)
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="plan-yearly">Harga 12 Bulan / 1 Tahun (Rp)</Label>
                      <Input
                        id="plan-yearly"
                        type="number"
                        min={0}
                        step={1000}
                        value={form.priceYearly}
                        onChange={(e) =>
                          setForm({ ...form, priceYearly: Number(e.target.value) || 0 })
                        }
                        required
                        disabled={isPending}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Efektif:{" "}
                        <strong className="text-foreground">
                          {y12Preview.price === 0 ? "Gratis" : `${formatRupiah(y12Preview.price)} / tahun`}
                        </strong>
                        {y12Preview.savingsPercent > 0 && (
                          <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                            (Hemat {formatRupiah(y12Preview.savingsAmount)} / {y12Preview.savingsPercent}%)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Jika harga 3 atau 6 bulan diisi 0 pada paket berbayar, sistem otomatis menghitung 3x atau 6x harga bulanan.
                  </p>
                </div>

                {/* Bagian 3: Batas Kuota & Kapasitas */}
                <div className="space-y-4 pt-4 border-t border-border/60">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    3. Batas Kuota & Kapasitas
                  </h4>
                  <div className="grid gap-4 grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-loc">Maks. Lokasi Kost</Label>
                      <Input
                        id="plan-loc"
                        type="number"
                        min={1}
                        value={form.maxLocations}
                        onChange={(e) =>
                          setForm({ ...form, maxLocations: Math.max(1, Number(e.target.value) || 1) })
                        }
                        required
                        disabled={isPending}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-rooms">Maks. Kamar / Lokasi</Label>
                      <Input
                        id="plan-rooms"
                        type="number"
                        min={1}
                        value={form.maxRooms}
                        onChange={(e) =>
                          setForm({ ...form, maxRooms: Math.max(1, Number(e.target.value) || 1) })
                        }
                        required
                        disabled={isPending}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-staff">Maks. Pengelola / Staf</Label>
                      <Input
                        id="plan-staff"
                        type="number"
                        min={1}
                        value={form.maxStaff}
                        onChange={(e) =>
                          setForm({ ...form, maxStaff: Math.max(1, Number(e.target.value) || 1) })
                        }
                        required
                        disabled={isPending}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-storage">Batas Storage (MB)</Label>
                      <Input
                        id="plan-storage"
                        type="number"
                        min={50}
                        step={50}
                        value={form.storageLimitMb}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            storageLimitMb: Math.max(50, Number(e.target.value) || 50),
                          })
                        }
                        required
                        disabled={isPending}
                      />
                    </div>
                  </div>
                </div>

                {/* Bagian 4: Fitur Termasuk */}
                <div className="space-y-3 pt-4 border-t border-border/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      4. Fitur Termasuk dalam Paket ({form.enabledFeatures.length}/{SUBSCRIPTION_FEATURE_CATALOG.length})
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            enabledFeatures: SUBSCRIPTION_FEATURE_CATALOG.map((f) => f.key),
                          })
                        }
                        className="text-[11px] font-semibold text-emerald-600 hover:underline cursor-pointer"
                      >
                        Pilih Semua
                      </button>
                      <span className="text-muted-foreground text-xs">•</span>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, enabledFeatures: [] })}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {SUBSCRIPTION_FEATURE_CATALOG.map((feat) => {
                      const active = form.enabledFeatures.includes(feat.key)
                      return (
                        <button
                          key={feat.key}
                          type="button"
                          onClick={() => toggleFeature(feat.key)}
                          disabled={isPending}
                          className={cn(
                            "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer",
                            active
                              ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 ring-1 ring-emerald-600/30"
                              : "border-border hover:bg-muted/40"
                          )}
                        >
                          <div
                            className={cn(
                              "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                              active
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-muted-foreground/40 bg-background"
                            )}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-bold text-foreground leading-snug">
                              {feat.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground leading-snug">
                              {feat.description}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Footer Modal */}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-border/60">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => setModalOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
                  >
                    {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingPlanId ? "Simpan Perubahan Paket" : "Buat Paket SaaS"}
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
