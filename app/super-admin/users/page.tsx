import Link from "next/link"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { createClient } from "@/src/lib/supabase/server"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  ArrowLeft,
  Building2,
  BedDouble,
  Search,
  Users,
} from "lucide-react"
import type {
  AdminPlatformUserItem,
  AdminTenantItem,
  AssignableRoomOption,
} from "@/src/lib/user-management"
import { UsersManagerClient } from "./users-manager-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminUsersPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  const [rawUsers, rawTenants, rawRooms] = await Promise.all([
    prisma.user.findMany({
      include: {
        kosts: {
          select: {
            id: true,
            name: true,
            city: true,
            type: true,
            isActive: true,
            _count: { select: { rooms: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tenant.findMany({
      include: {
        room: {
          select: {
            id: true,
            number: true,
            price: true,
            kost: {
              select: {
                id: true,
                name: true,
                city: true,
              },
            },
          },
        },
        _count: { select: { payments: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.room.findMany({
      where: { kostId: { not: null } },
      include: {
        kost: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
      },
      orderBy: [{ kost: { name: "asc" } }, { number: "asc" }],
    }),
  ])

  const platformUsers: AdminPlatformUserItem[] = rawUsers.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt.toISOString(),
    kostCount: u.kosts.length,
    roomCount: u.kosts.reduce((sum, k) => sum + k._count.rooms, 0),
    kosts: u.kosts.map((k) => ({
      id: k.id,
      name: k.name,
      city: k.city,
      type: k.type,
      isActive: k.isActive,
    })),
  }))

  const tenants: AdminTenantItem[] = rawTenants.map((t) => ({
    id: t.id,
    name: t.name,
    email: t.email,
    hasPassword: Boolean(t.password),
    phone: t.phone,
    nik: t.nik,
    gender: t.gender,
    address: t.address,
    status: t.status,
    joinDate: t.joinDate.toISOString(),
    leaveDate: t.leaveDate ? t.leaveDate.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    roomId: t.room?.id ?? null,
    roomNumber: t.room?.number ?? null,
    roomPrice: t.room?.price ?? null,
    kostId: t.room?.kost?.id ?? null,
    kostName: t.room?.kost?.name ?? null,
    kostCity: t.room?.kost?.city ?? null,
    paymentCount: t._count.payments,
  }))

  const rooms: AssignableRoomOption[] = rawRooms
    .filter((r) => Boolean(r.kost))
    .map((r) => ({
      id: r.id,
      number: r.number,
      floor: r.floor,
      price: r.price,
      status: r.status,
      kostId: r.kost!.id,
      kostName: r.kost!.name,
      kostCity: r.kost!.city,
    }))

  const ownerCount = platformUsers.filter((u) => u.role === "ADMIN").length
  const staffCount = platformUsers.filter((u) => u.role === "PETUGAS").length
  const superAdminCount = platformUsers.filter((u) => u.role === "SUPER_ADMIN").length

  const activeTenantsCount = tenants.filter((t) => t.status === "AKTIF").length
  const inactiveTenantsCount = tenants.length - activeTenantsCount
  const activeOccupiedTenantsCount = tenants.filter(
    (t) => t.status === "AKTIF" && t.roomId !== null
  ).length
  const activeSearcherTenantsCount = tenants.filter(
    (t) => t.status === "AKTIF" && t.roomId === null
  ).length

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Manajemen Pengguna &amp; Penyewa
          </h1>
          <p className="text-muted-foreground">
            Kelola akun pengguna pengelola kost dan akun penyewa / pencari kost secara terpisah.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/super-admin">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Kembali ke Ringkasan
          </Link>
        </Button>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pengguna Kost (Pengelola)
            </CardTitle>
            <Building2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{platformUsers.length} Akun</div>
            <p className="text-xs text-muted-foreground mt-1">
              {ownerCount} Pemilik • {staffCount} Petugas • {superAdminCount} Super Admin
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Akun Penyewa</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenants.length} Penyewa</div>
            <p className="text-xs text-muted-foreground mt-1">
              {activeTenantsCount} aktif • {inactiveTenantsCount} nonaktif
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Penyewa Menempati Kamar
            </CardTitle>
            <BedDouble className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {activeOccupiedTenantsCount} Penghuni
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Aktif menghuni kamar di seluruh kost
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pencari Kost (Belum Booking)
            </CardTitle>
            <Search className="h-4 w-4 text-sky-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-sky-600 dark:text-sky-400">
              {activeSearcherTenantsCount} Akun
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Terdaftar di portal &amp; siap mengajukan sewa
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Manajemen 2 Tab Terpisah */}
      <UsersManagerClient
        currentAdminId={dbUser.id}
        platformUsers={platformUsers}
        tenants={tenants}
        rooms={rooms}
      />
    </div>
  )
}
