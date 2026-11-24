import prisma from "@/lib/prisma"
import { getActiveKostId } from "@/src/lib/kost-context"

export async function getAllPayments() {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  return await prisma.payment.findMany({
    where: {
      tenant: {
        room: { kostId }
      }
    },
    include: {
      tenant: {
        include: { room: true }
      },
      installments: {
        orderBy: { createdAt: "asc" }
      }
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function getActiveTenants() {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  return await prisma.tenant.findMany({
    where: {
      status: "AKTIF",
      room: { kostId }
    },
    include: { room: true },
    orderBy: { name: "asc" },
  })
}
