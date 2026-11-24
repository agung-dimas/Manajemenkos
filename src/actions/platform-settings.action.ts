"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"

async function requireSuperAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Sesi login tidak ditemukan.")
  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } })
  if (dbUser?.role !== "SUPER_ADMIN") throw new Error("Akses Super Admin diperlukan.")
}

export async function updatePlatformSettings(formData: FormData) {
  await requireSuperAdmin()
  const platformName = String(formData.get("platformName") || "").trim()
  const logoUrl = String(formData.get("logoUrl") || "").trim() || null
  const accentColor = String(formData.get("accentColor") || "#059669").trim()
  const supportEmail = String(formData.get("supportEmail") || "").trim() || null

  if (!platformName) return { error: "Nama platform wajib diisi." }
  if (!/^#[0-9a-fA-F]{6}$/.test(accentColor)) return { error: "Warna aksen harus berupa kode HEX valid." }

  await prisma.platformSetting.upsert({
    where: { id: "platform" },
    update: { platformName, logoUrl, accentColor, supportEmail },
    create: { id: "platform", platformName, logoUrl, accentColor, supportEmail },
  })
  revalidatePath("/super-admin", "layout")
  return { success: true }
}
