import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export function createKostSlug(name: string, suffix?: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "kost"

  return suffix ? `${base}-${suffix}` : base
}

/**
 * Memastikan data lama (Single-Kost Bu Wati) otomatis terhubung ke entitas Kost Bu Wati
 * sehingga kamar, penghuni, dan pengeluaran yang sudah ada tetap aman dan tampil.
 */
export async function ensureLegacyKostMigrated() {
  try {
    // Bersihkan kost kosong yang tidak sengaja terbuat untuk akun SUPER_ADMIN
    // (misal saat akun login sebagai pengelola sebelum diubah role-nya menjadi SUPER_ADMIN)
    await prisma.kost.deleteMany({
      where: {
        owner: { role: "SUPER_ADMIN" },
        rooms: { none: {} },
      },
    })

    // Pastikan jika masih ada Kost terikat ke SUPER_ADMIN (yang memiliki kamar), nonaktifkan dari iklan publik
    await prisma.kost.updateMany({
      where: {
        owner: { role: "SUPER_ADMIN" },
        isActive: true,
      },
      data: { isActive: false },
    })

    // Cek apakah masih ada kamar atau pengeluaran yang belum memiliki kostId
    const [orphanRoomCount, orphanExpenseCount] = await Promise.all([
      prisma.room.count({ where: { kostId: null } }),
      prisma.expense.count({ where: { kostId: null } }),
    ])

    // Cari akun Bu Wati atau Admin pengelola kost pertama (bukan SUPER_ADMIN)
    let buWatiUser = await prisma.user.findFirst({
      where: {
        role: { not: "SUPER_ADMIN" },
        OR: [
          { email: { equals: "wati@gmail.com", mode: "insensitive" } },
          { role: "ADMIN" },
        ],
      },
      include: { kosts: true },
      orderBy: { createdAt: "asc" },
    })

    if (!buWatiUser) {
      return null
    }

    let buWatiKost = buWatiUser.kosts[0]

    if (!buWatiKost) {
      // Ambil pengaturan lama dari SystemSetting jika ada
      const sysSettings = await prisma.systemSetting.findMany({
        where: {
          key: {
            in: [
              "kost_name",
              "kost_phone",
              "kost_address",
              "kost_rules",
              "bank_name",
              "bank_account_number",
              "bank_account_holder",
            ],
          },
        },
      })
      const map = new Map(sysSettings.map((s) => [s.key, s.value]))

      const kostName = map.get("kost_name") || "Kost Bu Wati"
      const baseSlug = createKostSlug(kostName)
      const existingSlug = await prisma.kost.findUnique({ where: { slug: baseSlug } })
      const finalSlug = existingSlug ? createKostSlug(kostName, buWatiUser.id.slice(0, 4)) : baseSlug

      buWatiKost = await prisma.kost.create({
        data: {
          name: kostName,
          slug: finalSlug,
          type: "PUTRI",
          city: "Palembang",
          address: map.get("kost_address") || "Jl. Margonda Raya No. 100, Depok, Jawa Barat",
          phone: map.get("kost_phone") || "082278557501",
          description:
            "Hunian kost sistem 1 pintu (2 kamar tidur, ruang tengah, dapur dalam & kamar mandi dalam). Bersih, aman, nyaman, dan strategis.",
          rules:
            map.get("kost_rules") ||
            "1. Jam malam maksimal pukul 23:00 WIB\n2. Tamu menginap harus melapor pengelola\n3. Dilarang merokok di dalam kamar\n4. Menjaga kebersihan dan ketenangan lingkungan kost",
          bankName: map.get("bank_name") || "Bank Central Asia (BCA)",
          accountNumber: map.get("bank_account_number") || "8001298453",
          accountHolder: map.get("bank_account_holder") || "KOST BU WATI",
          ownerId: buWatiUser.id,
        },
      })
    }

    // Hubungkan kamar dan pengeluaran yatim (orphan) ke Kost Bu Wati
    if (orphanRoomCount > 0) {
      await prisma.room.updateMany({
        where: { kostId: null },
        data: { kostId: buWatiKost.id },
      })
    }

    if (orphanExpenseCount > 0) {
      await prisma.expense.updateMany({
        where: { kostId: null },
        data: { kostId: buWatiKost.id },
      })
    }

    return buWatiKost
  } catch (err) {
    console.error("[ensureLegacyKostMigrated] Error:", err)
    return null
  }
}

/**
 * Mengambil User yang sedang login beserta entitas Kost miliknya.
 * Jika user sudah login tapi belum memiliki Kost (misal akun lama), otomatis dibuatkan Kost default.
 */
export async function getCurrentUserWithKost() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  // Pastikan migrasi data lama berjalan jika diperlukan
  await ensureLegacyKostMigrated()

  let dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: { kosts: true },
  })

  if (!dbUser) {
    const defaultName =
      user.email === "wati@gmail.com"
        ? "Bu Wati"
        : user.user_metadata?.name || user.email!.split("@")[0]

    dbUser = await prisma.user.create({
      data: {
        id: user.id,
        email: user.email!,
        name: defaultName,
        role: "ADMIN",
      },
      include: { kosts: true },
    })
  }

  if (dbUser.role === "SUPER_ADMIN") {
    redirect("/super-admin")
  }

  // Jika user ini belum punya record Kost, buatkan dari metadata pendaftaran atau default
  const cookieStore = await cookies()
  const activeKostId = cookieStore.get("active_kost_id")?.value
  let activeKost = dbUser.kosts.find((kost) => kost.id === activeKostId) || dbUser.kosts[0]

  if (!activeKost) {
    const meta = user.user_metadata || {}
    const kostName = meta.kost_name || (dbUser.email === "wati@gmail.com" ? "Kost Bu Wati" : `Kost ${dbUser.name}`)
    const kostType = ["PUTRI", "PUTRA", "CAMPUR"].includes(meta.kost_type) ? meta.kost_type : "CAMPUR"
    const kostCity = meta.kost_city || "Palembang"
    const kostAddress = meta.kost_address || "Alamat belum diatur"
    const kostPhone = meta.kost_phone || "081234567890"

    const baseSlug = createKostSlug(kostName)
    const slugTaken = await prisma.kost.findUnique({ where: { slug: baseSlug } })
    const slug = slugTaken
      ? createKostSlug(kostName, Math.random().toString(36).substring(2, 6))
      : baseSlug

    const createdKost = await prisma.kost.create({
      data: {
        name: kostName,
        slug,
        type: kostType,
        city: kostCity,
        address: kostAddress,
        phone: kostPhone,
        description: meta.kost_description || `Hunian kost nyaman dan strategis dikelola oleh ${dbUser.name}.`,
        rules:
          "1. Jam malam maksimal pukul 23:00 WIB\n2. Tamu menginap wajib melapor pengelola\n3. Menjaga kebersihan dan ketertiban lingkungan kost",
        bankName: meta.bank_name || "Bank Central Asia (BCA)",
        accountNumber: meta.bank_account_number || "",
        accountHolder: meta.bank_account_holder || dbUser.name.toUpperCase(),
        ownerId: dbUser.id,
      },
    })

    activeKost = createdKost
  }

  return { ...dbUser, kost: activeKost }
}

export async function getActiveKostId(): Promise<string | null> {
  const userWithKost = await getCurrentUserWithKost()
  return userWithKost?.kost?.id || null
}

export async function getManagedKosts() {
  const userWithKost = await getCurrentUserWithKost()
  return userWithKost?.kosts || []
}
