"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Loader2, Power, Trash2 } from "lucide-react"
import { deleteListing, toggleListingActive } from "@/src/actions/promosi.action"
import { SubscriptionPromoModal } from "@/src/components/subscription/subscription-promo-modal"

interface ListingRowActionsProps {
  id: string
  status: string
  planName: string
}

export function ListingRowActions({ id, status, planName }: ListingRowActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [promoOpen, setPromoOpen] = useState(false)

  const canToggle = ["ACTIVE", "PENDING", "INACTIVE"].includes(status)
  const isLive = status === "ACTIVE" || status === "PENDING"

  const handleToggle = () => {
    startTransition(async () => {
      const res = await toggleListingActive(id)
      if (!res.success) {
        if ((res as any).quotaExceeded) setPromoOpen(true)
        else alert(res.error)
      }
      router.refresh()
    })
  }

  const handleDelete = () => {
    if (!confirm("Hapus iklan ini secara permanen?")) return
    startTransition(async () => {
      const res = await deleteListing(id)
      if (!res.success) alert(res.error)
      router.refresh()
    })
  }

  return (
    <>
      {canToggle && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={handleToggle}
          className="h-8 text-xs"
        >
          {isPending ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Power className="h-3.5 w-3.5 mr-1" />}
          {isLive ? "Nonaktifkan" : "Aktifkan"}
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={isPending}
        onClick={handleDelete}
        className="h-8 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
      <SubscriptionPromoModal
        open={promoOpen}
        onOpenChange={setPromoOpen}
        featureKey="listing_quota"
        currentPlanName={planName}
      />
    </>
  )
}

