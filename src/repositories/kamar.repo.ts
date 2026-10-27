import prisma from "@/lib/prisma"
import { Room, Prisma } from "@prisma/client"

export async function getAllRooms() {
  // Auto-sinkronisasi status kamar jika ada kamar TERISI yang tidak lagi memiliki penghuni AKTIF
  try {
    const staleRooms = await prisma.room.findMany({
      where: {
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

  return await prisma.room.findMany({
    include: { facilities: true },
    orderBy: { createdAt: "desc" },
  })
}

export async function createRoom(data: Prisma.RoomCreateInput) {
  return await prisma.room.create({
    data,
    include: { facilities: true },
  })
}

export async function deleteRoom(id: string) {
  return await prisma.$transaction(async (tx) => {
    // 1. Ambil data kamar beserta seluruh penghuninya
    const room = await tx.room.findUnique({
      where: { id },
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
      throw new Error("Kamar tidak ditemukan.")
    }

    // 2. Proteksi: Kamar yang masih memiliki penghuni AKTIF tidak boleh dihapus
    const activeTenants = room.tenants.filter((t) => t.status === "AKTIF")
    if (activeTenants.length > 0) {
      const names = activeTenants.map((t) => t.name).join(", ")
      throw new Error(
        `Kamar ${room.number} tidak dapat dihapus karena masih ditempati oleh penghuni AKTIF (${names}). Harap lakukan checkout penghuni terlebih dahulu.`
      )
    }

    // 3. Bersihkan data penghuni yang sudah TIDAK_AKTIF (riwayat checkout lama di kamar ini)
    const inactiveTenantIds = room.tenants.map((t) => t.id)
    if (inactiveTenantIds.length > 0) {
      // Hapus PaymentInstallment dari pembayaran milik tenant-tenant tersebut
      await tx.paymentInstallment.deleteMany({
        where: {
          payment: {
            tenantId: { in: inactiveTenantIds },
          },
        },
      })

      // Hapus Payment milik tenant-tenant tersebut
      await tx.payment.deleteMany({
        where: {
          tenantId: { in: inactiveTenantIds },
        },
      })

      // Hapus data Tenant yang sudah checkout
      await tx.tenant.deleteMany({
        where: {
          id: { in: inactiveTenantIds },
        },
      })
    }

    // 4. Putuskan relasi fasilitas (many-to-many join table)
    await tx.room.update({
      where: { id },
      data: {
        facilities: { set: [] },
      },
    })

    // 5. Hapus record kamar
    const deleted = await tx.room.delete({
      where: { id },
    })

    return deleted
  })
}


export async function getRoomById(id: string) {
  return await prisma.room.findUnique({
    where: { id },
    include: { facilities: true },
  })
}

export async function getRoomDetail(id: string) {
  return await prisma.room.findUnique({
    where: { id },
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
  return await prisma.room.update({
    where: { id },
    data,
  })
}
