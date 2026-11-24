"use client"

import { useTransition } from "react"
import { Button } from "@/components/ui/button"
import { CheckCircle2, XCircle, Loader2 } from "lucide-react"
import { changeSubscriptionPlan, updateSubscriptionStatus } from "@/src/actions/subscription.action"
import { updateWithdrawalStatus } from "@/src/actions/pencairan.action"

export function SubscriptionActions({
  subscriptionId,
  currentPlanId,
  currentStatus,
  plans,
}: {
  subscriptionId: string
  currentPlanId: string
  currentStatus: string
  plans: { id: string; name: string }[]
}) {
  const [isPending, startTransition] = useTransition()

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <select
        disabled={isPending}
        value={currentPlanId}
        aria-label="Pilih paket langganan"
        onChange={(event) =>
          startTransition(() => {
            void changeSubscriptionPlan(subscriptionId, event.target.value)
          })
        }
        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      >
        {plans.map((plan) => (
          <option key={plan.id} value={plan.id}>
            Paket {plan.name}
          </option>
        ))}
      </select>

      {currentStatus !== "ACTIVE" ? (
        <Button
          size="sm"
          disabled={isPending}
          className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
          onClick={() =>
            startTransition(() => {
              void updateSubscriptionStatus(subscriptionId, "ACTIVE")
            })
          }
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
              Aktifkan
            </>
          )}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
          onClick={() =>
            startTransition(() => {
              void updateSubscriptionStatus(subscriptionId, "CANCELED")
            })
          }
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <>
              <XCircle className="h-3.5 w-3.5 mr-1" />
              Tangguhkan
            </>
          )}
        </Button>
      )}
    </div>
  )
}

export function WithdrawalAdminActions({
  withdrawalId,
  status,
}: {
  withdrawalId: string
  status: string
}) {
  const [isPending, startTransition] = useTransition()

  if (status !== "PENDING" && status !== "DIPROSES") {
    return (
      <span className="text-xs text-muted-foreground">
        Selesai diproses
      </span>
    )
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <Button
        size="sm"
        disabled={isPending}
        className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
        onClick={() =>
          startTransition(() => {
            void updateWithdrawalStatus(withdrawalId, "SELESAI")
          })
        }
      >
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Sudah Ditransfer
          </>
        )}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={isPending}
        className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
        onClick={() =>
          startTransition(() => {
            void updateWithdrawalStatus(withdrawalId, "DITOLAK")
          })
        }
      >
        <XCircle className="h-3.5 w-3.5 mr-1" />
        Tolak
      </Button>
    </div>
  )
}
