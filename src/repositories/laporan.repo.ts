import prisma from "@/lib/prisma"
import { getActiveKostId } from "@/src/lib/kost-context"

export async function getLaporanPembayaran() {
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
      }
    },
    orderBy: { createdAt: "desc" }
  })
}
