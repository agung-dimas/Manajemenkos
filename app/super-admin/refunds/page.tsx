import Link from "next/link"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { getRefundMetaMap } from "@/src/lib/refund-proof"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import {
  RefundsManagerClient,
  type SuperAdminReservationRefundItem,
} from "./refunds-manager-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminRefundsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  const [rawBookings, allKosts] = await Promise.all([
    prisma.payment.findMany({
      where: {
        OR: [
          { isPromotionBooking: true },
          { refundStatus: { not: null } },
        ],
      },
      include: {
        tenant: {
          include: {
            room: {
              include: {
                kost: {
                  include: {
                    owner: {
                      select: { name: true, email: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.kost.findMany({
      select: {
        id: true,
        name: true,
        city: true,
        owner: {
          select: { name: true, email: true },
        },
      },
    }),
  ])

  const kostMap = new Map(allKosts.map((k) => [k.id, k]))
  const refundMetaMap = await getRefundMetaMap(rawBookings.map((p) => p.id))

  const items: SuperAdminReservationRefundItem[] = rawBookings.map((p) => {
    const resolvedKost =
      p.tenant.room?.kost || (p.kostId ? kostMap.get(p.kostId) : undefined)
    const execMeta = refundMetaMap.get(p.id)

    return {
      id: p.id,
      invoiceNumber: p.invoiceNumber || `INV-${p.id.slice(0, 8).toUpperCase()}`,
      bookingType: p.bookingType === "FULL" ? "FULL" : "DP",
      status: p.status,
      amount: p.amount,
      paidAmount: p.paidAmount,
      guaranteeAmount: p.guaranteeAmount || 0,
      platformFee: p.platformFee || 0,
      ownerNetAmount: p.ownerNetAmount || 0,
      periodLabel: p.periodLabel || `${p.month}/${p.year}`,
      method: p.method || "Midtrans (Online)",
      paymentDate: p.paymentDate ? p.paymentDate.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
      kostName: resolvedKost?.name || "Kost Mitra",
      kostCity: resolvedKost?.city || "-",
      ownerName: resolvedKost?.owner?.name || "-",
      roomNumber: p.roomNumber || p.tenant.room?.number || "-",
      tenantName: p.tenant.name,
      tenantEmail: p.tenant.email || null,
      tenantPhone: p.tenant.phone,
      tenantNik: p.tenant.nik,
      joinDate: p.tenant.joinDate.toISOString(),
      refundStatus: p.refundStatus || null,
      refundReason: p.refundReason || null,
      refundAmount: p.refundAmount || 0,
      refundBankName: p.refundBankName || null,
      refundAccountNumber: p.refundAccountNumber || null,
      refundAccountHolder: p.refundAccountHolder || null,
      refundProcessedAt: p.refundProcessedAt
        ? p.refundProcessedAt.toISOString()
        : null,
      refundProofUrl: execMeta?.proofUrl || null,
      refundAdminNote: execMeta?.adminNote || null,
    }
  })

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Manajemen Pembatalan Reservasi &amp; Refund
          </h1>
          <p className="text-muted-foreground">
            Verifikasi pengajuan pembatalan reservasi calon penyewa, rincian potongan uang jaminan Rp 100.000, serta eksekusi transfer refund oleh Super Admin.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/super-admin">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Kembali ke Ringkasan
          </Link>
        </Button>
      </div>

      <RefundsManagerClient items={items} />
    </div>
  )
}
