"use client"

import { useState, useTransition } from "react"
import { MapPin, Loader2, Plus, X, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { switchKost, createManagedKost } from "@/src/actions/kost.action"
import { SubscriptionPromoModal } from "@/src/components/subscription/subscription-promo-modal"
import { PALEMBANG_DISTRICTS } from "@/src/lib/palembang-scope"

interface KostOption {
  id: string
  name: string
  city: string
}

export function KostSwitcher({
  activeKostId,
  kosts,
  maxLocations = 1,
  currentPlanName = "Gratis",
}: {
  activeKostId: string
  kosts: KostOption[]
  maxLocations?: number
  currentPlanName?: string
}) {
  const [isPending, startTransition] = useTransition()
  const [showCreate, setShowCreate] = useState(false)
  const [promoOpen, setPromoOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isLocationLocked = kosts.length >= maxLocations

  const handleSwitch = (kostId: string) => {
    if (kostId === activeKostId) return
    setError(null)
    startTransition(async () => {
      const result = await switchKost(kostId)
      if (result.success) window.location.reload()
      else setError(result.error || "Lokasi gagal dipilih.")
    })
  }

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    const formData = new FormData(event.currentTarget)
    startTransition(async () => {
      const result = await createManagedKost(formData)
      if (result.success) window.location.reload()
      else setError(result.error || "Lokasi gagal dibuat.")
    })
  }

  return (
    <>
      <div className="mx-3 mb-2 rounded-xl border border-border/70 bg-background/80 p-3 shadow-2xs">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-emerald-600" />
            <span>Lokasi Kost Aktif</span>
          </div>
          <span className="text-[10px] font-medium text-muted-foreground">
            {kosts.length}/{maxLocations} Lokasi
          </span>
        </div>

        <select
          value={activeKostId}
          onChange={(event) => handleSwitch(event.target.value)}
          disabled={isPending}
          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-medium shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          aria-label="Pilih lokasi kost aktif"
        >
          {kosts.map((kost) => (
            <option key={kost.id} value={kost.id}>
              {kost.name} ({kost.city})
            </option>
          ))}
        </select>

        {isLocationLocked ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPromoOpen(true)}
            className="mt-1.5 h-7 w-full justify-between px-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/70"
            title="Tambah cabang lokasi kost memerlukan Paket Pro"
          >
            <span className="flex items-center gap-1.5 font-medium">
              <Lock className="h-3 w-3 text-amber-500" /> Tambah Cabang Kost
            </span>
            <Badge
              variant="outline"
              className="text-[9px] px-1.5 py-0 h-4 border-amber-400 text-amber-700 dark:text-amber-300"
            >
              PRO
            </Badge>
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowCreate((value) => !value)
              setError(null)
            }}
            className="mt-1.5 h-7 w-full justify-between px-2 text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30"
          >
            <span className="flex items-center gap-1.5 font-medium">
              <Plus className="h-3.5 w-3.5" /> Tambah Cabang Kost
            </span>
            {showCreate && <X className="h-3 w-3 text-muted-foreground" />}
          </Button>
        )}

        {showCreate && !isLocationLocked && (
          <form
            onSubmit={handleCreate}
            className="mt-2 space-y-2 border-t border-border/60 pt-2.5"
          >
            <Input
              name="name"
              placeholder="Nama cabang kost di Palembang"
              required
              className="h-8 text-xs"
            />
            <input type="hidden" name="city" value="Palembang" />
            <select
              name="district"
              aria-label="Pilih kecamatan cabang kost"
              defaultValue="Ilir Barat I"
              className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              {PALEMBANG_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  Kec. {d}, Palembang
                </option>
              ))}
            </select>
            <Input
              name="address"
              placeholder="Alamat jalan / lorong lengkap"
              required
              className="h-8 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="h-8 w-full text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                "Simpan Lokasi Baru"
              )}
            </Button>
          </form>
        )}

        {error && (
          <p className="mt-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 p-2 text-[11px] text-rose-600 dark:text-rose-300 leading-relaxed">
            {error}
          </p>
        )}
      </div>

      <SubscriptionPromoModal
        open={promoOpen}
        onOpenChange={setPromoOpen}
        featureKey="multi_location"
        currentPlanName={currentPlanName}
      />
    </>
  )
}
