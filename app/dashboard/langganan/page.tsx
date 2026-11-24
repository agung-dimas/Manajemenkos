import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getDefaultPlans, getKostSubscriptionSummary } from "@/src/lib/subscription"
import { getKostWalletSummary } from "@/src/repositories/pencairan.repo"
import { SubscriptionClient } from "./SubscriptionClient"

export const dynamic = "force-dynamic"

export default async function LanggananPage() {
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost?.kost) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Data kost tidak ditemukan. Silakan masuk kembali.
      </div>
    )
  }

  const [subSummary, plans, walletSummary] = await Promise.all([
    getKostSubscriptionSummary(userWithKost.kost.id),
    getDefaultPlans(),
    getKostWalletSummary(),
  ])

  if (!subSummary) {
    return null
  }

  const {
    subscription,
    usage,
    isExpiredOrSuspended,
    effectiveMaxRooms,
    effectiveMaxLocations,
    isOverRoomQuota,
    overQuotaRoomCount,
    daysRemaining,
  } = subSummary

  const endDate = subscription.currentPeriodEnd || subscription.trialEndsAt

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Paket & Langganan SaaS</h1>
        <p className="text-muted-foreground">
          Kelola paket langganan, batas kuota kamar & lokasi kost, serta masa aktif akun pengelola Anda.
        </p>
      </div>

      <SubscriptionClient
        kostName={userWithKost.kost.name}
        currentPlan={subscription.plan}
        status={subscription.status}
        startedAt={subscription.startedAt.toISOString()}
        endDate={endDate ? new Date(endDate).toISOString() : null}
        daysRemaining={daysRemaining}
        usage={usage}
        effectiveMaxRooms={effectiveMaxRooms}
        effectiveMaxLocations={effectiveMaxLocations}
        isExpiredOrSuspended={isExpiredOrSuspended}
        isOverRoomQuota={isOverRoomQuota}
        overQuotaRoomCount={overQuotaRoomCount}
        walletBalance={walletSummary?.availableBalance || 0}
        plans={plans}
      />
    </div>
  )
}

