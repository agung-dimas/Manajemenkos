import prisma from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import { getActiveKostId } from "@/src/lib/kost-context"
import { getKostSubscriptionSummary } from "@/src/lib/subscription"

export async function getAllRooms() {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  // Auto-sinkronisasi status kamar jika ada kamar TERISI yang tidak lagi memiliki penghuni AKTIF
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
        where: { id: { in: staleRooms.map(r => r.id) } },
        data: { status: "KOSONG" }
      })
    }
  } catch (err) {
    console.error("Gagal sinkronisasi status kamar:", err)
  }

  const [rooms, subSummary] = await Promise.all([
    prisma.room.findMany({
      where: { kostId },
      include: { facilities: true },
      orderBy: { createdAt: "asc" },
    }),
    getKostSubscriptionSummary(kostId),
  ])

  const effectiveLimit = subSummary?.effectiveMaxRooms ?? 5

  // Kamar ke-1 s/d ke-effectiveLimit tetap aktif, sedangkan kamar selebihnya ditandai isLockedByQuota = true jika langganan habis/melebihi kuota
  return rooms
    .map((room, index) => ({
      ...room,
      isLockedByQuota: index >= effectiveLimit,
    }))
    .reverse()
}

export async function createRoom(data: Prisma.RoomCreateInput) {
  const kostId = await getActiveKostId()
  if (!kostId) {
    throw new Error("Akun Anda belum terhubung dengan data Kost.")
  }

  // Cek batas kuota kamar efektif berdasarkan paket langganan SaaS & masa aktifnya
  const subSummary = await getKostSubscriptionSummary(kostId)
  if (subSummary) {
    if (subSummary.isExpiredOrSuspended && subSummary.isAtRoomQuota) {
      throw new Error(
        `Masa langganan Paket ${subSummary.subscription.plan.name} Anda telah berakhir. Jumlah kamar Anda saat ini (${subSummary.usage.rooms} kamar) telah mencapai/melebihi kuota Paket Gratis (${subSummary.effectiveMaxRooms} kamar). Silakan perpanjang langganan di menu Langganan.`
      )
    }
    if (subSummary.isAtRoomQuota) {
      throw new Error(
        `Kuota kamar pada Paket ${subSummary.subscription.plan.name} telah penuh (${subSummary.usage.rooms}/${subSummary.effectiveMaxRooms} kamar). Silakan upgrade paket langganan di menu Langganan.`
      )
    }
  }

  // Pastikan nomor kamar unik di dalam kost yang sama
  const existing = await prisma.room.findFirst({
    where: {
      kostId,
      number: { equals: data.number, mode: "insensitive" }
    }
  })

  if (existing) {
    throw new Error(`Kamar dengan nomor "${data.number}" sudah terdaftar di kost Anda.`)
  }

  return await prisma.room.create({
    data: {
      ...data,
      kost: { connect: { id: kostId } }
    },
    include: { facilities: true },
  })
}

export async function deleteRoom(id: string) {
  const kostId = await getActiveKostId()

  return await prisma.$transaction(async (tx) => {
    const room = await tx.room.findFirst({
      where: { id, ...(kostId ? { kostId } : {}) },
      include: {
        tenants: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    })

    if (!room) {
      throw new Error("Kamar tidak ditemukan atau bukan milik kost Anda.")
    }

    const activeTenants = room.tenants.filter((t) => t.status === "AKTIF")
    if (activeTenants.length > 0) {
      const names = activeTenants.map((t) => t.name).join(", ")
      throw new Error(
        `Kamar ${room.number} tidak dapat dihapus karena masih ditempati oleh penghuni AKTIF (${names}). Harap lakukan checkout penghuni terlebih dahulu.`
      )
    }

    const inactiveTenantIds = room.tenants.map((t) => t.id)
    if (inactiveTenantIds.length > 0) {
      await tx.paymentInstallment.deleteMany({
        where: {
          payment: {
            tenantId: { in: inactiveTenantIds },
          },
        },
      })

      await tx.payment.deleteMany({
        where: {
          tenantId: { in: inactiveTenantIds },
        },
      })

      await tx.tenant.deleteMany({
        where: {
          id: { in: inactiveTenantIds },
        },
      })
    }

    await tx.room.update({
      where: { id },
      data: {
        facilities: { set: [] },
      },
    })

    const deleted = await tx.room.delete({
      where: { id },
    })

    return deleted
  })
}

export async function getRoomById(id: string) {
  const kostId = await getActiveKostId()
  return await prisma.room.findFirst({
    where: { id, ...(kostId ? { kostId } : {}) },
    include: { facilities: true },
  })
}

export async function getRoomDetail(id: string) {
  const kostId = await getActiveKostId()
  return await prisma.room.findFirst({
    where: { id, ...(kostId ? { kostId } : {}) },
    include: {
      facilities: true,
      tenants: {
        orderBy: { createdAt: "desc" },
        include: {
          payments: {
            orderBy: { createdAt: "desc" },
            take: 5
          }
        }
      }
    },
  })
}

export async function updateRoom(id: string, data: Prisma.RoomUpdateInput) {
  const kostId = await getActiveKostId()
  const room = await prisma.room.findFirst({
    where: { id, ...(kostId ? { kostId } : {}) }
  })
  if (!room) {
    throw new Error("Kamar tidak ditemukan atau bukan milik kost Anda.")
  }

  return await prisma.room.update({
    where: { id },
    data,
  })
}
