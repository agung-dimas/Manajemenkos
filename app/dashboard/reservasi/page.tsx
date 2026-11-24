import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getRefundMetaMap } from "@/src/lib/refund-proof"
import { ReservasiClient, type OwnerReservationItem } from "./reservasi-client"

export const dynamic = "force-dynamic"

export default async function DashboardReservasiPage() {
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost || !userWithKost.kost) {
    redirect("/login")
  }

  const kost = userWithKost.kost

  const rawPayments = await prisma.payment.findMany({
    where: {
      isPromotionBooking: true,
      OR: [
        { kostId: kost.id },
        {
          tenant: {
            room: {
              kostId: kost.id,
            },
          },
        },
      ],
    },
    include: {
      tenant: {
        include: {
          room: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  const refundMetaMap = await getRefundMetaMap(rawPayments.map((p) => p.id))

  const reservations: OwnerReservationItem[] = rawPayments.map((p) => {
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
      durationMonth: p.durationMonth || 1,
      periodLabel: p.periodLabel || `${p.month}/${p.year}`,
      method: p.method || "Midtrans (Online)",
      paymentDate: p.paymentDate ? p.paymentDate.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
      proofUrl: p.proofUrl || null,
      roomNumber: p.roomNumber || p.tenant.room?.number || "-",
      tenantName: p.tenant.name,
      tenantEmail: p.tenant.email || null,
      tenantPhone: p.tenant.phone,
      tenantNik: p.tenant.nik,
      tenantGender: p.tenant.gender,
      tenantAddress: p.tenant.address,
      joinDate: p.tenant.joinDate.toISOString(),
      refundStatus: p.refundStatus || null,
      refundReason: p.refundReason || null,
      refundAmount: p.refundAmount || 0,
      refundBankName: p.refundBankName || null,
      refundAccountNumber: p.refundAccountNumber || null,
      refundAccountHolder: p.refundAccountHolder || null,
      refundProcessedAt: p.refundProcessedAt ? p.refundProcessedAt.toISOString() : null,
      refundProofUrl: execMeta?.proofUrl || null,
      refundAdminNote: execMeta?.adminNote || null,
    }
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Manajemen Reservasi Kamar ({kost.name})
        </h1>
        <p className="text-muted-foreground">
          Pantau seluruh pengajuan reservasi sewa kamar dari halaman promosi, jadwal check-in, rincian DP &amp; uang jaminan Rp 100.000, serta status pembatalan reservasi.
        </p>
      </div>

      <ReservasiClient kostName={kost.name} reservations={reservations} />
    </div>
  )
}
