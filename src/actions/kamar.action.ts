"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/src/lib/supabase/server"
import { createRoom, deleteRoom, updateRoom } from "@/src/repositories/kamar.repo"
import { RoomStatus } from "@prisma/client"

import { getIconForFacility } from "@/src/lib/facilities"
import { parseCurrency } from "@/lib/utils"
import { ensureStorageBuckets } from "@/src/lib/storage-setup"

/**
 * Helper untuk mengunggah foto kamar ke Supabase Storage (bucket 'rooms').
 * Memiliki mekanisme auto-healing jika bucket belum terbentuk.
 */
async function uploadRoomPhoto(photoFile: File): Promise<string | null> {
  if (!photoFile || photoFile.size === 0) return null

  try {
    const supabase = await createClient()
    const rawExt = photoFile.name ? photoFile.name.split(".").pop() : "jpg"
    const fileExt = rawExt && rawExt.length <= 5 ? rawExt.toLowerCase() : "jpg"
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`

    const arrayBuffer = await photoFile.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    let { data: uploadData, error: uploadError } = await supabase.storage
      .from("rooms")
      .upload(fileName, buffer, {
        contentType: photoFile.type || "image/jpeg",
        upsert: true,
      })

    // Jika upload gagal (misal bucket 'rooms' belum dibuat atau policy belum ada),
    // lakukan auto-inisialisasi bucket dan coba lagi sekali
    if (uploadError) {
      console.warn("[uploadRoomPhoto] Percobaan pertama gagal, auto-inisialisasi bucket 'rooms':", uploadError.message)
      try {
        await ensureStorageBuckets()
        const retry = await supabase.storage
          .from("rooms")
          .upload(fileName, buffer, {
            contentType: photoFile.type || "image/jpeg",
            upsert: true,
          })
        uploadData = retry.data
        uploadError = retry.error
      } catch (initErr) {
        console.error("[uploadRoomPhoto] Gagal auto-inisialisasi storage:", initErr)
      }
    }

    if (uploadError || !uploadData) {
      console.error("[uploadRoomPhoto] Gagal upload foto kamar ke Supabase Storage:", uploadError)
      return null
    }

    const { data: publicUrlData } = supabase.storage
      .from("rooms")
      .getPublicUrl(uploadData.path)

    return publicUrlData.publicUrl
  } catch (err) {
    console.error("[uploadRoomPhoto] Terjadi error tak terduga saat upload:", err)
    return null
  }
}

export async function addRoom(formData: FormData) {
  const number = formData.get("number") as string
  const floor = parseInt(formData.get("floor") as string) || 1
  const price = parseCurrency(formData.get("price"))
  const size = formData.get("size") as string
  const description = formData.get("description") as string
  const status = (formData.get("status") as RoomStatus) || "KOSONG"
  const photoFile = formData.get("photo") as File
  const facilitiesRaw = formData.get("facilities") as string

  let facilityNames: string[] = []
  if (facilitiesRaw) {
    try {
      facilityNames = JSON.parse(facilitiesRaw)
    } catch (e) {
      console.error("Gagal parse facilities:", e)
    }
  }

  let photoUrl = ""

  // Logika Upload ke Supabase Storage
  if (photoFile && photoFile.size > 0) {
    const uploadedUrl = await uploadRoomPhoto(photoFile)
    if (uploadedUrl) {
      photoUrl = uploadedUrl
    }
  }

  // Panggil Repository untuk simpan ke database
  try {
    await createRoom({
      number,
      floor,
      price,
      size,
      description,
      status,
      photos: photoUrl ? [photoUrl] : [],
      facilities: facilityNames.length > 0 ? {
        connectOrCreate: facilityNames.map(name => ({
          where: { name },
          create: { name, icon: getIconForFacility(name) }
        }))
      } : undefined
    })
  } catch (dbError) {
    console.error("[addRoom] Gagal menyimpan kamar ke database:", dbError)
    throw dbError
  }

  revalidatePath("/")
  revalidatePath("/dashboard/promosi")
  revalidatePath("/iklan", "layout")
  revalidatePath("/dashboard/kamar")
  revalidatePath("/dashboard/penghuni/tambah")
  redirect("/dashboard/kamar")
}

export async function editRoom(id: string, formData: FormData) {
  const number = formData.get("number") as string
  const floor = parseInt(formData.get("floor") as string) || 1
  const price = parseCurrency(formData.get("price"))
  const size = formData.get("size") as string
  const description = formData.get("description") as string
  const status = formData.get("status") as RoomStatus
  const photoFile = formData.get("photo") as File
  const existingPhoto = formData.get("existingPhoto") as string
  const facilitiesRaw = formData.get("facilities") as string

  let facilityNames: string[] = []
  if (facilitiesRaw) {
    try {
      facilityNames = JSON.parse(facilitiesRaw)
    } catch (e) {
      console.error("Gagal parse facilities:", e)
    }
  }

  let photoUrl = existingPhoto

  // Logika Upload ke Supabase Storage jika ada file foto baru
  if (photoFile && photoFile.size > 0) {
    const uploadedUrl = await uploadRoomPhoto(photoFile)
    if (uploadedUrl) {
      photoUrl = uploadedUrl
    }
  }

  // Panggil Repository untuk update di database
  try {
    await updateRoom(id, {
      number,
      floor,
      price,
      size,
      description,
      status,
      photos: photoUrl ? [photoUrl] : [],
      facilities: {
        set: [],
        connectOrCreate: facilityNames.map(name => ({
          where: { name },
          create: { name, icon: getIconForFacility(name) }
        }))
      }
    })
  } catch (dbError) {
    console.error("[editRoom] Gagal update kamar di database:", dbError)
    throw dbError
  }

  revalidatePath("/")
  revalidatePath("/dashboard/promosi")
  revalidatePath("/iklan", "layout")
  revalidatePath("/dashboard/kamar")
  revalidatePath(`/dashboard/kamar/${id}`)
  revalidatePath("/dashboard/penghuni/tambah")
  redirect("/dashboard/kamar")
}

export async function removeRoom(id: string) {
  let isSuccess = false
  try {
    const deletedRoom = await deleteRoom(id)
    isSuccess = true

    // Bersihkan foto kamar di Supabase Storage jika ada
    if (deletedRoom?.photos && deletedRoom.photos.length > 0) {
      try {
        const supabase = await createClient()
        const fileNames = deletedRoom.photos
          .map((url) => {
            const parts = url.split("/rooms/")
            return parts.length > 1 ? parts[1] : null
          })
          .filter((name): name is string => Boolean(name))

        if (fileNames.length > 0) {
          await supabase.storage.from("rooms").remove(fileNames)
        }
      } catch (storageErr) {
        console.warn("[removeRoom] Gagal membersihkan foto di Supabase:", storageErr)
      }
    }
  } catch (error: any) {
    console.error("[removeRoom] Gagal menghapus kamar:", error)
    const message = encodeURIComponent(error?.message || "Gagal menghapus kamar.")
    revalidatePath("/dashboard/kamar")
    redirect(`/dashboard/kamar?error=${message}`)
  }

  if (isSuccess) {
    revalidatePath("/")
    revalidatePath("/dashboard/promosi")
    revalidatePath("/iklan", "layout")
    revalidatePath("/dashboard/kamar")
    revalidatePath("/dashboard/penghuni/tambah")
    revalidatePath("/dashboard")
    redirect("/dashboard/kamar?success=" + encodeURIComponent("Kamar berhasil dihapus."))
  }
}

