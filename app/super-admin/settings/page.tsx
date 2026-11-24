import Link from "next/link"
import prisma from "@/lib/prisma"
import { getReminderSettings, getWithdrawalFeeConfig } from "@/src/actions/settings.action"
import { PlatformSettingsForm } from "./settings-form"
import { BillingScheduleCard } from "@/src/components/super-admin/billing-schedule-card"
import { WithdrawalFeeCard } from "@/src/components/super-admin/withdrawal-fee-card"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function SuperAdminSettingsPage() {
  const [settings, billingSettings, withdrawalFeeConfig] = await Promise.all([
    prisma.platformSetting.findUnique({ where: { id: "platform" } }),
    getReminderSettings(),
    getWithdrawalFeeConfig(),
  ])

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pengaturan &amp; Kustomisasi Platform</h1>
          <p className="text-muted-foreground">
            Atur identitas brand platform SaaS, jadwal custom tagihan, serta fee tarik saldo pemilik kost.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/super-admin">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Kembali ke Ringkasan
          </Link>
        </Button>
      </div>

      <PlatformSettingsForm settings={settings} />
      <BillingScheduleCard initialSettings={billingSettings} />
      <WithdrawalFeeCard initialConfig={withdrawalFeeConfig} />
    </div>
  )
}
