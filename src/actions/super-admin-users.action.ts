"use server"

import { revalidatePath } from "next/cache"
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import { hashPassword } from "@/src/lib/tenant-auth"
import { createKostSlug } from "@/src/lib/kost-context"
import { ensureKostSubscription } from "@/src/lib/subscription"
import { createConfirmedSupabaseUser } from "@/src/lib/supabase-admin-auth"
import type {
  CreatePlatformUserInput,
  UpdatePlatformUserInput,
  TenantAdminMutationInput,
  PlatformUserRole,
  TenantStatusType,
} from "@/src/lib/user-management"

const VALID_ROLES: PlatformUserRole[] = ["ADMIN", "PETUGAS", "SUPER_ADMIN"]
const VALID_TENANT_STATUS: TenantStatusType[] = ["AKTIF", "TIDAK_AKTIF"]
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function requireSuperAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error("Sesi login tidak ditemukan. Silakan login kembali.")
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
  })

  if (!dbUser || dbUser.role !== "SUPER_ADMIN") {
    throw new Error("Akses ditolak. Hanya Super Admin yang diizinkan.")
  }

  return dbUser
}

function createServiceRoleClientIfAvailable() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) return null

  return createSupabaseJsClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

function revalidateUserManagementPaths() {
  revalidatePath("/super-admin")
  revalidatePath("/super-admin/users")
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/penghuni")
  revalidatePath("/dashboard/kamar")
  revalidatePath("/")
}

export async function createPlatformUserAction(input: CreatePlatformUserInput) {
  try {
    await requireSuperAdmin()

    const name = input.name?.trim() || ""
    const email = input.email?.trim().toLowerCase() || ""
    const password = input.password?.trim() || ""
    const role = input.role

    if (!name || !email || !password) {
      return { error: "Nama lengkap, email, dan password wajib diisi." }
    }

    if (!EMAIL_REGEX.test(email)) {
      return { error: "Format email tidak valid." }
    }

    if (password.length < 6) {
      return { error: "Password minimal harus terdiri dari 6 karakter." }
    }

    if (!VALID_ROLES.includes(role)) {
      return { error: "Peran pengguna tidak valid." }
    }

    const createInitialKost = role === "ADMIN" && Boolean(input.createInitialKost)
    const kostName = input.kostName?.trim() || ""
    const kostCity = "Palembang"
    const kostPhone = input.kostPhone?.trim() || ""
    const kostAddress = input.kostAddress?.trim() || ""
    const kostTypeRaw = (input.kostType || "CAMPUR").toUpperCase()
    const kostType = (["PUTRI", "PUTRA", "CAMPUR"].includes(kostTypeRaw)
      ? kostTypeRaw
      : "CAMPUR") as "PUTRI" | "PUTRA" | "CAMPUR"

    if (createInitialKost && (!kostName || !kostPhone || !kostAddress)) {
      return {
        error:
          "Nama kost, nomor WhatsApp kost, dan alamat kost wajib diisi jika membuat lokasi kost awal.",
      }
    }

    const [existingPlatformUser, existingActiveTenant] = await Promise.all([
      prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      }),
      prisma.tenant.findFirst({
        where: {
          email: { equals: email, mode: "insensitive" },
          status: "AKTIF",
        },
        select: { id: true },
      }),
    ])

    if (existingPlatformUser) {
      return { error: "Email ini sudah terdaftar sebagai pengguna kost di platform." }
    }

    if (existingActiveTenant) {
      return {
        error:
          "Email ini sedang dipakai akun penyewa aktif. Gunakan email lain agar proses login tidak bentrok.",
      }
    }

    const authCreated = await createConfirmedSupabaseUser({
      email,
      password,
      name,
    })

    if (authCreated.error || !authCreated.userId) {
      return {
        error:
          authCreated.error || "Gagal membuat akun pengguna di Supabase Auth.",
      }
    }

    const newUserId = authCreated.userId

    let createdKostId = ""

    await prisma.$transaction(async (tx) => {
      await tx.user.upsert({
        where: { id: newUserId },
        update: { name, email, role },
        create: {
          id: newUserId,
          email,
          name,
          role,
        },
      })

      if (createInitialKost && kostName) {
        const baseSlug = createKostSlug(kostName)
        const existingSlug = await tx.kost.findUnique({
          where: { slug: baseSlug },
          select: { id: true },
        })
        const slug = existingSlug
          ? createKostSlug(kostName, Math.random().toString(36).substring(2, 6))
          : baseSlug

        const kostRecord = await tx.kost.create({
          data: {
            ownerId: newUserId,
            name: kostName,
            slug,
            type: kostType,
            city: kostCity,
            phone: kostPhone,
            address: kostAddress,
            description: `Hunian kost nyaman di ${kostCity}, dikelola oleh ${name}.`,
            rules:
              "1. Jam malam maksimal pukul 23:00 WIB\n2. Tamu menginap wajib melapor pengelola\n3. Menjaga kebersihan dan ketertiban lingkungan kost",
          },
        })
        createdKostId = kostRecord.id
      }
    })

    if (createdKostId) {
      await ensureKostSubscription(createdKostId)
    }

    revalidateUserManagementPaths()
    return {
      success: true,
      message: createdKostId
        ? `Akun ${name} beserta lokasi kost "${kostName}" berhasil dibuat.`
        : `Akun pengguna kost "${name}" berhasil dibuat.`,
    }
  } catch (err: any) {
    console.error("[createPlatformUserAction]", err)
    return { error: err?.message || "Gagal membuat pengguna kost baru." }
  }
}

export async function updatePlatformUserAction(
  userId: string,
  input: UpdatePlatformUserInput
) {
  try {
    const currentAdmin = await requireSuperAdmin()

    const name = input.name?.trim() || ""
    const email = input.email?.trim().toLowerCase() || ""
    const role = input.role
    const newPassword = input.newPassword?.trim() || ""

    if (!name || !email) {
      return { error: "Nama lengkap dan email wajib diisi." }
    }

    if (!EMAIL_REGEX.test(email)) {
      return { error: "Format email tidak valid." }
    }

    if (!VALID_ROLES.includes(role)) {
      return { error: "Peran pengguna tidak valid." }
    }

    if (newPassword && newPassword.length < 6) {
      return { error: "Password baru minimal harus terdiri dari 6 karakter." }
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, email: true },
    })

    if (!target) {
      return { error: "Data pengguna kost tidak ditemukan." }
    }

    if (userId === currentAdmin.id && role !== "SUPER_ADMIN") {
      return {
        error: "Anda tidak dapat menurunkan peran akun Super Admin Anda sendiri.",
      }
    }

    if (target.role === "SUPER_ADMIN" && role !== "SUPER_ADMIN") {
      const superAdminCount = await prisma.user.count({
        where: { role: "SUPER_ADMIN" },
      })
      if (superAdminCount <= 1) {
        return {
          error: "Minimal harus ada 1 akun Super Admin aktif di platform.",
        }
      }
    }

    const [duplicateUser, conflictingTenant] = await Promise.all([
      prisma.user.findFirst({
        where: {
          id: { not: userId },
          email: { equals: email, mode: "insensitive" },
        },
        select: { id: true },
      }),
      prisma.tenant.findFirst({
        where: {
          email: { equals: email, mode: "insensitive" },
          status: "AKTIF",
        },
        select: { id: true },
      }),
    ])

    if (duplicateUser) {
      return { error: "Email ini sudah dipakai oleh pengguna kost lain." }
    }

    if (conflictingTenant) {
      return {
        error:
          "Email ini sedang dipakai akun penyewa aktif. Gunakan email lain agar proses login tidak bentrok.",
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: { name, email, role },
    })

    const serviceClient = createServiceRoleClientIfAvailable()
    if (serviceClient) {
      const { error: authErr } = await serviceClient.auth.admin.updateUserById(
        userId,
        {
          email,
          ...(newPassword ? { password: newPassword } : {}),
          user_metadata: { name },
        }
      )

      if (authErr) {
        revalidateUserManagementPaths()
        return {
          error:
            "Profil pengguna diperbarui, namun sinkronisasi Supabase Auth gagal: " +
            authErr.message,
        }
      }
    } else {
      try {
        await prisma.$executeRawUnsafe(
          `UPDATE auth.users SET email = $1, raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('name', $2::text), updated_at = NOW() WHERE id = $3::uuid`,
          email,
          name,
          userId
        )
      } catch (syncErr) {
        console.warn("[updatePlatformUserAction] auth.users email sync warning:", syncErr)
      }

      if (newPassword) {
        try {
          await prisma.$executeRawUnsafe(
            `UPDATE auth.users SET encrypted_password = extensions.crypt($1, extensions.gen_salt('bf')), updated_at = NOW() WHERE id = $2::uuid`,
            newPassword,
            userId
          )
        } catch {
          revalidateUserManagementPaths()
          return {
            error:
              "Profil diperbarui, namun reset password memerlukan SUPABASE_SERVICE_ROLE_KEY atau ekstensi pgcrypto di database.",
          }
        }
      }
    }

    revalidateUserManagementPaths()
    return {
      success: true,
      message: `Data pengguna "${name}" berhasil diperbarui.`,
    }
  } catch (err: any) {
    console.error("[updatePlatformUserAction]", err)
    return { error: err?.message || "Gagal memperbarui data pengguna kost." }
  }
}

export async function deletePlatformUserAction(userId: string) {
  try {
    const currentAdmin = await requireSuperAdmin()

    if (userId === currentAdmin.id) {
      return {
        error: "Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.",
      }
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true },
    })

    if (!target) {
      return { error: "Akun pengguna kost tidak ditemukan." }
    }

    if (target.role === "SUPER_ADMIN") {
      const superAdminCount = await prisma.user.count({
        where: { role: "SUPER_ADMIN" },
      })
      if (superAdminCount <= 1) {
        return {
          error: "Tidak dapat menghapus Super Admin terakhir di platform.",
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      const userKosts = await tx.kost.findMany({
        where: { ownerId: userId },
        select: {
          id: true,
          rooms: { select: { id: true } },
        },
      })

      const roomIds = userKosts.flatMap((k) => k.rooms.map((r) => r.id))
      if (roomIds.length > 0) {
        await tx.tenant.updateMany({
          where: { roomId: { in: roomIds } },
          data: { roomId: null },
        })
      }

      await tx.activityLog.deleteMany({ where: { userId } })
      await tx.notification.deleteMany({ where: { userId } })
      await tx.user.delete({ where: { id: userId } })
    })

    const serviceClient = createServiceRoleClientIfAvailable()
    if (serviceClient) {
      try {
        await serviceClient.auth.admin.deleteUser(userId)
      } catch (delErr) {
        console.warn("[deletePlatformUserAction] admin.deleteUser warning:", delErr)
      }
    } else {
      try {
        await prisma.$executeRawUnsafe(
          `DELETE FROM auth.users WHERE id = $1::uuid`,
          userId
        )
      } catch (delErr) {
        console.warn("[deletePlatformUserAction] auth.users delete warning:", delErr)
      }
    }

    revalidateUserManagementPaths()
    return {
      success: true,
      message: `Akun pengguna "${target.name}" berhasil dihapus.`,
    }
  } catch (err: any) {
    console.error("[deletePlatformUserAction]", err)
    return { error: err?.message || "Gagal menghapus pengguna kost." }
  }
}

export async function createTenantByAdminAction(input: TenantAdminMutationInput) {
  try {
    await requireSuperAdmin()

    const name = input.name?.trim() || ""
    const phone = input.phone?.trim() || ""
    const nik = input.nik?.trim() || ""
    const address = input.address?.trim() || ""
    const gender = input.gender?.trim() === "Wanita" ? "Wanita" : "Pria"
    const status = input.status
    const email = input.email?.trim().toLowerCase() || null
    const passwordRaw = input.password?.trim() || ""
    const roomId = input.roomId && input.roomId !== "NONE" ? input.roomId : null

    if (!name || !phone || !nik || !address) {
      return {
        error: "Nama lengkap, NIK KTP, nomor WhatsApp, dan alamat asal wajib diisi.",
      }
    }

    if (!VALID_TENANT_STATUS.includes(status)) {
      return { error: "Status penyewa tidak valid." }
    }

    if (email) {
      if (!EMAIL_REGEX.test(email)) {
        return { error: "Format email penyewa tidak valid." }
      }

      if (!passwordRaw || passwordRaw.length < 6) {
        return {
          error:
            "Password minimal 6 karakter wajib diisi jika email login penyewa dicantumkan.",
        }
      }

      const [existingActiveTenant, existingPlatformUser] = await Promise.all([
        prisma.tenant.findFirst({
          where: {
            email: { equals: email, mode: "insensitive" },
            status: "AKTIF",
          },
          select: { id: true },
        }),
        prisma.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
          select: { id: true },
        }),
      ])

      if (existingActiveTenant) {
        return { error: "Email ini sudah terdaftar pada akun penyewa aktif lain." }
      }

      if (existingPlatformUser) {
        return {
          error:
            "Email ini terdaftar sebagai pengelola/admin kost. Gunakan email lain agar login tidak bentrok.",
        }
      }
    } else if (passwordRaw && passwordRaw.length < 6) {
      return { error: "Password minimal harus terdiri dari 6 karakter." }
    }

    const joinDate = input.joinDate ? new Date(input.joinDate) : new Date()
    if (Number.isNaN(joinDate.getTime())) {
      return { error: "Tanggal bergabung tidak valid." }
    }

    await prisma.$transaction(async (tx) => {
      if (roomId) {
        const room = await tx.room.findUnique({
          where: { id: roomId },
          select: { id: true },
        })
        if (!room) {
          throw new Error("Kamar yang dipilih tidak ditemukan.")
        }

        if (status === "AKTIF") {
          const occupiedBy = await tx.tenant.findFirst({
            where: { roomId, status: "AKTIF" },
            select: { id: true, name: true },
          })
          if (occupiedBy) {
            throw new Error(
              `Kamar tersebut sedang ditempati oleh ${occupiedBy.name}.`
            )
          }
        }
      }

      await tx.tenant.create({
        data: {
          name,
          email,
          password: passwordRaw ? hashPassword(passwordRaw) : null,
          phone,
          nik,
          gender,
          address,
          roomId,
          joinDate,
          leaveDate: status === "TIDAK_AKTIF" ? new Date() : null,
          status,
        },
      })

      if (roomId && status === "AKTIF") {
        await tx.room.update({
          where: { id: roomId },
          data: { status: "TERISI" },
        })
      }
    })

    revalidateUserManagementPaths()
    return {
      success: true,
      message: `Data penyewa "${name}" berhasil ditambahkan.`,
    }
  } catch (err: any) {
    console.error("[createTenantByAdminAction]", err)
    return { error: err?.message || "Gagal menambahkan data penyewa." }
  }
}

export async function updateTenantByAdminAction(
  tenantId: string,
  input: TenantAdminMutationInput
) {
  try {
    await requireSuperAdmin()

    const existing = await prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!existing) {
      return { error: "Data penyewa tidak ditemukan." }
    }

    const name = input.name?.trim() || ""
    const phone = input.phone?.trim() || ""
    const nik = input.nik?.trim() || ""
    const address = input.address?.trim() || ""
    const gender = input.gender?.trim() === "Wanita" ? "Wanita" : "Pria"
    const status = input.status
    const email = input.email?.trim().toLowerCase() || null
    const passwordRaw = input.password?.trim() || ""
    const newRoomId = input.roomId && input.roomId !== "NONE" ? input.roomId : null

    if (!name || !phone || !nik || !address) {
      return {
        error: "Nama lengkap, NIK KTP, nomor WhatsApp, dan alamat asal wajib diisi.",
      }
    }

    if (!VALID_TENANT_STATUS.includes(status)) {
      return { error: "Status penyewa tidak valid." }
    }

    if (passwordRaw && passwordRaw.length < 6) {
      return { error: "Password baru minimal harus terdiri dari 6 karakter." }
    }

    if (email) {
      if (!EMAIL_REGEX.test(email)) {
        return { error: "Format email penyewa tidak valid." }
      }

      if (!existing.password && !passwordRaw) {
        return {
          error:
            "Password minimal 6 karakter wajib diisi untuk mengaktifkan login email penyewa.",
        }
      }

      const [existingActiveTenant, existingPlatformUser] = await Promise.all([
        prisma.tenant.findFirst({
          where: {
            id: { not: tenantId },
            email: { equals: email, mode: "insensitive" },
            status: "AKTIF",
          },
          select: { id: true },
        }),
        prisma.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
          select: { id: true },
        }),
      ])

      if (existingActiveTenant) {
        return { error: "Email ini sudah dipakai oleh akun penyewa aktif lain." }
      }

      if (existingPlatformUser) {
        return {
          error:
            "Email ini terdaftar sebagai pengelola/admin kost. Gunakan email lain agar login tidak bentrok.",
        }
      }
    }

    const joinDate = input.joinDate ? new Date(input.joinDate) : existing.joinDate
    if (Number.isNaN(joinDate.getTime())) {
      return { error: "Tanggal bergabung tidak valid." }
    }

    await prisma.$transaction(async (tx) => {
      if (newRoomId) {
        const targetRoom = await tx.room.findUnique({
          where: { id: newRoomId },
          select: { id: true },
        })
        if (!targetRoom) {
          throw new Error("Kamar tujuan tidak ditemukan.")
        }

        if (status === "AKTIF") {
          const occupiedBy = await tx.tenant.findFirst({
            where: {
              id: { not: tenantId },
              roomId: newRoomId,
              status: "AKTIF",
            },
            select: { id: true, name: true },
          })
          if (occupiedBy) {
            throw new Error(
              `Kamar tujuan sedang ditempati oleh penyewa aktif lain (${occupiedBy.name}).`
            )
          }
        }
      }

      const leaveDate =
        status === "TIDAK_AKTIF" ? existing.leaveDate || new Date() : null

      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          name,
          email,
          phone,
          nik,
          gender,
          address,
          status,
          roomId: newRoomId,
          joinDate,
          leaveDate,
          ...(passwordRaw ? { password: hashPassword(passwordRaw) } : {}),
        },
      })

      if (
        existing.roomId &&
        (existing.roomId !== newRoomId || status === "TIDAK_AKTIF")
      ) {
        const remainingActiveCount = await tx.tenant.count({
          where: {
            roomId: existing.roomId,
            status: "AKTIF",
            id: { not: tenantId },
          },
        })
        if (remainingActiveCount === 0) {
          await tx.room.update({
            where: { id: existing.roomId },
            data: { status: "KOSONG" },
          })
        }
      }

      if (newRoomId && status === "AKTIF") {
        await tx.room.update({
          where: { id: newRoomId },
          data: { status: "TERISI" },
        })
      }
    })

    revalidateUserManagementPaths()
    return {
      success: true,
      message: `Data penyewa "${name}" berhasil diperbarui.`,
    }
  } catch (err: any) {
    console.error("[updateTenantByAdminAction]", err)
    return { error: err?.message || "Gagal memperbarui data penyewa." }
  }
}

export async function toggleTenantStatusByAdminAction(
  tenantId: string,
  nextStatus: TenantStatusType
) {
  try {
    await requireSuperAdmin()

    if (!VALID_TENANT_STATUS.includes(nextStatus)) {
      return { error: "Status penyewa tidak valid." }
    }

    let tenantName = ""

    await prisma.$transaction(async (tx) => {
      const existing = await tx.tenant.findUnique({
        where: { id: tenantId },
      })

      if (!existing) {
        throw new Error("Data penyewa tidak ditemukan.")
      }

      tenantName = existing.name

      if (nextStatus === "AKTIF") {
        if (existing.email) {
          const activeEmailConflict = await tx.tenant.findFirst({
            where: {
              id: { not: tenantId },
              email: { equals: existing.email, mode: "insensitive" },
              status: "AKTIF",
            },
            select: { id: true },
          })
          if (activeEmailConflict) {
            throw new Error(
              "Email penyewa ini sedang dipakai oleh penyewa aktif lain. Ubah email terlebih dahulu."
            )
          }
        }

        if (existing.roomId) {
          const occupiedBy = await tx.tenant.findFirst({
            where: {
              id: { not: tenantId },
              roomId: existing.roomId,
              status: "AKTIF",
            },
            select: { id: true, name: true },
          })
          if (occupiedBy) {
            throw new Error(
              `Kamar yang sebelumnya ditempati sudah terisi oleh ${occupiedBy.name}. Edit penyewa untuk memilih kamar baru atau kosongkan kamar terlebih dahulu.`
            )
          }
        }

        await tx.tenant.update({
          where: { id: tenantId },
          data: { status: "AKTIF", leaveDate: null },
        })

        if (existing.roomId) {
          await tx.room.update({
            where: { id: existing.roomId },
            data: { status: "TERISI" },
          })
        }
      } else {
        await tx.tenant.update({
          where: { id: tenantId },
          data: { status: "TIDAK_AKTIF", leaveDate: new Date() },
        })

        if (existing.roomId) {
          const remainingActiveCount = await tx.tenant.count({
            where: {
              roomId: existing.roomId,
              status: "AKTIF",
              id: { not: tenantId },
            },
          })
          if (remainingActiveCount === 0) {
            await tx.room.update({
              where: { id: existing.roomId },
              data: { status: "KOSONG" },
            })
          }
        }
      }
    })

    revalidateUserManagementPaths()
    return {
      success: true,
      message:
        nextStatus === "AKTIF"
          ? `Akun penyewa "${tenantName}" kembali diaktifkan.`
          : `Akun penyewa "${tenantName}" dinonaktifkan.`,
    }
  } catch (err: any) {
    console.error("[toggleTenantStatusByAdminAction]", err)
    return { error: err?.message || "Gagal mengubah status penyewa." }
  }
}

export async function deleteTenantByAdminAction(tenantId: string) {
  try {
    await requireSuperAdmin()

    let deletedName = ""

    await prisma.$transaction(async (tx) => {
      const existing = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, roomId: true },
      })

      if (!existing) {
        throw new Error("Data penyewa tidak ditemukan.")
      }

      deletedName = existing.name

      await tx.tenant.delete({ where: { id: tenantId } })

      if (existing.roomId) {
        const remainingActiveCount = await tx.tenant.count({
          where: { roomId: existing.roomId, status: "AKTIF" },
        })
        if (remainingActiveCount === 0) {
          await tx.room.update({
            where: { id: existing.roomId },
            data: { status: "KOSONG" },
          })
        }
      }
    })

    revalidateUserManagementPaths()
    return {
      success: true,
      message: `Data penyewa "${deletedName}" berhasil dihapus.`,
    }
  } catch (err: any) {
    console.error("[deleteTenantByAdminAction]", err)
    return { error: err?.message || "Gagal menghapus data penyewa." }
  }
}
