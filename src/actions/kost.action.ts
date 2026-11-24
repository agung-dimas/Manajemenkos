"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createKostSlug, getCurrentUserWithKost, getManagedKosts } from "@/src/lib/kost-context"
import { ensureKostSubscription, getSubscriptionUsage } from "@/src/lib/subscription"

export async function switchKost(kostId: string) {
  const kosts = await getManagedKosts()
  if (!kosts.some((kost) => kost.id === kostId)) {
    return { success: false, error: "Lokasi kost tidak ditemukan." }
  }

  const cookieStore = await cookies()
  cookieStore.set("active_kost_id", kostId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  })
  revalidatePath("/dashboard", "layout")
  return { success: true }
}

export async function createManagedKost(formData: FormData) {
  const user = await getCurrentUserWithKost()
  if (!user) return { success: false, error: "Sesi pengelola tidak ditemukan." }
  const activeSubscription = await ensureKostSubscription(user.kost.id)
  const usage = await getSubscriptionUsage(user.kost.id)
  if (usage.locations >= activeSubscription.plan.maxLocations) {
    return { success: false, error: `Paket ${activeSubscription.plan.name} hanya mendukung ${activeSubscription.plan.maxLocations} lokasi.` }
  }

  const name = String(formData.get("name") || "").trim()
  const city = "Palembang"
  const district = String(formData.get("district") || "").trim()
  const rawAddress = String(formData.get("address") || "").trim()
  const address =
    rawAddress && district && !rawAddress.toLowerCase().includes(district.toLowerCase())
      ? `${rawAddress}, Kec. ${district}, Kota Palembang`
      : rawAddress
  if (!name || !address) {
    return { success: false, error: "Nama lokasi dan alamat kost di Palembang wajib diisi." }
  }

  const baseSlug = createKostSlug(name)
  const slugTaken = await prisma.kost.findUnique({ where: { slug: baseSlug } })
  const slug = slugTaken
    ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
    : baseSlug

  const kost = await prisma.kost.create({
    data: {
      name,
      slug,
      city,
      address,
      phone: user.kost?.phone || "",
      ownerId: user.id,
    },
  })
  await ensureKostSubscription(kost.id)

  const cookieStore = await cookies()
  cookieStore.set("active_kost_id", kost.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  })
  revalidatePath("/dashboard", "layout")
  return { success: true }
}
