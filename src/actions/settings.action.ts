"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { createClient } from "@/src/lib/supabase/server"
import { getCurrentUserWithKost, ensureLegacyKostMigrated } from "@/src/lib/kost-context"
import {
  DEFAULT_WITHDRAWAL_FEE_CONFIG,
  type WithdrawalFeeConfig,
} from "@/src/lib/withdrawal-fee"

export interface ReminderSettings {
  reminderDaysBefore: number
  autoDailyReminder: boolean
  emailReminderActive: boolean
}

const DEFAULT_SETTINGS: ReminderSettings = {
  reminderDaysBefore: 3,
  autoDailyReminder: true,
  emailReminderActive: true,
}

async function requireSuperAdmin(): Promise<boolean> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return false

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  })

  return dbUser?.role === "SUPER_ADMIN"
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  try {
    const settings = await prisma.systemSetting.findMany({
      where: {
        key: {
          in: [
            "reminder_days_before",
            "auto_daily_reminder",
            "email_reminder_active",
          ],
        },
      },
    })

    const map = new Map(settings.map((s) => [s.key, s.value]))

    const parsedDays = map.has("reminder_days_before")
      ? parseInt(map.get("reminder_days_before")!, 10)
      : NaN
    const reminderDaysBefore =
      !Number.isNaN(parsedDays) && parsedDays > 0
        ? Math.min(30, Math.max(1, parsedDays))
        : DEFAULT_SETTINGS.reminderDaysBefore

    return {
      reminderDaysBefore,
      autoDailyReminder: map.has("auto_daily_reminder")
        ? map.get("auto_daily_reminder") === "true"
        : DEFAULT_SETTINGS.autoDailyReminder,
      emailReminderActive: map.has("email_reminder_active")
        ? map.get("email_reminder_active") === "true"
        : DEFAULT_SETTINGS.emailReminderActive,
    }
  } catch (err) {
    console.error("Gagal membaca pengaturan waktu tagihan:", err)
    return DEFAULT_SETTINGS
  }
}

export async function saveReminderSettings(data: Partial<ReminderSettings>) {
  try {
    const isSuperAdmin = await requireSuperAdmin()
    if (!isSuperAdmin) {
      return {
        success: false,
        error: "Akses ditolak. Pengaturan waktu tagihan hanya dapat diubah oleh Super Admin.",
      }
    }

    const operations = []

    if (data.reminderDaysBefore !== undefined) {
      if (
        !Number.isInteger(data.reminderDaysBefore) ||
        data.reminderDaysBefore < 1 ||
        data.reminderDaysBefore > 30
      ) {
        return {
          success: false,
          error: "Batas hari penerbitan tagihan harus berupa bilangan bulat antara 1 sampai 30 hari.",
        }
      }

      operations.push(
        prisma.systemSetting.upsert({
          where: { key: "reminder_days_before" },
          update: { value: data.reminderDaysBefore.toString() },
          create: { key: "reminder_days_before", value: data.reminderDaysBefore.toString() },
        })
      )
    }

    if (data.autoDailyReminder !== undefined) {
      operations.push(
        prisma.systemSetting.upsert({
          where: { key: "auto_daily_reminder" },
          update: { value: data.autoDailyReminder ? "true" : "false" },
          create: { key: "auto_daily_reminder", value: data.autoDailyReminder ? "true" : "false" },
        })
      )
    }

    if (data.emailReminderActive !== undefined) {
      operations.push(
        prisma.systemSetting.upsert({
          where: { key: "email_reminder_active" },
          update: { value: data.emailReminderActive ? "true" : "false" },
          create: { key: "email_reminder_active", value: data.emailReminderActive ? "true" : "false" },
        })
      )
    }

    operations.push(
      prisma.systemSetting.deleteMany({
        where: { key: { in: ["reminder_hour", "reminder_minute"] } },
      })
    )

    await prisma.$transaction(operations)
    revalidatePath("/super-admin/settings")
    revalidatePath("/super-admin")
    revalidatePath("/dashboard/pengaturan")
    return { success: true }
  } catch (err: any) {
    console.error("Gagal menyimpan pengaturan waktu tagihan:", err)
    return { success: false, error: err.message || "Gagal menyimpan pengaturan." }
  }
}

export async function triggerReminderTest(force: boolean = true) {
  try {
    const isSuperAdmin = await requireSuperAdmin()
    if (!isSuperAdmin) {
      return {
        success: false,
        error: "Akses ditolak. Uji coba pemindaian tagihan hanya dapat dijalankan oleh Super Admin.",
        processedCount: 0,
        results: [],
      }
    }

    const { processPaymentReminders } = await import("@/src/lib/reminder-service")
    const res = await processPaymentReminders({ force })
    revalidatePath("/super-admin/settings")
    revalidatePath("/dashboard/pembayaran")
    revalidatePath("/dashboard/pengaturan")
    return res
  } catch (err: any) {
    console.error("Gagal menjalankan uji coba tagihan:", err)
    return {
      success: false,
      error: err.message || "Terjadi kesalahan saat memproses tagihan.",
      processedCount: 0,
      results: []
    }
  }
}

export interface KostSettings {
  id?: string
  slug?: string
  name: string
  type: "PUTRI" | "PUTRA" | "CAMPUR"
  city: string
  phone: string
  address: string
  description: string
  rules: string
  surveyHours: string
  nearbyAccess: string
}

export interface BankSettings {
  bankName: string
  accountNumber: string
  accountHolder: string
}

const DEFAULT_NEARBY_ACCESS = [
  "3 Menit ke Minimarket (Indomaret & Alfamart)",
  "5 Menit ke Halte Transportasi Umum & Angkutan",
  "7 Menit ke Kampus & Pusat Pendidikan",
  "10 Menit ke Rumah Sakit & Fasilitas Kesehatan",
  "Banyak Pilihan Tempat Makan & Laundry Kiloan",
  "Jalan Masuk Lebar & Lingkungan Bebas Banjir",
].join("\n")

const DEFAULT_KOST_SETTINGS: KostSettings = {
  name: "KOST BU WATI",
  type: "PUTRI",
  city: "Palembang",
  phone: "082278557501",
  address: "Jl. Margonda Raya No. 100, Depok, Jawa Barat",
  description: "Hunian kost bersih, aman, nyaman, dan strategis.",
  rules: "1. Jam malam maksimal pukul 23:00 WIB\n2. Tamu menginap harus melapor petugas\n3. Dilarang merokok di area lorong kamar",
  surveyHours: "Senin – Minggu: 08:00 – 20:00 WIB (Mohon konfirmasi sebelum datang)",
  nearbyAccess: DEFAULT_NEARBY_ACCESS,
}

const DEFAULT_BANK_SETTINGS: BankSettings = {
  bankName: "Bank Central Asia (BCA)",
  accountNumber: "8001298453",
  accountHolder: "KOST BU WATI",
}

export async function getKostSettings(): Promise<KostSettings> {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (userWithKost?.kost) {
      const k = userWithKost.kost
      return {
        id: k.id,
        slug: k.slug,
        name: k.name,
        type: k.type,
        city: k.city,
        phone: k.phone,
        address: k.address,
        description: k.description || DEFAULT_KOST_SETTINGS.description,
        rules: k.rules || DEFAULT_KOST_SETTINGS.rules,
        surveyHours: k.surveyHours || DEFAULT_KOST_SETTINGS.surveyHours,
        nearbyAccess: k.nearbyAccess || DEFAULT_KOST_SETTINGS.nearbyAccess,
      }
    }

    // Fallback jika dipanggil dari halaman publik tanpa login
    const defaultKost = await ensureLegacyKostMigrated()
    if (defaultKost) {
      return {
        id: defaultKost.id,
        slug: defaultKost.slug,
        name: defaultKost.name,
        type: defaultKost.type,
        city: defaultKost.city,
        phone: defaultKost.phone,
        address: defaultKost.address,
        description: defaultKost.description || DEFAULT_KOST_SETTINGS.description,
        rules: defaultKost.rules || DEFAULT_KOST_SETTINGS.rules,
        surveyHours: defaultKost.surveyHours || DEFAULT_KOST_SETTINGS.surveyHours,
        nearbyAccess: defaultKost.nearbyAccess || DEFAULT_KOST_SETTINGS.nearbyAccess,
      }
    }

    return DEFAULT_KOST_SETTINGS
  } catch (err) {
    console.error("Gagal membaca pengaturan info kost:", err)
    return DEFAULT_KOST_SETTINGS
  }
}

export async function saveKostSettings(data: Partial<KostSettings>) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) {
      return { success: false, error: "Akun pengelola tidak ditemukan." }
    }

    await prisma.kost.update({
      where: { id: userWithKost.kost.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.rules !== undefined ? { rules: data.rules } : {}),
        ...(data.surveyHours !== undefined ? { surveyHours: data.surveyHours } : {}),
        ...(data.nearbyAccess !== undefined ? { nearbyAccess: data.nearbyAccess } : {}),
      },
    })

    revalidatePath("/")
    revalidatePath(`/kost/${userWithKost.kost.slug}`)
    revalidatePath("/dashboard")
    revalidatePath("/dashboard/pengaturan")
    return { success: true }
  } catch (err: any) {
    console.error("Gagal menyimpan pengaturan info kost:", err)
    return { success: false, error: err.message || "Gagal menyimpan info kost." }
  }
}

export async function getBankSettings(): Promise<BankSettings> {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (userWithKost?.kost) {
      return {
        bankName: userWithKost.kost.bankName || DEFAULT_BANK_SETTINGS.bankName,
        accountNumber: userWithKost.kost.accountNumber || "",
        accountHolder: userWithKost.kost.accountHolder || userWithKost.name.toUpperCase(),
      }
    }

    return DEFAULT_BANK_SETTINGS
  } catch (err) {
    console.error("Gagal membaca pengaturan rekening bank:", err)
    return DEFAULT_BANK_SETTINGS
  }
}

export async function saveBankSettings(data: Partial<BankSettings>) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) {
      return { success: false, error: "Akun pengelola tidak ditemukan." }
    }

    await prisma.kost.update({
      where: { id: userWithKost.kost.id },
      data: {
        ...(data.bankName !== undefined ? { bankName: data.bankName } : {}),
        ...(data.accountNumber !== undefined ? { accountNumber: data.accountNumber } : {}),
        ...(data.accountHolder !== undefined ? { accountHolder: data.accountHolder } : {}),
      },
    })

    revalidatePath("/dashboard/pengaturan")
    return { success: true }
  } catch (err: any) {
    console.error("Gagal menyimpan pengaturan bank:", err)
    return { success: false, error: err.message || "Gagal menyimpan pengaturan bank." }
  }
}

export async function getWithdrawalFeeConfig(): Promise<WithdrawalFeeConfig> {
  try {
    const settings = await prisma.systemSetting.findMany({
      where: {
        key: {
          in: ["withdrawal_fee_percent", "withdrawal_fee_max_cap"],
        },
      },
    })

    const map = new Map(settings.map((s) => [s.key, s.value]))

    const rawPercent = map.has("withdrawal_fee_percent")
      ? parseFloat(map.get("withdrawal_fee_percent")!)
      : NaN
    const feePercent =
      Number.isFinite(rawPercent) && rawPercent >= 0 && rawPercent <= 10
        ? Math.round(rawPercent * 100) / 100
        : DEFAULT_WITHDRAWAL_FEE_CONFIG.feePercent

    const rawCap = map.has("withdrawal_fee_max_cap")
      ? parseInt(map.get("withdrawal_fee_max_cap")!, 10)
      : NaN
    const maxFeeCap =
      Number.isFinite(rawCap) && rawCap >= 0
        ? rawCap
        : DEFAULT_WITHDRAWAL_FEE_CONFIG.maxFeeCap

    return {
      feePercent,
      maxFeeCap,
      minWithdrawalAmount: DEFAULT_WITHDRAWAL_FEE_CONFIG.minWithdrawalAmount,
    }
  } catch (err) {
    console.error("Gagal membaca konfigurasi fee tarik saldo:", err)
    return DEFAULT_WITHDRAWAL_FEE_CONFIG
  }
}

export async function saveWithdrawalFeeConfig(data: {
  feePercent: number
  maxFeeCap: number
}) {
  try {
    const isSuperAdmin = await requireSuperAdmin()
    if (!isSuperAdmin) {
      return {
        success: false,
        error: "Akses ditolak. Pengaturan fee tarik saldo hanya dapat diubah oleh Super Admin.",
      }
    }

    const feePercent = Number(data.feePercent)
    const maxFeeCap = Math.round(Number(data.maxFeeCap))

    if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent > 10) {
      return {
        success: false,
        error: "Persentase fee tarik saldo harus antara 0% sampai 10%.",
      }
    }

    if (!Number.isFinite(maxFeeCap) || !Number.isInteger(maxFeeCap) || maxFeeCap < 0) {
      return {
        success: false,
        error: "Batas maksimal fee (cap) harus berupa angka bulat minimal 0.",
      }
    }

    const normalizedPercent = Math.round(feePercent * 100) / 100

    await prisma.$transaction([
      prisma.systemSetting.upsert({
        where: { key: "withdrawal_fee_percent" },
        update: { value: normalizedPercent.toString() },
        create: {
          key: "withdrawal_fee_percent",
          value: normalizedPercent.toString(),
        },
      }),
      prisma.systemSetting.upsert({
        where: { key: "withdrawal_fee_max_cap" },
        update: { value: maxFeeCap.toString() },
        create: {
          key: "withdrawal_fee_max_cap",
          value: maxFeeCap.toString(),
        },
      }),
    ])

    revalidatePath("/super-admin/settings")
    revalidatePath("/super-admin")
    revalidatePath("/dashboard/pencairan")
    return { success: true }
  } catch (err: any) {
    console.error("Gagal menyimpan konfigurasi fee tarik saldo:", err)
    return {
      success: false,
      error: err.message || "Gagal menyimpan pengaturan fee tarik saldo.",
    }
  }
}
