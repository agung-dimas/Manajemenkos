"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import {
  ensureKostSubscription,
  ensureSubscriptionPlans,
  getKostSubscriptionSummary,
} from "@/src/lib/subscription"
import {
  ALLOWED_FEATURE_KEYS,
  getPlanCyclePricing,
  type PlanMutationInput,
  type SubscriptionBillingCycle,
} from "@/src/lib/subscription-features"
import { getKostWalletSummary } from "@/src/repositories/pencairan.repo"
import { notifyUser } from "@/src/lib/notifications"

function revalidatePlanPaths() {
  revalidatePath("/super-admin")
  revalidatePath("/super-admin/subscriptions")
  revalidatePath("/super-admin/plans")
  revalidatePath("/dashboard", "layout")
  revalidatePath("/dashboard/langganan")
  revalidatePath("/dashboard/laporan")
  revalidatePath("/dashboard/kamar")
  revalidatePath("/dashboard/pengaturan")
  revalidatePath("/")
}

function validateAndNormalizePlan(input: PlanMutationInput) {
  const name = (input.name || "").trim()
  if (name.length < 2 || name.length > 50) {
    return { error: "Nama paket harus antara 2 sampai 50 karakter." as string }
  }

  const description = (input.description || "").trim() || null
  const priceMonthly = Math.round(Number(input.priceMonthly))
  const price3Months = Math.round(Number(input.price3Months || 0))
  const price6Months = Math.round(Number(input.price6Months || 0))
  const priceYearly = Math.round(Number(input.priceYearly))
  const maxLocations = Math.floor(Number(input.maxLocations))
  const maxRooms = Math.floor(Number(input.maxRooms))
  const maxStaff = Math.floor(Number(input.maxStaff))
  const storageLimitMb = Math.floor(Number(input.storageLimitMb))

  if (!Number.isFinite(priceMonthly) || priceMonthly < 0) {
    return { error: "Harga 1 bulan tidak valid (harus >= 0)." as string }
  }
  if (!Number.isFinite(price3Months) || price3Months < 0) {
    return { error: "Harga 3 bulan tidak valid (harus >= 0)." as string }
  }
  if (!Number.isFinite(price6Months) || price6Months < 0) {
    return { error: "Harga 6 bulan tidak valid (harus >= 0)." as string }
  }
  if (!Number.isFinite(priceYearly) || priceYearly < 0) {
    return { error: "Harga 12 bulan (tahunan) tidak valid (harus >= 0)." as string }
  }
  if (!Number.isFinite(maxLocations) || maxLocations < 1) {
    return { error: "Kuota maksimal lokasi kost minimal 1." as string }
  }
  if (!Number.isFinite(maxRooms) || maxRooms < 1) {
    return { error: "Kuota maksimal kamar minimal 1." as string }
  }
  if (!Number.isFinite(maxStaff) || maxStaff < 1) {
    return { error: "Kuota maksimal pengelola/staf minimal 1." as string }
  }
  if (!Number.isFinite(storageLimitMb) || storageLimitMb < 50) {
    return { error: "Batas storage minimal 50 MB." as string }
  }

  const enabledFeatures = Array.from(
    new Set(
      (input.enabledFeatures || []).filter((feat) =>
        ALLOWED_FEATURE_KEYS.includes(feat)
      )
    )
  )

  return {
    data: {
      name,
      description,
      priceMonthly,
      price3Months,
      price6Months,
      priceYearly,
      maxLocations,
      maxRooms,
      maxStaff,
      storageLimitMb,
      enabledFeatures,
      isActive: Boolean(input.isActive),
    },
  }
}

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

export async function updateSubscriptionStatus(
  subscriptionId: string,
  status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED"
) {
  await requireSuperAdmin()
  const now = new Date()
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

  const updated = await prisma.kostSubscription.update({
    where: { id: subscriptionId },
    data: {
      status,
      ...(status === "ACTIVE" ? { currentPeriodEnd: nextMonth, canceledAt: null } : {}),
      ...(status === "TRIAL" ? { trialEndsAt: trialEnd, currentPeriodEnd: trialEnd } : {}),
      ...(status === "CANCELED" ? { canceledAt: now } : {}),
    },
    include: {
      kost: { select: { name: true, ownerId: true } },
      plan: { select: { name: true } },
    },
  })

  await notifyUser({
    userId: updated.kost.ownerId,
    title: "Status Langganan SaaS Diperbarui",
    message: `Status langganan Paket ${updated.plan.name} untuk ${updated.kost.name} diubah menjadi ${status} oleh Super Admin.`,
  })

  revalidatePath("/super-admin")
  revalidatePath("/super-admin/subscriptions")
  revalidatePath("/super-admin/plans")
  revalidatePath("/dashboard", "layout")
  revalidatePath("/")
  return { success: true }
}

export async function changeSubscriptionPlan(
  subscriptionId: string,
  planId: string,
  durationDays = 30
) {
  await requireSuperAdmin()
  const now = new Date()
  const targetPlan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId },
    select: { id: true, name: true, priceMonthly: true },
  })
  if (!targetPlan) {
    return { success: false, error: "Paket langganan tidak ditemukan." }
  }

  const effectiveDays = Math.max(1, Math.floor(durationDays || 30))
  const nextPeriodEnd =
    targetPlan.priceMonthly > 0
      ? new Date(now.getTime() + effectiveDays * 24 * 60 * 60 * 1000)
      : null

  const updated = await prisma.kostSubscription.update({
    where: { id: subscriptionId },
    data: {
      planId,
      status: "ACTIVE",
      startedAt: now,
      currentPeriodEnd: nextPeriodEnd,
      canceledAt: null,
    },
    include: {
      kost: { select: { name: true, ownerId: true } },
    },
  })

  await notifyUser({
    userId: updated.kost.ownerId,
    title: "Paket Langganan Kost Diperbarui",
    message: nextPeriodEnd
      ? `Lokasi kost ${updated.kost.name} kini menggunakan Paket ${targetPlan.name} aktif hingga ${nextPeriodEnd.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })}.`
      : `Lokasi kost ${updated.kost.name} telah dialihkan ke Paket ${targetPlan.name}.`,
  })

  revalidatePath("/super-admin")
  revalidatePath("/super-admin/subscriptions")
  revalidatePath("/super-admin/plans")
  revalidatePath("/dashboard", "layout")
  revalidatePath("/")
  return { success: true }
}

export async function toggleKostActiveBySuperAdmin(
  kostId: string,
  isActive: boolean
) {
  try {
    const admin = await requireSuperAdmin()
    const updatedKost = await prisma.kost.update({
      where: { id: kostId },
      data: { isActive },
      select: { id: true, name: true, ownerId: true },
    })

    await notifyUser({
      userId: updatedKost.ownerId,
      title: isActive
        ? "Visibilitas Kost Diaktifkan Kembali"
        : "Visibilitas Kost Dinonaktifkan Sementara",
      message: isActive
        ? `Lokasi kost "${updatedKost.name}" kini aktif kembali dan iklan kamar kosong dapat tampil di halaman promosi publik.`
        : `Lokasi kost "${updatedKost.name}" dinonaktifkan sementara dari direktori publik oleh Super Admin.`,
    })

    await prisma.activityLog
      .create({
        data: {
          userId: admin.id,
          action: isActive ? "KOST_ACTIVATED" : "KOST_DEACTIVATED",
          description: `${admin.name} mengubah visibilitas kost "${updatedKost.name}" menjadi ${isActive ? "AKTIF" : "NONAKTIF"}.`,
        },
      })
      .catch(() => null)

    revalidatePath("/super-admin")
    revalidatePath("/super-admin/subscriptions")
    revalidatePath("/dashboard", "layout")
    revalidatePath("/")
    revalidatePath("/iklan", "layout")
    revalidatePath("/kost", "layout")

    return {
      success: true,
      message: isActive
        ? `Kost "${updatedKost.name}" berhasil diaktifkan kembali di direktori publik.`
        : `Kost "${updatedKost.name}" berhasil dinonaktifkan sementara dari direktori publik.`,
    }
  } catch (err: any) {
    console.error("[toggleKostActiveBySuperAdmin] Error:", err)
    return {
      success: false,
      error: err?.message || "Gagal memperbarui status aktif lokasi kost.",
    }
  }
}

export async function seedSubscriptionPlans() {
  await requireSuperAdmin()
  await ensureSubscriptionPlans()
  revalidatePath("/super-admin")
  revalidatePath("/super-admin/plans")
  return { success: true }
}

export async function createSubscriptionPlan(input: PlanMutationInput) {
  try {
    await requireSuperAdmin()
    const validated = validateAndNormalizePlan(input)
    if (validated.error || !validated.data) {
      return { success: false, error: validated.error || "Data paket tidak valid." }
    }

    const plan = await prisma.subscriptionPlan.create({
      data: validated.data,
    })

    revalidatePlanPaths()
    return { success: true, plan }
  } catch (err: any) {
    if (err?.code === "P2002") {
      return {
        success: false,
        error: "Nama paket sudah digunakan. Silakan pilih nama paket lain.",
      }
    }
    console.error("[createSubscriptionPlan] Error:", err)
    return {
      success: false,
      error: err?.message || "Gagal membuat paket langganan baru.",
    }
  }
}

export async function updateSubscriptionPlan(planId: string, input: PlanMutationInput) {
  try {
    await requireSuperAdmin()
    const validated = validateAndNormalizePlan(input)
    if (validated.error || !validated.data) {
      return { success: false, error: validated.error || "Data paket tidak valid." }
    }

    const existing = await prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    })
    if (!existing) {
      return { success: false, error: "Paket langganan tidak ditemukan." }
    }

    if (validated.data.isActive === false && existing.isActive) {
      const otherActiveCount = await prisma.subscriptionPlan.count({
        where: { isActive: true, id: { not: planId } },
      })
      if (otherActiveCount === 0) {
        return {
          success: false,
          error: "Minimal harus ada 1 paket SaaS yang berstatus aktif.",
        }
      }
    }

    const plan = await prisma.subscriptionPlan.update({
      where: { id: planId },
      data: validated.data,
    })

    revalidatePlanPaths()
    return { success: true, plan }
  } catch (err: any) {
    if (err?.code === "P2002") {
      return {
        success: false,
        error: "Nama paket sudah digunakan. Silakan pilih nama paket lain.",
      }
    }
    console.error("[updateSubscriptionPlan] Error:", err)
    return {
      success: false,
      error: err?.message || "Gagal menyimpan perubahan paket langganan.",
    }
  }
}

export async function toggleSubscriptionPlanActive(planId: string, isActive: boolean) {
  try {
    await requireSuperAdmin()

    if (!isActive) {
      const otherActiveCount = await prisma.subscriptionPlan.count({
        where: { isActive: true, id: { not: planId } },
      })
      if (otherActiveCount === 0) {
        return {
          success: false,
          error: "Minimal harus ada 1 paket SaaS yang berstatus aktif.",
        }
      }
    }

    await prisma.subscriptionPlan.update({
      where: { id: planId },
      data: { isActive },
    })

    revalidatePlanPaths()
    return { success: true }
  } catch (err: any) {
    console.error("[toggleSubscriptionPlanActive] Error:", err)
    return {
      success: false,
      error: err?.message || "Gagal mengubah status aktif paket.",
    }
  }
}

export async function deleteSubscriptionPlan(planId: string) {
  try {
    await requireSuperAdmin()

    const usedCount = await prisma.kostSubscription.count({
      where: { planId },
    })
    if (usedCount > 0) {
      return {
        success: false,
        error: `Paket ini masih digunakan oleh ${usedCount} lokasi kost. Pindahkan langganan mereka ke paket lain terlebih dahulu atau nonaktifkan paket ini.`,
      }
    }

    const totalPlans = await prisma.subscriptionPlan.count()
    if (totalPlans <= 1) {
      return {
        success: false,
        error: "Minimal harus tersisa 1 paket langganan di sistem.",
      }
    }

    await prisma.subscriptionPlan.delete({
      where: { id: planId },
    })

    revalidatePlanPaths()
    return { success: true }
  } catch (err: any) {
    console.error("[deleteSubscriptionPlan] Error:", err)
    return {
      success: false,
      error: err?.message || "Gagal menghapus paket langganan.",
    }
  }
}

export async function getActivePaidPlansPreviewAction() {
  try {
    await ensureSubscriptionPlans()
    const plans = await prisma.subscriptionPlan.findMany({
      where: {
        isActive: true,
        priceMonthly: { gt: 0 },
      },
      orderBy: [{ priceMonthly: "asc" }, { createdAt: "asc" }],
      take: 2,
      select: {
        id: true,
        name: true,
        priceMonthly: true,
        maxRooms: true,
        maxLocations: true,
        description: true,
      },
    })
    return plans
  } catch (err) {
    console.error("[getActivePaidPlansPreviewAction] Error:", err)
    return []
  }
}

/**
 * Action untuk Pengelola Kost melakukan Upgrade / Perpanjang Paket Langganan SaaS
 * baik menggunakan Saldo Dompet Gateway (Potong Otomatis) maupun Pembayaran Langsung (QRIS/Transfer).
 */
export async function upgradeKostSubscriptionByOwner(
  planId: string,
  billingCycle: SubscriptionBillingCycle,
  paymentMethod: "WALLET" | "TRANSFER"
) {
  try {
    const userWithKost = await getCurrentUserWithKost()
    if (!userWithKost?.kost) {
      return { success: false, error: "Sesi pengelola kost tidak ditemukan." }
    }

    const kost = userWithKost.kost
    const currentSub = await ensureKostSubscription(kost.id)

    const targetPlan = await prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    })

    if (!targetPlan) {
      return { success: false, error: "Paket langganan tidak ditemukan." }
    }

    const pricing = getPlanCyclePricing(targetPlan, billingCycle)
    const price = pricing.price
    const durationDays = pricing.durationDays
    const now = new Date()

    // Jika memperpanjang paket aktif yang belum habis, tambahkan durasi dari tanggal berakhir saat ini
    const baseDate =
      currentSub.status === "ACTIVE" &&
      currentSub.currentPeriodEnd &&
      new Date(currentSub.currentPeriodEnd) > now
        ? new Date(currentSub.currentPeriodEnd)
        : now

    const newPeriodEnd = new Date(
      baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000
    )

    // Jika memilih Paket Gratis (Rp 0)
    if (price <= 0) {
      await prisma.kostSubscription.update({
        where: { id: currentSub.id },
        data: {
          planId: targetPlan.id,
          status: "ACTIVE",
          startedAt: now,
          currentPeriodEnd: null,
        },
      })

      revalidatePath("/dashboard", "layout")
      revalidatePath("/dashboard/langganan")
      revalidatePath("/dashboard/kamar")
      return {
        success: true,
        message: "Paket kost berhasil diubah ke Paket Gratis.",
      }
    }

    // Jika memilih metode Potong Saldo Dompet Gateway
    if (paymentMethod === "WALLET") {
      const wallet = await getKostWalletSummary()
      if (!wallet || wallet.availableBalance < price) {
        return {
          success: false,
          error: `Saldo Dompet Gateway kost Anda tidak mencukupi (Tersedia: Rp ${(
            wallet?.availableBalance || 0
          ).toLocaleString("id-ID")}, Dibutuhkan: Rp ${price.toLocaleString(
            "id-ID"
          )}). Silakan pilih metode Pembayaran Online QRIS / Transfer.`,
        }
      }

      await prisma.$transaction([
        prisma.withdrawal.create({
          data: {
            kostId: kost.id,
            amount: price,
            feePercent: 0,
            feeAmount: 0,
            netAmount: price,
            bankName: "NgekostHub SaaS Billing",
            accountNumber: "AUTO-DEBIT-DOMPET",
            accountHolder: "NGEKOSTHUB PLATFORM",
            status: "SELESAI",
            notes: `Pembayaran Langganan SaaS Paket ${targetPlan.name} (${pricing.periodDesc})`,
            processedAt: now,
          },
        }),
        prisma.kostSubscription.update({
          where: { id: currentSub.id },
          data: {
            planId: targetPlan.id,
            status: "ACTIVE",
            startedAt: now,
            currentPeriodEnd: newPeriodEnd,
          },
        }),
      ])

      revalidatePath("/dashboard", "layout")
      revalidatePath("/dashboard/langganan")
      revalidatePath("/dashboard/pencairan")
      revalidatePath("/dashboard/kamar")
      revalidatePath("/super-admin")
      revalidatePath("/super-admin/pencairan")

      return {
        success: true,
        message: `Selamat! Paket ${targetPlan.name} berhasil diaktifkan menggunakan Saldo Dompet Gateway hingga ${newPeriodEnd.toLocaleDateString(
          "id-ID",
          { day: "2-digit", month: "long", year: "numeric" }
        )}.`,
      }
    }

    // Metode Pembayaran Online / Transfer Langsung
    await prisma.kostSubscription.update({
      where: { id: currentSub.id },
      data: {
        planId: targetPlan.id,
        status: "ACTIVE",
        startedAt: now,
        currentPeriodEnd: newPeriodEnd,
      },
    })

    revalidatePath("/dashboard", "layout")
    revalidatePath("/dashboard/langganan")
    revalidatePath("/dashboard/kamar")
    revalidatePath("/super-admin")

    return {
      success: true,
      message: `Paket ${targetPlan.name} (${pricing.periodDesc}) berhasil diaktifkan hingga ${newPeriodEnd.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })}! Seluruh kuota kamar dan fitur paket kini telah terbuka.`,
    }
  } catch (err: any) {
    console.error("[upgradeKostSubscriptionByOwner] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal memproses langganan paket.",
    }
  }
}

export async function getCurrentKostSubscriptionAction() {
  try {
    const subSummary = await getKostSubscriptionSummary()
    if (!subSummary) return null
    const enabledFeatures = subSummary.subscription.plan.enabledFeatures || []
    const canUseEmailReminder =
      !subSummary.isExpiredOrSuspended &&
      enabledFeatures.includes("email_reminder")

    return {
      planId: subSummary.subscription.plan.id,
      planName: subSummary.subscription.plan.name,
      isExpiredOrSuspended: subSummary.isExpiredOrSuspended,
      hasPublicListingAccess: subSummary.hasPublicListingAccess,
      canUseEmailReminder,
      effectiveMaxRooms: subSummary.effectiveMaxRooms,
      effectiveMaxLocations: subSummary.effectiveMaxLocations,
    }
  } catch (err) {
    console.error("[getCurrentKostSubscriptionAction] Error:", err)
    return null
  }
}
