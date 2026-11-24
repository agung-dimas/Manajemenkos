import { cookies } from "next/headers"
import prisma from "@/lib/prisma"
import { verifyTenantSession } from "@/src/lib/tenant-auth"
import { createClient } from "@/src/lib/supabase/server"
import type { PublicNavbarSession } from "@/src/lib/public-session-types"

export type { PublicNavbarSession } from "@/src/lib/public-session-types"

export async function getPublicNavbarSession(): Promise<PublicNavbarSession | null> {
  try {
    // 1. Prioritaskan sesi Akun Penyewa (cookie tenant_session)
    const cookieStore = await cookies()
    const tenantToken = cookieStore.get("tenant_session")?.value
    const tenantId = tenantToken ? verifyTenantSession(tenantToken) : null

    if (tenantId) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          room: {
            select: {
              number: true,
              kost: {
                select: { name: true },
              },
            },
          },
        },
      })

      if (tenant && tenant.status === "AKTIF") {
        return {
          kind: "TENANT",
          id: tenant.id,
          name: tenant.name,
          email: tenant.email,
          hasActiveRoom: Boolean(tenant.room),
          roomNumber: tenant.room?.number || null,
          kostName: tenant.room?.kost?.name || null,
        }
      }
    }

    // 2. Jika bukan penyewa, cek sesi Supabase Auth (Pengelola Kost / Super Admin)
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          kosts: {
            take: 1,
            orderBy: { createdAt: "asc" },
            select: { name: true },
          },
        },
      })

      if (dbUser) {
        return {
          kind: dbUser.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "OWNER",
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          role: dbUser.role,
          kostName: dbUser.kosts[0]?.name || null,
        }
      }
    }

    return null
  } catch (err) {
    console.error("[getPublicNavbarSession] Error:", err)
    return null
  }
}
