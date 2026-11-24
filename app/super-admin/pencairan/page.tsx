import Link from "next/link"
import { redirect } from "next/navigation"
import { createClient } from "@/src/lib/supabase/server"
import prisma from "@/lib/prisma"
import { getSuperAdminPencairanData } from "@/src/repositories/pencairan.repo"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Settings } from "lucide-react"
import {
  PencairanManagerClient,
  type SuperAdminWithdrawalItem,
} from "./pencairan-manager-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminPencairanPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  const { withdrawals, partnerWallets, withdrawalFeeConfig } =
    await getSuperAdminPencairanData()

  const serializedWithdrawals: SuperAdminWithdrawalItem[] = withdrawals.map(
    (w) => ({
      id: w.id,
      kostId: w.kostId,
      kostName: w.kost.name,
      kostCity: w.kost.city,
      kostPhone: w.kost.phone,
      ownerId: w.kost.owner.id,
      ownerName: w.kost.owner.name,
      ownerEmail: w.kost.owner.email,
      amount: w.amount,
      feePercent: w.feePercent,
      feeAmount: w.feeAmount,
      netAmount: w.netAmount,
      bankName: w.bankName,
      accountNumber: w.accountNumber,
      accountHolder: w.accountHolder,
      status: w.status,
      notes: w.notes,
      proofUrl: w.proofUrl,
      requestedAt: w.requestedAt.toISOString(),
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
    })
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Pencairan Dana Mitra Kost
          </h1>
          <p className="text-muted-foreground">
            Kelola antrean penarikan saldo Dompet Pembayaran Online dari seluruh mitra kost, verifikasi transfer &amp; bukti pembayaran, serta pantau saldo dompet tiap mitra.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href="/super-admin/settings">
              <Settings className="h-4 w-4 mr-1.5" />
              Atur Fee Tarik Saldo
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href="/super-admin">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Kembali ke Ringkasan
            </Link>
          </Button>
        </div>
      </div>

      <PencairanManagerClient
        withdrawals={serializedWithdrawals}
        partnerWallets={partnerWallets}
        feeConfig={withdrawalFeeConfig}
      />
    </div>
  )
}
