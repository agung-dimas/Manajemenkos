"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import {
  getPalembangMapKosts,
  savePalembangMapKosts,
  type MapKostType,
  type PalembangMapKost,
} from "@/src/lib/palembang-map"
import { DEFAULT_PALEMBANG_MAP_KOSTS } from "@/src/lib/palembang-map-seed"

async function requireSuperAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Sesi login tidak ditemukan.")

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  })
  if (dbUser?.role !== "SUPER_ADMIN") {
    throw new Error("Akses Super Admin diperlukan.")
  }
}

export interface MapKostFormInput {
  name: string
  address: string
  district: string
  latitude: number
  longitude: number
  totalRooms: number
  type: MapKostType
  priceMin: number
  priceMax: number
  isActive: boolean
}

function validateInput(input: MapKostFormInput): string | null {
  if (!input.name.trim()) return "Nama kost wajib diisi."
  if (!input.address.trim()) return "Alamat kost wajib diisi."
  if (!input.district.trim()) return "Kecamatan / area wajib diisi."

  const lat = Number(input.latitude)
  const lng = Number(input.longitude)
  if (!Number.isFinite(lat) || lat < -11 || lat > 6) {
    return "Latitude tidak valid (contoh Palembang: -2.981055)."
  }
  if (!Number.isFinite(lng) || lng < 95 || lng > 141) {
    return "Longitude tidak valid (contoh Palembang: 104.7499621)."
  }

  const rooms = Math.floor(Number(input.totalRooms))
  if (!Number.isFinite(rooms) || rooms < 1) {
    return "Jumlah kamar minimal 1."
  }

  const pMin = Number(input.priceMin)
  const pMax = Number(input.priceMax || input.priceMin)
  if (!Number.isFinite(pMin) || pMin < 50000) {
    return "Harga sewa minimal Rp 50.000."
  }
  if (!Number.isFinite(pMax) || pMax < pMin) {
    return "Harga maksimum tidak boleh lebih kecil dari harga minimum."
  }

  return null
}

function revalidateMapRoutes() {
  revalidatePath("/peta-kost")
  revalidatePath("/super-admin/peta-kost")
}

export async function createMapKostAction(input: MapKostFormInput) {
  try {
    await requireSuperAdmin()
    const err = validateInput(input)
    if (err) return { success: false, error: err }

    const current = await getPalembangMapKosts()
    const newItem: PalembangMapKost = {
      id: `map-kost-${Date.now()}`,
      name: input.name.trim(),
      address: input.address.trim(),
      district: input.district.trim(),
      latitude: Number(Number(input.latitude).toFixed(7)),
      longitude: Number(Number(input.longitude).toFixed(7)),
      totalRooms: Math.floor(Number(input.totalRooms)),
      type: input.type,
      priceMin: Math.round(Number(input.priceMin)),
      priceMax: Math.round(Number(input.priceMax || input.priceMin)),
      isActive: Boolean(input.isActive),
    }

    await savePalembangMapKosts([newItem, ...current])
    revalidateMapRoutes()
    return { success: true, item: newItem }
  } catch (e: unknown) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Gagal menambahkan titik kost.",
    }
  }
}

export async function updateMapKostAction(id: string, input: MapKostFormInput) {
  try {
    await requireSuperAdmin()
    const err = validateInput(input)
    if (err) return { success: false, error: err }

    const current = await getPalembangMapKosts()
    const index = current.findIndex((item) => item.id === id)
    if (index === -1) {
      return { success: false, error: "Data titik kost tidak ditemukan." }
    }

    const updated: PalembangMapKost = {
      id,
      name: input.name.trim(),
      address: input.address.trim(),
      district: input.district.trim(),
      latitude: Number(Number(input.latitude).toFixed(7)),
      longitude: Number(Number(input.longitude).toFixed(7)),
      totalRooms: Math.floor(Number(input.totalRooms)),
      type: input.type,
      priceMin: Math.round(Number(input.priceMin)),
      priceMax: Math.round(Number(input.priceMax || input.priceMin)),
      isActive: Boolean(input.isActive),
    }

    const next = [...current]
    next[index] = updated
    await savePalembangMapKosts(next)
    revalidateMapRoutes()
    return { success: true, item: updated }
  } catch (e: unknown) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Gagal memperbarui titik kost.",
    }
  }
}

export async function toggleMapKostActiveAction(id: string) {
  try {
    await requireSuperAdmin()
    const current = await getPalembangMapKosts()
    const next = current.map((item) =>
      item.id === id ? { ...item, isActive: !item.isActive } : item
    )
    await savePalembangMapKosts(next)
    revalidateMapRoutes()
    return { success: true }
  } catch (e: unknown) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Gagal mengubah status titik kost.",
    }
  }
}

export async function deleteMapKostAction(id: string) {
  try {
    await requireSuperAdmin()
    const current = await getPalembangMapKosts()
    const next = current.filter((item) => item.id !== id)
    await savePalembangMapKosts(next)
    revalidateMapRoutes()
    return { success: true }
  } catch (e: unknown) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Gagal menghapus titik kost.",
    }
  }
}

export async function resetDefaultMapKostsAction() {
  try {
    await requireSuperAdmin()
    await savePalembangMapKosts(DEFAULT_PALEMBANG_MAP_KOSTS)
    revalidateMapRoutes()
    return {
      success: true,
      count: DEFAULT_PALEMBANG_MAP_KOSTS.length,
    }
  } catch (e: unknown) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Gagal memulihkan data awal.",
    }
  }
}
