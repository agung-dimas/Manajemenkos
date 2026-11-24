import prisma from "@/lib/prisma"
import { getActiveKostId } from "@/src/lib/kost-context"
import { getKostSubscriptionSummary } from "@/src/lib/subscription"

export async function getAllTenants(statusFilter?: "AKTIF" | "TIDAK_AKTIF") {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  return await prisma.tenant.findMany({
    where: {
      room: { kostId },
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    include: {
      room: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 10
      }
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function getAvailableRooms() {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  try {
    const staleRooms = await prisma.room.findMany({
      where: {
        kostId,
        status: "TERISI",
        tenants: {
          none: {
            status: "AKTIF"
          }
        }
      },
      select: { id: true }
    })

    if (staleRooms.length > 0) {
      await prisma.room.updateMany({
        where: {
          id: { in: staleRooms.map(r => r.id) }
        },
        data: {
          status: "KOSONG"
        }
      })
    }
  } catch (err) {
    console.error("Gagal sinkronisasi status kamar:", err)
  }

  const [allKostRoomIds, subSummary] = await Promise.all([
    prisma.room.findMany({
      where: { kostId },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    }),
    getKostSubscriptionSummary(kostId),
  ])

  const effectiveLimit = subSummary?.effectiveMaxRooms ?? 5
  const allowedRoomIds = allKostRoomIds.slice(0, effectiveLimit).map((r) => r.id)

  return await prisma.room.findMany({
    where: {
      kostId,
      id: { in: allowedRoomIds },
      AND: [
        { status: { not: "MAINTENANCE" } },
        {
          OR: [
            { status: "KOSONG" },
            {
              tenants: {
                none: {
                  status: "AKTIF"
                }
              }
            }
          ]
        }
      ]
    },
    include: { facilities: true },
    orderBy: { number: "asc" },
  })
}

export async function getTenantById(id: string) {
  const kostId = await getActiveKostId()
  return await prisma.tenant.findFirst({
    where: {
      id,
      ...(kostId ? { room: { kostId } } : {}),
    },
    include: {
      room: true,
      payments: {
        orderBy: { createdAt: "desc" },
      },
    },
  })
}

export async function getRoomsForTenantEdit(currentRoomId: string) {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  return await prisma.room.findMany({
    where: {
      kostId,
      status: { not: "MAINTENANCE" },
      OR: [
        { id: currentRoomId },
        { status: "KOSONG" },
        {
          tenants: {
            none: {
              status: "AKTIF",
            },
          },
        },
      ],
    },
    include: { facilities: true },
    orderBy: { number: "asc" },
  })
}
