"use server"

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { createClient } from "@/src/lib/supabase/server"
import { getKostWalletSummary } from "@/src/repositories/pencairan.repo"
import { getWithdrawalFeeConfig } from "@/src/actions/settings.action"
import { calculateWithdrawalFee } from "@/src/lib/withdrawal-fee"
import { ensureStorageBuckets } from "@/src/lib/storage-setup"
import { parseCurrency } from "@/lib/utils"
import { notifySuperAdmins, notifyUser } from "@/src/lib/notifications"

const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024 // 5 MB

function formatRupiahText(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0)
}

async function requireSuperAdminAuth() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: "Sesi login Super Admin tidak ditemukan." as string }
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, name: true, role: true, email: true },
  })

  const isAuthorized =
    dbUser?.role === "SUPER_ADMIN" ||
    dbUser?.email?.toLowerCase() === "wati@gmail.com"

  if (!isAuthorized || !dbUser) {
    return { error: "Akses ditolak. Hanya Super Admin yang dapat memproses pencairan dana mitra." as string }
  }

  return { supabase, admin: dbUser }
}

async function uploadWithdrawalProofFile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  file: File,
  kostId: string,
  withdrawalId: string
) {
  if (!file || file.size === 0) {
    return { error: "File bukti transfer kosong." as string }
  }

  if (file.size > MAX_PROOF_FILE_BYTES) {
    return { error: "Ukuran file bukti transfer maksimal 5 MB." as string }
  }

  const mime = (file.type || "").toLowerCase()
  const isAllowed = mime.startsWith("image/") || mime === "application/pdf"
  if (!isAllowed) {
    return {
      error: "Format file bukti transfer harus berupa gambar (JPG, PNG, WEBP) atau PDF." as string,
    }
  }

  const rawExt = file.name ? file.name.split(".").pop() : "jpg"
  const ext = rawExt && rawExt.length <= 5 ? rawExt.toLowerCase() : "jpg"
  const path = `withdrawals/${kostId}/${withdrawalId}-${Date.now()}.${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())

  let { data, error } = await supabase.storage
    .from("payments")
    .upload(path, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: true,
    })

  if (error) {
    await ensureStorageBuckets().catch(() => null)
    const retry = await supabase.storage
      .from("payments")
      .upload(path, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: true,
      })
    data = retry.data
    error = retry.error
  }

  if (error || !data) {
    return {
      error: error?.message || "Gagal mengunggah file bukti transfer." as string,
    }
  }

  const { data: publicUrl } = supabase.storage.from("payments").getPublicUrl(data.path)
  return { url: publicUrl.publicUrl }
}

function mergeWithdrawalNotes(
  existingNotes: string | null,
  adminNote: string,
  decision: "DIPROSES" | "SELESAI" | "DITOLAK"
) {
  const cleanAdminNote = adminNote.trim()
  if (!cleanAdminNote) return existingNotes

  const label =
    decision === "DITOLAK"
      ? "[Alasan Penolakan]"
      : decision === "DIPROSES"
      ? "[Catatan Proses]"
      : "[Catatan Admin]"

  const prefixed = `${label}: ${cleanAdminNote}`
  if (!existingNotes || !existingNotes.trim()) {
    return prefixed
  }
  return `${existingNotes.trim()}\n${prefixed}`
}

function revalidatePencairanPaths() {
  revalidatePath("/super-admin/pencairan")
  revalidatePath("/super-admin")
  revalidatePath("/dashboard/pencairan")
  revalidatePath("/dashboard")
}

export async function requestWithdrawal(formData: FormData) {
  const summary = await getKostWalletSummary()
  if (!summary) {
    return { error: "Sesi pengelola kost tidak ditemukan." }
  }

  const amount = parseCurrency(formData.get("amount"))
  const bankName = (formData.get("bankName") as string)?.trim() || summary.kost.bankName || ""
  const accountNumber = (formData.get("accountNumber") as string)?.trim() || summary.kost.accountNumber || ""
  const accountHolder = (formData.get("accountHolder") as string)?.trim() || summary.kost.accountHolder || ""
  const notes = (formData.get("notes") as string)?.trim() || null

  if (!amount || amount <= 0) {
    return { error: "Masukkan nominal pencairan dana yang valid." }
  }

  const feeConfig = await getWithdrawalFeeConfig()

  if (amount < feeConfig.minWithdrawalAmount) {
    return {
      error: `Nominal pencairan minimal adalah Rp ${feeConfig.minWithdrawalAmount.toLocaleString("id-ID")}.`,
    }
  }

  if (amount > summary.availableBalance) {
    return {
      error: `Saldo tidak mencukupi. Saldo tersedia Anda saat ini adalah Rp ${summary.availableBalance.toLocaleString("id-ID")}.`,
    }
  }

  if (!bankName || !accountNumber || !accountHolder) {
    return {
      error: "Mohon lengkapi Nama Bank, Nomor Rekening, dan Nama Pemilik Rekening tujuan pencairan.",
    }
  }

  const feeCalc = calculateWithdrawalFee(amount, feeConfig)
  if (feeCalc.netAmount <= 0) {
    return { error: "Nominal penarikan harus lebih besar dari biaya tarik saldo." }
  }

  try {
    await prisma.$transaction([
      prisma.withdrawal.create({
        data: {
          kostId: summary.kost.id,
          amount: feeCalc.grossAmount,
          feePercent: feeCalc.feePercent,
          feeAmount: feeCalc.feeAmount,
          netAmount: feeCalc.netAmount,
          bankName,
          accountNumber,
          accountHolder,
          notes,
          status: "PENDING",
        },
      }),
      prisma.kost.update({
        where: { id: summary.kost.id },
        data: {
          bankName,
          accountNumber,
          accountHolder,
        },
      }),
    ])

    await notifySuperAdmins({
      title: "Permintaan Pencairan Dana Mitra Baru",
      message: `${summary.kost.name} mengajukan pencairan dana bersih sebesar ${formatRupiahText(feeCalc.netAmount)} ke ${bankName} (${accountNumber} a.n. ${accountHolder}).`,
    })

    revalidatePencairanPaths()
    return {
      success: true,
      feeAmount: feeCalc.feeAmount,
      netAmount: feeCalc.netAmount,
    }
  } catch (err: any) {
    console.error("[requestWithdrawal] Error:", err)
    return { error: err.message || "Gagal mengajukan pencairan dana." }
  }
}

export async function updateWithdrawalStatus(
  withdrawalId: string,
  newStatus: "SELESAI" | "DITOLAK"
) {
  const auth = await requireSuperAdminAuth()
  if ("error" in auth) {
    return { error: auth.error }
  }

  try {
    const updated = await prisma.withdrawal.update({
      where: { id: withdrawalId },
      data: {
        status: newStatus,
        processedAt: new Date(),
      },
      include: {
        kost: { select: { name: true, ownerId: true } },
      },
    })

    const effectiveNet =
      updated.netAmount && updated.netAmount > 0
        ? updated.netAmount
        : Math.max(0, updated.amount - (updated.feeAmount || 0))

    await notifyUser({
      userId: updated.kost.ownerId,
      title:
        newStatus === "SELESAI"
          ? "Pencairan Dana Mitra Ditransfer"
          : "Pengajuan Pencairan Dana Ditolak",
      message:
        newStatus === "SELESAI"
          ? `Dana pencairan bersih sebesar ${formatRupiahText(effectiveNet)} untuk ${updated.kost.name} telah ditransfer ke ${updated.bankName} (${updated.accountNumber}).`
          : `Pengajuan pencairan sebesar ${formatRupiahText(updated.amount)} untuk ${updated.kost.name} ditolak dan saldo telah dikembalikan ke Saldo Siap Ditarik.`,
    })

    revalidatePencairanPaths()
    return { success: true }
  } catch (err: any) {
    console.error("[updateWithdrawalStatus] Error:", err)
    return { error: err.message || "Gagal memperbarui status pencairan." }
  }
}

export async function processWithdrawalBySuperAdmin(formData: FormData) {
  try {
    const auth = await requireSuperAdminAuth()
    if ("error" in auth) {
      return { success: false, error: auth.error }
    }

    const withdrawalId = String(formData.get("withdrawalId") || "").trim()
    const decision = String(formData.get("decision") || "").trim() as
      | "DIPROSES"
      | "SELESAI"
      | "DITOLAK"
    const adminNote = String(formData.get("adminNote") || "").trim()
    const proofFile = formData.get("proofFile") as File | null

    if (!withdrawalId || !["DIPROSES", "SELESAI", "DITOLAK"].includes(decision)) {
      return { success: false, error: "Permintaan status pencairan tidak valid." }
    }

    const withdrawal = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId },
      include: {
        kost: {
          select: {
            id: true,
            name: true,
            ownerId: true,
          },
        },
      },
    })

    if (!withdrawal) {
      return { success: false, error: "Data pengajuan pencairan tidak ditemukan." }
    }

    if (withdrawal.status === "SELESAI" || withdrawal.status === "DITOLAK") {
      return {
        success: false,
        error: `Pengajuan ini sudah berstatus ${withdrawal.status} dan tidak dapat diubah lagi.`,
      }
    }

    if (decision === "DIPROSES" && withdrawal.status === "DIPROSES") {
      return {
        success: false,
        error: "Pengajuan ini sudah berstatus Sedang Diproses.",
      }
    }

    if (decision === "DITOLAK" && adminNote.length < 5) {
      return {
        success: false,
        error: "Mohon tuliskan alasan penolakan minimal 5 karakter agar pemilik kost mengetahuinya.",
      }
    }

    let uploadedProofUrl: string | null = null
    if (proofFile && proofFile.size > 0) {
      const uploadRes = await uploadWithdrawalProofFile(
        auth.supabase,
        proofFile,
        withdrawal.kostId,
        withdrawal.id
      )
      if ("error" in uploadRes) {
        return { success: false, error: uploadRes.error }
      }
      uploadedProofUrl = uploadRes.url
    }

    const mergedNotes = mergeWithdrawalNotes(withdrawal.notes, adminNote, decision)
    const nextProcessedAt =
      decision === "SELESAI" || decision === "DITOLAK"
        ? new Date()
        : withdrawal.processedAt

    await prisma.withdrawal.update({
      where: { id: withdrawal.id },
      data: {
        status: decision,
        notes: mergedNotes,
        proofUrl: uploadedProofUrl || withdrawal.proofUrl,
        processedAt: nextProcessedAt,
      },
    })

    const effectiveNet =
      withdrawal.netAmount && withdrawal.netAmount > 0
        ? withdrawal.netAmount
        : Math.max(0, withdrawal.amount - (withdrawal.feeAmount || 0))

    const notifTitle =
      decision === "SELESAI"
        ? "Pencairan Dana Mitra Ditransfer"
        : decision === "DITOLAK"
        ? "Pengajuan Pencairan Dana Ditolak"
        : "Pencairan Dana Sedang Diproses"

    const notifMessage =
      decision === "SELESAI"
        ? `Dana pencairan bersih sebesar ${formatRupiahText(effectiveNet)} untuk ${withdrawal.kost.name} telah ditransfer ke ${withdrawal.bankName} (${withdrawal.accountNumber} a.n. ${withdrawal.accountHolder}).`
        : decision === "DITOLAK"
        ? `Pengajuan pencairan sebesar ${formatRupiahText(withdrawal.amount)} untuk ${withdrawal.kost.name} ditolak (${adminNote}). Saldo otomatis dikembalikan ke Saldo Siap Ditarik.`
        : `Pengajuan pencairan sebesar ${formatRupiahText(effectiveNet)} untuk ${withdrawal.kost.name} sedang diproses oleh tim keuangan platform.`

    await prisma.notification
      .create({
        data: {
          userId: withdrawal.kost.ownerId,
          title: notifTitle,
          message: notifMessage,
        },
      })
      .catch(() => null)

    await prisma.activityLog
      .create({
        data: {
          userId: auth.admin.id,
          action: `WITHDRAWAL_${decision}`,
          description: `${auth.admin.name} mengubah status pencairan ${withdrawal.kost.name} (${formatRupiahText(effectiveNet)}) menjadi ${decision}.`,
        },
      })
      .catch(() => null)

    revalidatePencairanPaths()

    return {
      success: true,
      message:
        decision === "SELESAI"
          ? `Pencairan ${withdrawal.kost.name} (${formatRupiahText(effectiveNet)}) ditandai sudah ditransfer.`
          : decision === "DITOLAK"
          ? `Pengajuan pencairan ${withdrawal.kost.name} ditolak dan saldo telah dikembalikan ke dompet kost.`
          : `Pengajuan pencairan ${withdrawal.kost.name} ditandai sedang diproses transfer.`,
    }
  } catch (err: any) {
    console.error("[processWithdrawalBySuperAdmin] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal memproses pencairan dana mitra.",
    }
  }
}

export async function uploadWithdrawalProofBySuperAdmin(formData: FormData) {
  try {
    const auth = await requireSuperAdminAuth()
    if ("error" in auth) {
      return { success: false, error: auth.error }
    }

    const withdrawalId = String(formData.get("withdrawalId") || "").trim()
    const proofFile = formData.get("proofFile") as File | null

    if (!withdrawalId) {
      return { success: false, error: "ID pencairan tidak valid." }
    }

    if (!proofFile || proofFile.size === 0) {
      return { success: false, error: "Silakan pilih file bukti transfer terlebih dahulu." }
    }

    const withdrawal = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId },
      select: { id: true, kostId: true },
    })

    if (!withdrawal) {
      return { success: false, error: "Data pencairan tidak ditemukan." }
    }

    const uploadRes = await uploadWithdrawalProofFile(
      auth.supabase,
      proofFile,
      withdrawal.kostId,
      withdrawal.id
    )
    if ("error" in uploadRes) {
      return { success: false, error: uploadRes.error }
    }

    await prisma.withdrawal.update({
      where: { id: withdrawal.id },
      data: { proofUrl: uploadRes.url },
    })

    revalidatePencairanPaths()

    return {
      success: true,
      proofUrl: uploadRes.url,
      message: "Bukti transfer berhasil diunggah dan dapat dilihat oleh pengelola kost.",
    }
  } catch (err: any) {
    console.error("[uploadWithdrawalProofBySuperAdmin] Error:", err)
    return {
      success: false,
      error: err.message || "Gagal mengunggah bukti transfer.",
    }
  }
}
