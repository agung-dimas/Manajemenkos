"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Lock, Plus } from "lucide-react"
import { SubscriptionPromoModal } from "@/src/components/subscription/subscription-promo-modal"

interface NewListingButtonProps {
  canSubmit: boolean
  planName: string
  label?: string
}

export function NewListingButton({ canSubmit, planName, label = "Ajukan Iklan Baru" }: NewListingButtonProps) {
  const [open, setOpen] = useState(false)

  if (canSubmit) {
    return (
      <Button asChild className="bg-emerald-600 hover:bg-emerald-700 text-white w-full sm:w-auto">
        <Link href="/dashboard/promosi/baru">
          <Plus className="h-4 w-4 mr-1.5" /> {label}
        </Link>
      </Button>
    )
  }

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-amber-600 hover:bg-amber-700 text-white w-full sm:w-auto"
      >
        <Lock className="h-4 w-4 mr-1.5" /> {label} (Kuota Penuh)
      </Button>
      <SubscriptionPromoModal
        open={open}
        onOpenChange={setOpen}
        featureKey="listing_quota"
        currentPlanName={planName}
      />
    </>
  )
}

