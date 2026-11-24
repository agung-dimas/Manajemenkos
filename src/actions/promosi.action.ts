"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getKostSubscriptionSummary } from "@/src/lib/subscription"
import { ensureStorageBuckets } from "@/src/lib/storage-setup"
import { getListingQuota } from "@/src/lib/listing"
import { notifyUser } from "@/src/lib/notifications"

export interface ListingInput {
  roomId?: string | null
  title: string
  description: string
  roomType?: string
  roomSize?: string
  availableRooms: number
  pricePerMonth: number
  pricePer3Month?: number | null
  pricePer6Month?: number | null
  pricePerYear?: number | null
  deposit?: number | null
  minRentMonths: number
  availableFrom?: string | null
  electricityIncluded: boolean
  photos: string[]
  roomFacilities: string[]
  bathroomFacilities: string[]
  sharedFacilities: string[]
  parkingFacilities: string[]
  rules: string[]
  nearbyPlaces: string[]
  district?: string | null
  addressNotes?: string | null
  mapQuery?: string | null
  latitude?: number | null
  longitude?: number | null
  kostAddress?: string | null
  kostCity?: string | null
}

function revalidateListingPaths(id?: string) {
  revalidatePath("/")
  revalidatePath("/dashboard/promosi")
  revalidatePath("/super-admin")
  revalidatePath("/super-admin/subscriptions")
  if (id) revalidatePath(`/iklan/${id}`)
}

/**
 * Upload satu foto iklan ke Supabase Storage (bucket 'rooms', folder 'listings').
 * Dipanggil satu per satu dari klien agar ukuran request tetap kecil.
 */
export async function uploadListingPhoto(formData: FormData) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) return { success: false as const, error: "Sesi pengelola tidak ditemukan." }

    const file = formData.get("photo") as File | null
    if (!file || file.size === 0) return { success: false as const, error: "File foto kosong." }
    if (!file.type.startsWith("image/")) return { success: false as const, error: "File harus berupa gambar." }

    const supabase = await createClient()
    const rawExt = file.name ? file.name.split(".").pop() : "jpg"
    const ext = rawExt && rawExt.length <= 5 ? rawExt.toLowerCase() : "jpg"
    const fileName = `listings/${userWithKost.kost.id}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`
    const buffer = Buffer.from(await file.arrayBuffer())

    let { data, error } = await supabase.storage
      .from("rooms")
      .upload(fileName, buffer, { contentType: file.type || "image/jpeg", upsert: true })

    if (error) {
      await ensureStorageBuckets().catch(() => null)
      const retry = await supabase.storage
        .from("rooms")
        .upload(fileName, buffer, { contentType: file.type || "image/jpeg", upsert: true })
      data = retry.data
      error = retry.error
    }

    if (error || !data) {
      return { success: false as const, error: error?.message || "Gagal mengunggah foto." }
    }

    const { data: publicUrl } = supabase.storage.from("rooms").getPublicUrl(data.path)
    return { success: true as const, url: publicUrl.publicUrl }
  } catch (err: any) {
    console.error("[uploadListingPhoto]", err)
    return { success: false as const, error: err?.message || "Gagal mengunggah foto." }
  }
}

function validateInput(input: ListingInput): string | null {
  if (!input.title || input.title.trim().length < 10) return "Judul iklan minimal 10 karakter."
  if (!input.description || input.description.trim().length < 30)
    return "Deskripsi iklan minimal 30 karakter agar calon penyewa paham kondisi kost Anda."
  if (!input.pricePerMonth || input.pricePerMonth <= 0) return "Harga sewa per bulan wajib diisi."
  if (!input.photos || input.photos.length < 3)
    return "Unggah minimal 3 foto (tampak depan bangunan, dalam kamar, dan kamar mandi)."
  if (input.roomFacilities.length === 0) return "Pilih minimal 1 fasilitas kamar."
  return null
}

function toData(input: ListingInput) {
  return {
    roomId: input.roomId || null,
    title: input.title.trim(),
    description: input.description.trim(),
    roomType: input.roomType?.trim() || null,
    roomSize: input.roomSize?.trim() || null,
    availableRooms: 1,
    pricePerMonth: input.pricePerMonth,
    pricePer3Month: input.pricePer3Month || null,
    pricePer6Month: input.pricePer6Month || null,
    pricePerYear: input.pricePerYear || null,
    deposit: null,
    minRentMonths: Math.max(1, Math.floor(input.minRentMonths || 1)),
    availableFrom: input.availableFrom ? new Date(input.availableFrom) : null,
    electricityIncluded: Boolean(input.electricityIncluded),
    photos: input.photos.slice(0, 10),
    roomFacilities: input.roomFacilities,
    bathroomFacilities: input.bathroomFacilities,
    sharedFacilities: input.sharedFacilities,
    parkingFacilities: input.parkingFacilities,
    rules: input.rules,
    nearbyPlaces: input.nearbyPlaces.map((p) => p.trim()).filter(Boolean),
    district: input.district?.trim() || null,
    addressNotes: input.addressNotes?.trim() || null,
    mapQuery: input.mapQuery?.trim() || null,
    latitude: typeof input.latitude === "number" && !isNaN(input.latitude) ? input.latitude : null,
    longitude: typeof input.longitude === "number" && !isNaN(input.longitude) ? input.longitude : null,
  }
}

export async function getListingQuotaInfo() {
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost?.kost) return null
  const summary = await getKostSubscriptionSummary(userWithKost.kost.id)
  const planName = summary?.subscription.plan.name || "Gratis"
  const quota = getListingQuota(planName, Boolean(summary?.isExpiredOrSuspended))
  const used = await prisma.kostListing.count({
    where: {
      kostId: userWithKost.kost.id,
      status: { in: ["PENDING", "ACTIVE"] },
      OR: [
        { room: { status: "KOSONG" } },
        {
          roomId: null,
          kost: { rooms: { some: { status: "KOSONG" } } },
        },
      ],
    },
  })
  return { planName, quota, used, canSubmit: used < quota }
}

export async function createListing(input: ListingInput, asDraft = false) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) return { success: false, error: "Sesi pengelola tidak ditemukan." }

    if (!asDraft) {
      const err = validateInput(input)
      if (err) return { success: false, error: err }

      if (input.roomId) {
        const selectedRoom = await prisma.room.findFirst({
          where: { id: input.roomId, kostId: userWithKost.kost.id },
          select: { id: true, status: true },
        })
        if (!selectedRoom) {
          return { success: false, error: "Kamar yang dipilih tidak ditemukan pada kost Anda." }
        }
        if (selectedRoom.status !== "KOSONG") {
          return {
            success: false,
            error:
              "Kamar yang dipilih sedang terisi atau dalam perawatan. Pilih kamar berstatus Kosong untuk dipromosikan.",
          }
        }
      }

      const quotaInfo = await getListingQuotaInfo()
      if (quotaInfo && !quotaInfo.canSubmit) {
        return {
          success: false,
          error: `Kuota iklan Paket ${quotaInfo.planName} sudah penuh (${quotaInfo.used}/${quotaInfo.quota}). Upgrade paket untuk mempromosikan lebih banyak kamar.`,
          quotaExceeded: true,
        }
      }
    } else if (!input.title?.trim()) {
      return { success: false, error: "Isi minimal judul iklan untuk menyimpan draft." }
    }

    if (input.kostAddress?.trim() || input.kostCity?.trim()) {
      await prisma.kost.update({
        where: { id: userWithKost.kost.id },
        data: {
          ...(input.kostAddress?.trim() ? { address: input.kostAddress.trim() } : {}),
          city: "Palembang",
        },
      })
    }

    const listing = await prisma.kostListing.create({
      data: {
        ...toData({ ...input, pricePerMonth: input.pricePerMonth || 0 }),
        kostId: userWithKost.kost.id,
        status: asDraft ? "DRAFT" : "ACTIVE",
        submittedAt: asDraft ? null : new Date(),
        approvedAt: asDraft ? null : new Date(),
      },
    })

    revalidateListingPaths(listing.id)
    return { success: true, id: listing.id }
  } catch (err: any) {
    console.error("[createListing]", err)
    return { success: false, error: err?.message || "Gagal menyimpan iklan." }
  }
}

export async function updateListing(id: string, input: ListingInput, asDraft = false) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) return { success: false, error: "Sesi pengelola tidak ditemukan." }

    const existing = await prisma.kostListing.findFirst({
      where: { id, kostId: userWithKost.kost.id },
    })
    if (!existing) return { success: false, error: "Iklan tidak ditemukan." }

    if (!asDraft) {
      const err = validateInput(input)
      if (err) return { success: false, error: err }

      // Jika iklan sebelumnya tidak menghabiskan kuota (Draft/Ditolak/Nonaktif), cek kuota terlebih dahulu
      if (!["PENDING", "ACTIVE"].includes(existing.status)) {
        const quotaInfo = await getListingQuotaInfo()
        if (quotaInfo && !quotaInfo.canSubmit) {
          return {
            success: false,
            error: `Kuota iklan Paket ${quotaInfo.planName} sudah penuh (${quotaInfo.used}/${quotaInfo.quota}).`,
            quotaExceeded: true,
          }
        }
      }
    }

    if (input.kostAddress?.trim() || input.kostCity?.trim()) {
      await prisma.kost.update({
        where: { id: userWithKost.kost.id },
        data: {
          ...(input.kostAddress?.trim() ? { address: input.kostAddress.trim() } : {}),
          city: "Palembang",
        },
      })
    }

    // Publikasikan langsung perubahan iklan yang diajukan
    await prisma.kostListing.update({
      where: { id },
      data: {
        ...toData({ ...input, pricePerMonth: input.pricePerMonth || 0 }),
        status: asDraft ? "DRAFT" : "ACTIVE",
        rejectionReason: null,
        submittedAt: asDraft ? existing.submittedAt : new Date(),
        approvedAt: asDraft ? existing.approvedAt : new Date(),
      },
    })

    revalidateListingPaths(id)
    return { success: true, id }
  } catch (err: any) {
    console.error("[updateListing]", err)
    return { success: false, error: err?.message || "Gagal memperbarui iklan." }
  }
}

export async function toggleListingActive(id: string) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) return { success: false, error: "Sesi pengelola tidak ditemukan." }

    const listing = await prisma.kostListing.findFirst({ where: { id, kostId: userWithKost.kost.id } })
    if (!listing) return { success: false, error: "Iklan tidak ditemukan." }

    if (listing.status === "ACTIVE" || listing.status === "PENDING") {
      await prisma.kostListing.update({ where: { id }, data: { status: "INACTIVE" } })
    } else if (listing.status === "INACTIVE") {
      const quotaInfo = await getListingQuotaInfo()
      if (quotaInfo && !quotaInfo.canSubmit) {
        return {
          success: false,
          error: `Kuota iklan Paket ${quotaInfo.planName} sudah penuh. Nonaktifkan iklan lain atau upgrade paket.`,
          quotaExceeded: true,
        }
      }
      // Iklan yang pernah disetujui dapat langsung tayang kembali
      await prisma.kostListing.update({
        where: { id },
        data: { status: listing.approvedAt ? "ACTIVE" : "PENDING" },
      })
    } else {
      return { success: false, error: "Status iklan ini tidak dapat diubah. Silakan edit & ajukan ulang." }
    }

    revalidateListingPaths(id)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Gagal mengubah status iklan." }
  }
}

export async function deleteListing(id: string) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) return { success: false, error: "Sesi pengelola tidak ditemukan." }
    await prisma.kostListing.deleteMany({ where: { id, kostId: userWithKost.kost.id } })
    revalidateListingPaths(id)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Gagal menghapus iklan." }
  }
}

/* ======================= PUBLIC ======================= */

export async function recordListingInquiry(id: string) {
  try {
    await prisma.kostListing.update({
      where: { id },
      data: { inquiryCount: { increment: 1 } },
    })
  } catch {
    // abaikan
  }
}

/* ======================= SUPER ADMIN ======================= */

async function requireSuperAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Sesi login tidak ditemukan.")
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  if (dbUser?.role !== "SUPER_ADMIN") throw new Error("Akses Super Admin diperlukan.")
  return dbUser
}

export async function approveListing(id: string) {
  try {
    await requireSuperAdmin()
    const updated = await prisma.kostListing.update({
      where: { id },
      data: { status: "ACTIVE", approvedAt: new Date(), rejectionReason: null },
      include: {
        kost: { select: { name: true, ownerId: true } },
      },
    })

    await notifyUser({
      userId: updated.kost.ownerId,
      title: "Iklan Promosi Kamar Disetujui",
      message: `Iklan "${updated.title}" pada ${updated.kost.name} telah disetujui moderator dan otomatis tayang selama kamar berstatus Kosong.`,
    })

    revalidateListingPaths(id)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Gagal menyetujui iklan." }
  }
}

export async function rejectListing(id: string, reason: string) {
  try {
    await requireSuperAdmin()
    const cleanReason =
      reason?.trim() || "Data iklan belum lengkap / foto kurang jelas."

    const updated = await prisma.kostListing.update({
      where: { id },
      data: {
        status: "REJECTED",
        rejectionReason: cleanReason,
      },
      include: {
        kost: { select: { name: true, ownerId: true } },
      },
    })

    await notifyUser({
      userId: updated.kost.ownerId,
      title: "Iklan Promosi Perlu Diperbaiki",
      message: `Iklan "${updated.title}" pada ${updated.kost.name} ditolak moderator dengan catatan: "${cleanReason}". Silakan perbaiki di menu Promosi.`,
    })

    revalidateListingPaths(id)
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Gagal menolak iklan." }
  }
}

export async function deactivateListingBySuperAdmin(id: string) {
  try {
    await requireSuperAdmin()
    const updated = await prisma.kostListing.update({
      where: { id },
      data: { status: "INACTIVE" },
      include: {
        kost: { select: { name: true, ownerId: true } },
      },
    })

    await notifyUser({
      userId: updated.kost.ownerId,
      title: "Iklan Promosi Dinonaktifkan Sementara",
      message: `Iklan "${updated.title}" pada ${updated.kost.name} dinonaktifkan sementara oleh Super Admin.`,
    })

    revalidateListingPaths(id)
    return { success: true }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Gagal menonaktifkan iklan.",
    }
  }
}
