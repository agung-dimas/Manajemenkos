import prisma from "@/lib/prisma"

const AUTO_SEED_MARKER_PHOTO =
  "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80"

/**
 * Membersihkan iklan otomatis (auto-seed lama) agar hanya kost yang benar-benar
 * mengajukan promosi secara mandiri melalui menu /dashboard/promosi yang tampil di halaman depan.
 */
export async function ensureDefaultKostListings() {
  try {
    // 1. Hapus iklan yang sebelumnya ter-generate otomatis (memiliki foto placeholder Unsplash auto-seed)
    await prisma.kostListing.deleteMany({
      where: {
        photos: {
          has: AUTO_SEED_MARKER_PHOTO,
        },
      },
    })

    // 2. Pastikan seluruh iklan promosi yang sah selalu memakai kuota 1 kamar per iklan
    await prisma.kostListing.updateMany({
      where: { availableRooms: { gt: 1 } },
      data: { availableRooms: 1 },
    })
  } catch (err) {
    console.error("[ensureDefaultKostListings] Error:", err)
  }
}
