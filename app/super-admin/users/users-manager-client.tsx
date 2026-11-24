"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertCircle,
  AlertTriangle,
  BedDouble,
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  PLATFORM_ROLE_DESCRIPTIONS,
  PLATFORM_ROLE_LABELS,
  TENANT_STATUS_LABELS,
  type AdminPlatformUserItem,
  type AdminTenantItem,
  type AssignableRoomOption,
  type CreatePlatformUserInput,
  type KostTypeOption,
  type PlatformUserRole,
  type TenantAdminMutationInput,
  type TenantStatusType,
} from "@/src/lib/user-management"
import {
  createPlatformUserAction,
  updatePlatformUserAction,
  deletePlatformUserAction,
  createTenantByAdminAction,
  updateTenantByAdminAction,
  toggleTenantStatusByAdminAction,
  deleteTenantByAdminAction,
} from "@/src/actions/super-admin-users.action"

interface UsersManagerClientProps {
  currentAdminId: string
  platformUsers: AdminPlatformUserItem[]
  tenants: AdminTenantItem[]
  rooms: AssignableRoomOption[]
}

type ActiveTab = "KOST_USERS" | "TENANTS"

interface PlatformUserFormState {
  name: string
  email: string
  password: string
  role: PlatformUserRole
  createInitialKost: boolean
  kostName: string
  kostType: KostTypeOption
  kostCity: string
  kostPhone: string
  kostAddress: string
}

interface TenantFormState {
  name: string
  nik: string
  gender: string
  phone: string
  email: string
  password: string
  address: string
  roomId: string
  joinDate: string
  status: TenantStatusType
}

const EMPTY_PLATFORM_USER_FORM: PlatformUserFormState = {
  name: "",
  email: "",
  password: "",
  role: "ADMIN",
  createInitialKost: false,
  kostName: "",
  kostType: "CAMPUR",
  kostCity: "Palembang",
  kostPhone: "",
  kostAddress: "",
}

function getTodayDateString() {
  return new Date().toISOString().split("T")[0]
}

function toDateInputValue(isoString: string) {
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return getTodayDateString()
  return parsed.toISOString().split("T")[0]
}

function formatDateId(isoString: string) {
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return "-"
  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  })
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

const SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"

export function UsersManagerClient({
  currentAdminId,
  platformUsers,
  tenants,
  rooms,
}: UsersManagerClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [mounted, setMounted] = useState(false)

  const [activeTab, setActiveTab] = useState<ActiveTab>("KOST_USERS")
  const [banner, setBanner] = useState<{
    type: "success" | "error"
    text: string
  } | null>(null)

  // Filter Tab 1: Pengguna Kost
  const [userSearch, setUserSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState<"ALL" | PlatformUserRole>("ALL")

  // Filter Tab 2: Penyewa & Pencari Kost
  const [tenantSearch, setTenantSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"ALL" | TenantStatusType>("ALL")
  const [occupancyFilter, setOccupancyFilter] = useState<
    "ALL" | "OCCUPIED" | "SEARCHER"
  >("ALL")

  // Modal Tambah/Edit Pengguna Kost
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<AdminPlatformUserItem | null>(null)
  const [userForm, setUserForm] = useState<PlatformUserFormState>(
    EMPTY_PLATFORM_USER_FORM
  )
  const [userFormError, setUserFormError] = useState<string | null>(null)

  // Modal Tambah/Edit Penyewa
  const [tenantModalOpen, setTenantModalOpen] = useState(false)
  const [editingTenant, setEditingTenant] = useState<AdminTenantItem | null>(null)
  const [tenantForm, setTenantForm] = useState<TenantFormState>({
    name: "",
    nik: "",
    gender: "Pria",
    phone: "",
    email: "",
    password: "",
    address: "",
    roomId: "NONE",
    joinDate: "",
    status: "AKTIF",
  })
  const [tenantFormError, setTenantFormError] = useState<string | null>(null)

  // Modal Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "USER"; item: AdminPlatformUserItem }
    | { kind: "TENANT"; item: AdminTenantItem }
    | null
  >(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Filtered Pengguna Kost
  const filteredPlatformUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return platformUsers.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false
      if (!q) return true
      const kostMatches = u.kosts.some(
        (k) =>
          k.name.toLowerCase().includes(q) || k.city.toLowerCase().includes(q)
      )
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        kostMatches
      )
    })
  }, [platformUsers, userSearch, roleFilter])

  // Filtered Penyewa
  const filteredTenants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase()
    return tenants.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false
      if (occupancyFilter === "OCCUPIED" && !t.roomId) return false
      if (occupancyFilter === "SEARCHER" && t.roomId !== null) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        (t.email || "").toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q) ||
        t.nik.toLowerCase().includes(q) ||
        (t.kostName || "").toLowerCase().includes(q) ||
        (t.roomNumber || "").toLowerCase().includes(q)
      )
    })
  }, [tenants, tenantSearch, statusFilter, occupancyFilter])

  // Kamar yang boleh dipilih pada Modal Penyewa (Kamar KOSONG + kamar yang saat ini ditempati tenant yang diedit)
  const groupedAssignableRooms = useMemo(() => {
    const available = rooms.filter(
      (r) =>
        r.status === "KOSONG" ||
        (editingTenant !== null && r.id === editingTenant.roomId)
    )

    const grouped = new Map<
      string,
      { kostName: string; kostCity: string; rooms: AssignableRoomOption[] }
    >()

    for (const room of available) {
      const existing = grouped.get(room.kostId)
      if (existing) {
        existing.rooms.push(room)
      } else {
        grouped.set(room.kostId, {
          kostName: room.kostName,
          kostCity: room.kostCity,
          rooms: [room],
        })
      }
    }

    return Array.from(grouped.entries()).map(([kostId, group]) => ({
      kostId,
      ...group,
    }))
  }, [rooms, editingTenant])

  // Open Modals
  const openCreateUserModal = () => {
    setEditingUser(null)
    setUserForm(EMPTY_PLATFORM_USER_FORM)
    setUserFormError(null)
    setUserModalOpen(true)
  }

  const openEditUserModal = (u: AdminPlatformUserItem) => {
    setEditingUser(u)
    setUserForm({
      ...EMPTY_PLATFORM_USER_FORM,
      name: u.name,
      email: u.email,
      password: "",
      role: u.role,
      createInitialKost: false,
    })
    setUserFormError(null)
    setUserModalOpen(true)
  }

  const openCreateTenantModal = () => {
    setEditingTenant(null)
    setTenantForm({
      name: "",
      nik: "",
      gender: "Pria",
      phone: "",
      email: "",
      password: "",
      address: "",
      roomId: "NONE",
      joinDate: getTodayDateString(),
      status: "AKTIF",
    })
    setTenantFormError(null)
    setTenantModalOpen(true)
  }

  const openEditTenantModal = (t: AdminTenantItem) => {
    setEditingTenant(t)
    setTenantForm({
      name: t.name,
      nik: t.nik,
      gender: t.gender === "Wanita" ? "Wanita" : "Pria",
      phone: t.phone,
      email: t.email || "",
      password: "",
      address: t.address,
      roomId: t.roomId || "NONE",
      joinDate: toDateInputValue(t.joinDate),
      status: t.status,
    })
    setTenantFormError(null)
    setTenantModalOpen(true)
  }

  // Submit Handlers
  const handleSavePlatformUser = (e: React.FormEvent) => {
    e.preventDefault()
    setUserFormError(null)

    startTransition(async () => {
      if (editingUser) {
        const res = await updatePlatformUserAction(editingUser.id, {
          name: userForm.name,
          email: userForm.email,
          role: userForm.role,
          newPassword: userForm.password || undefined,
        })

        if (res.error) {
          setUserFormError(res.error)
          return
        }

        setUserModalOpen(false)
        setBanner({
          type: "success",
          text: res.message || "Data pengguna kost berhasil diperbarui.",
        })
        router.refresh()
        return
      }

      const payload: CreatePlatformUserInput = {
        name: userForm.name,
        email: userForm.email,
        password: userForm.password,
        role: userForm.role,
        createInitialKost:
          userForm.role === "ADMIN" ? userForm.createInitialKost : false,
        kostName: userForm.kostName,
        kostType: userForm.kostType,
        kostCity: userForm.kostCity,
        kostPhone: userForm.kostPhone,
        kostAddress: userForm.kostAddress,
      }

      const res = await createPlatformUserAction(payload)
      if (res.error) {
        setUserFormError(res.error)
        return
      }

      setUserModalOpen(false)
      setBanner({
        type: "success",
        text: res.message || "Pengguna kost baru berhasil dibuat.",
      })
      router.refresh()
    })
  }

  const handleSaveTenant = (e: React.FormEvent) => {
    e.preventDefault()
    setTenantFormError(null)

    const payload: TenantAdminMutationInput = {
      name: tenantForm.name,
      nik: tenantForm.nik,
      gender: tenantForm.gender,
      phone: tenantForm.phone,
      email: tenantForm.email,
      password: tenantForm.password,
      address: tenantForm.address,
      roomId: tenantForm.roomId,
      joinDate: tenantForm.joinDate,
      status: tenantForm.status,
    }

    startTransition(async () => {
      const res = editingTenant
        ? await updateTenantByAdminAction(editingTenant.id, payload)
        : await createTenantByAdminAction(payload)

      if (res.error) {
        setTenantFormError(res.error)
        return
      }

      setTenantModalOpen(false)
      setBanner({
        type: "success",
        text:
          res.message ||
          (editingTenant
            ? "Data penyewa berhasil diperbarui."
            : "Penyewa baru berhasil ditambahkan."),
      })
      router.refresh()
    })
  }

  const handleToggleTenantStatus = (t: AdminTenantItem) => {
    const nextStatus: TenantStatusType =
      t.status === "AKTIF" ? "TIDAK_AKTIF" : "AKTIF"
    setBanner(null)

    startTransition(async () => {
      const res = await toggleTenantStatusByAdminAction(t.id, nextStatus)
      if (res.error) {
        setBanner({ type: "error", text: res.error })
        return
      }

      setBanner({
        type: "success",
        text: res.message || "Status penyewa berhasil diperbarui.",
      })
      router.refresh()
    })
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    setBanner(null)

    startTransition(async () => {
      const res =
        deleteTarget.kind === "USER"
          ? await deletePlatformUserAction(deleteTarget.item.id)
          : await deleteTenantByAdminAction(deleteTarget.item.id)

      if (res.error) {
        setDeleteTarget(null)
        setBanner({ type: "error", text: res.error })
        return
      }

      setDeleteTarget(null)
      setBanner({
        type: "success",
        text: res.message || "Data berhasil dihapus.",
      })
      router.refresh()
    })
  }

  const getRoleBadgeClasses = (role: PlatformUserRole) => {
    switch (role) {
      case "SUPER_ADMIN":
        return "bg-emerald-600 hover:bg-emerald-600 text-white"
      case "ADMIN":
        return "bg-blue-600/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 hover:bg-blue-600/20"
      case "PETUGAS":
        return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20"
    }
  }

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {banner && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border p-4 text-sm",
            banner.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
              : "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300"
          )}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="rounded-full p-1 hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Switcher 2 Tab Utama */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border bg-card p-2 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
          <button
            type="button"
            onClick={() => setActiveTab("KOST_USERS")}
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
              activeTab === "KOST_USERS"
                ? "bg-emerald-600 text-white shadow-sm"
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  activeTab === "KOST_USERS"
                    ? "bg-white/15 text-white"
                    : "bg-emerald-500/10 text-emerald-600"
                )}
              >
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">Pengguna Kost</p>
                <p
                  className={cn(
                    "text-[11px] truncate",
                    activeTab === "KOST_USERS"
                      ? "text-emerald-50/90"
                      : "text-muted-foreground"
                  )}
                >
                  Pemilik, Petugas &amp; Super Admin
                </p>
              </div>
            </div>
            <Badge
              variant="secondary"
              className={cn(
                "shrink-0 font-bold",
                activeTab === "KOST_USERS"
                  ? "bg-white/20 text-white hover:bg-white/20"
                  : ""
              )}
            >
              {platformUsers.length}
            </Badge>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("TENANTS")}
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all",
              activeTab === "TENANTS"
                ? "bg-emerald-600 text-white shadow-sm"
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  activeTab === "TENANTS"
                    ? "bg-white/15 text-white"
                    : "bg-sky-500/10 text-sky-600"
                )}
              >
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">
                  Penyewa &amp; Pencari Kost
                </p>
                <p
                  className={cn(
                    "text-[11px] truncate",
                    activeTab === "TENANTS"
                      ? "text-emerald-50/90"
                      : "text-muted-foreground"
                  )}
                >
                  Penghuni kamar aktif &amp; pendaftar portal
                </p>
              </div>
            </div>
            <Badge
              variant="secondary"
              className={cn(
                "shrink-0 font-bold",
                activeTab === "TENANTS"
                  ? "bg-white/20 text-white hover:bg-white/20"
                  : ""
              )}
            >
              {tenants.length}
            </Badge>
          </button>
        </div>
      </div>

      {/* ======================================================= */}
      {/* TAB 1: PENGGUNA KOST (PEMILIK, PETUGAS & SUPER ADMIN) */}
      {/* ======================================================= */}
      {activeTab === "KOST_USERS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserCog className="h-5 w-5 text-emerald-600" />
                  Daftar Pengguna Kost &amp; Pengelola ({filteredPlatformUsers.length})
                </CardTitle>
                <CardDescription>
                  Akun pengelola properti kost (Pemilik, Petugas) serta administrator platform.
                </CardDescription>
              </div>
              <Button
                type="button"
                onClick={openCreateUserModal}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Tambah Pengguna Kost
              </Button>
            </div>

            {/* Filter & Pencarian Tab 1 */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama pengelola, email, atau nama kost..."
                  className="pl-9"
                />
              </div>
              <div className="w-full md:w-64">
                <select
                  aria-label="Filter peran pengguna kost"
                  value={roleFilter}
                  onChange={(e) =>
                    setRoleFilter(e.target.value as "ALL" | PlatformUserRole)
                  }
                  className={SELECT_CLASS}
                >
                  <option value="ALL">Semua Peran Pengguna Kost</option>
                  <option value="ADMIN">Pemilik / Pengelola Kost (ADMIN)</option>
                  <option value="PETUGAS">Petugas Kost (PETUGAS)</option>
                  <option value="SUPER_ADMIN">Super Admin Platform</option>
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {filteredPlatformUsers.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center">
                <Building2 className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-2 font-medium text-sm">
                  Tidak ada pengguna kost yang cocok dengan pencarian
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Ubah kata kunci pencarian atau tambah akun pengguna kost baru.
                </p>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama Pengguna</TableHead>
                      <TableHead>Email Login</TableHead>
                      <TableHead>Peran</TableHead>
                      <TableHead>Lokasi Kost Dikelola</TableHead>
                      <TableHead>Terdaftar</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPlatformUsers.map((u) => {
                      const isSelf = u.id === currentAdminId
                      return (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{u.name}</span>
                              {isSelf && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-emerald-500 text-emerald-600"
                                >
                                  Akun Anda
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {u.email}
                          </TableCell>
                          <TableCell>
                            <Badge className={cn("text-xs", getRoleBadgeClasses(u.role))}>
                              {PLATFORM_ROLE_LABELS[u.role]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {u.kosts.length === 0 ? (
                              <span className="text-xs text-muted-foreground italic">
                                Belum ada lokasi kost
                              </span>
                            ) : (
                              <div className="space-y-1">
                                <div className="flex flex-wrap gap-1.5">
                                  {u.kosts.slice(0, 2).map((k) => (
                                    <Badge
                                      key={k.id}
                                      variant="secondary"
                                      className="text-[11px] font-normal"
                                    >
                                      {k.name} ({k.city})
                                    </Badge>
                                  ))}
                                  {u.kosts.length > 2 && (
                                    <Badge variant="outline" className="text-[11px]">
                                      +{u.kosts.length - 2} lainnya
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-[11px] text-muted-foreground">
                                  {u.kostCount} lokasi • {u.roomCount} kamar terdaftar
                                </p>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDateId(u.createdAt)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openEditUserModal(u)}
                                disabled={isPending}
                                className="h-8 px-2.5 gap-1"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isPending || isSelf}
                                title={
                                  isSelf
                                    ? "Tidak dapat menghapus akun sendiri"
                                    : "Hapus pengguna"
                                }
                                onClick={() =>
                                  setDeleteTarget({ kind: "USER", item: u })
                                }
                                className="h-8 px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ======================================================= */}
      {/* TAB 2: PENYEWA & PENCARI KOST                           */}
      {/* ======================================================= */}
      {activeTab === "TENANTS" && (
        <Card className="shadow-xs">
          <CardHeader className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserCheck className="h-5 w-5 text-emerald-600" />
                  Daftar Penyewa &amp; Pencari Kost ({filteredTenants.length})
                </CardTitle>
                <CardDescription>
                  Akun portal penyewa, baik yang sudah menempati kamar maupun yang mendaftar untuk mengajukan sewa.
                </CardDescription>
              </div>
              <Button
                type="button"
                onClick={openCreateTenantModal}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Tambah Penyewa
              </Button>
            </div>

            {/* Filter & Pencarian Tab 2 */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="relative md:col-span-6">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={tenantSearch}
                  onChange={(e) => setTenantSearch(e.target.value)}
                  placeholder="Cari nama penyewa, NIK, email, no. WA, nama kost, atau no. kamar..."
                  className="pl-9"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  aria-label="Filter status akun penyewa"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as "ALL" | TenantStatusType)
                  }
                  className={SELECT_CLASS}
                >
                  <option value="ALL">Semua Status Akun</option>
                  <option value="AKTIF">Status: Aktif</option>
                  <option value="TIDAK_AKTIF">Status: Nonaktif</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <select
                  aria-label="Filter status hunian penyewa"
                  value={occupancyFilter}
                  onChange={(e) =>
                    setOccupancyFilter(
                      e.target.value as "ALL" | "OCCUPIED" | "SEARCHER"
                    )
                  }
                  className={SELECT_CLASS}
                >
                  <option value="ALL">Semua Jenis Hunian</option>
                  <option value="OCCUPIED">Menempati Kamar</option>
                  <option value="SEARCHER">Pencari Kost (Belum Booking)</option>
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {filteredTenants.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center">
                <Users className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-2 font-medium text-sm">
                  Tidak ada data penyewa yang sesuai filter
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Coba ubah kata kunci pencarian/filter atau tambahkan data penyewa baru.
                </p>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Identitas Penyewa</TableHead>
                      <TableHead>Kontak &amp; Akses Portal</TableHead>
                      <TableHead>Hunian Kost / Kamar</TableHead>
                      <TableHead>Status Akun</TableHead>
                      <TableHead>Bergabung &amp; Transaksi</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTenants.map((t) => (
                      <TableRow
                        key={t.id}
                        className={cn(t.status === "TIDAK_AKTIF" && "opacity-75")}
                      >
                        <TableCell>
                          <div className="space-y-0.5">
                            <p className="font-medium text-sm">{t.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {t.gender} • NIK: {t.nik}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1 text-xs">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <Mail className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate max-w-[180px]">
                                {t.email || "Belum ada email"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <Phone className="h-3.5 w-3.5 shrink-0" />
                              <span>{t.phone}</span>
                            </div>
                            <div>
                              {t.email && t.hasPassword ? (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/5"
                                >
                                  <KeyRound className="h-2.5 w-2.5 mr-1" />
                                  Login Portal Aktif
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] text-muted-foreground"
                                >
                                  Tanpa Akses Login
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {t.roomId && t.kostName ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 font-medium text-xs">
                                <BedDouble className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                <span>
                                  {t.kostName} • Kamar {t.roomNumber}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span>{t.kostCity}</span>
                                {t.roomPrice !== null && (
                                  <span>• {formatRupiah(t.roomPrice)}/bln</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-500/20 text-[11px] font-medium">
                              Pencari Kost (Belum Booking)
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={t.status === "AKTIF" ? "default" : "secondary"}
                            className={cn(
                              "text-xs",
                              t.status === "AKTIF" &&
                                "bg-emerald-600 hover:bg-emerald-600 text-white"
                            )}
                          >
                            {TENANT_STATUS_LABELS[t.status]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5 text-xs">
                            <p className="text-foreground">
                              {formatDateId(t.joinDate)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {t.paymentCount} riwayat tagihan
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditTenantModal(t)}
                              disabled={isPending}
                              className="h-8 px-2.5 gap-1"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleToggleTenantStatus(t)}
                              title={
                                t.status === "AKTIF"
                                  ? "Nonaktifkan penyewa"
                                  : "Aktifkan kembali penyewa"
                              }
                              className={cn(
                                "h-8 px-2.5",
                                t.status === "AKTIF"
                                  ? "text-amber-600 hover:text-amber-700"
                                  : "text-emerald-600 hover:text-emerald-700"
                              )}
                            >
                              <Power className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                setDeleteTarget({ kind: "TENANT", item: t })
                              }
                              title="Hapus penyewa"
                              className="h-8 px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ======================================================= */}
      {/* MODAL 1: TAMBAH / EDIT PENGGUNA KOST                    */}
      {/* ======================================================= */}
      {userModalOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setUserModalOpen(false)}
          >
            <div
              className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border bg-card shadow-2xl animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-card/95 backdrop-blur-xs px-6 py-4">
                <div>
                  <h3 className="text-lg font-bold">
                    {editingUser
                      ? `Edit Pengguna Kost "${editingUser.name}"`
                      : "Tambah Pengguna Kost Baru"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {editingUser
                      ? "Ubah identitas, peran pengelola, atau reset kata sandi akun."
                      : "Daftarkan Pemilik Kost, Petugas, atau Super Admin baru."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isPending && setUserModalOpen(false)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Tutup modal pengguna"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePlatformUser} className="p-6 space-y-5">
                {userFormError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{userFormError}</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pu-name">Nama Lengkap *</Label>
                    <Input
                      id="pu-name"
                      value={userForm.name}
                      onChange={(e) =>
                        setUserForm({ ...userForm, name: e.target.value })
                      }
                      placeholder="Contoh: Ibu Rahma"
                      required
                      disabled={isPending}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pu-email">Email Login *</Label>
                    <Input
                      id="pu-email"
                      type="email"
                      value={userForm.email}
                      onChange={(e) =>
                        setUserForm({ ...userForm, email: e.target.value })
                      }
                      placeholder="pengelola@contoh.com"
                      required
                      disabled={isPending}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Peran Akun *</Label>
                  <div className="grid gap-2.5">
                    {(["ADMIN", "PETUGAS", "SUPER_ADMIN"] as PlatformUserRole[]).map(
                      (r) => {
                        const isSelfLocked =
                          editingUser?.id === currentAdminId && r !== "SUPER_ADMIN"
                        const selected = userForm.role === r

                        return (
                          <button
                            key={r}
                            type="button"
                            disabled={isPending || isSelfLocked}
                            onClick={() => setUserForm({ ...userForm, role: r })}
                            className={cn(
                              "flex items-start gap-3 rounded-xl border p-3 text-left transition-all",
                              selected
                                ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30"
                                : "hover:bg-muted/50",
                              isSelfLocked && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            <ShieldCheck
                              className={cn(
                                "h-4 w-4 mt-0.5 shrink-0",
                                selected
                                  ? "text-emerald-600"
                                  : "text-muted-foreground"
                              )}
                            />
                            <div className="space-y-0.5">
                              <p className="text-sm font-semibold">
                                {PLATFORM_ROLE_LABELS[r]}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {PLATFORM_ROLE_DESCRIPTIONS[r]}
                              </p>
                            </div>
                          </button>
                        )
                      }
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pu-password">
                    {editingUser
                      ? "Reset Password Baru (Opsional)"
                      : "Password Awal *"}
                  </Label>
                  <Input
                    id="pu-password"
                    type="password"
                    value={userForm.password}
                    onChange={(e) =>
                      setUserForm({ ...userForm, password: e.target.value })
                    }
                    placeholder={
                      editingUser
                        ? "Kosongkan jika tidak ingin mengubah password"
                        : "Minimal 6 karakter"
                    }
                    required={!editingUser}
                    minLength={userForm.password ? 6 : undefined}
                    disabled={isPending}
                  />
                </div>

                {/* Opsi Buat Kost Awal saat Tambah Pemilik Kost */}
                {!editingUser && userForm.role === "ADMIN" && (
                  <div className="rounded-xl border bg-muted/30 p-4 space-y-4">
                    <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={userForm.createInitialKost}
                        onChange={(e) =>
                          setUserForm({
                            ...userForm,
                            createInitialKost: e.target.checked,
                          })
                        }
                        disabled={isPending}
                        className="h-4 w-4 accent-emerald-600"
                      />
                      <span>Sekaligus buatkan lokasi kost awal untuk pengelola ini</span>
                    </label>

                    {userForm.createInitialKost && (
                      <div className="space-y-3 pt-2 border-t">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="pu-kost-name">Nama Kost *</Label>
                            <Input
                              id="pu-kost-name"
                              value={userForm.kostName}
                              onChange={(e) =>
                                setUserForm({
                                  ...userForm,
                                  kostName: e.target.value,
                                })
                              }
                              placeholder="Contoh: Kost Harmoni Residence"
                              required={userForm.createInitialKost}
                              disabled={isPending}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="pu-kost-type">Tipe Penghuni *</Label>
                            <select
                              id="pu-kost-type"
                              value={userForm.kostType}
                              onChange={(e) =>
                                setUserForm({
                                  ...userForm,
                                  kostType: e.target.value as KostTypeOption,
                                })
                              }
                              disabled={isPending}
                              className={SELECT_CLASS}
                            >
                              <option value="CAMPUR">Campur</option>
                              <option value="PUTRI">Khusus Putri</option>
                              <option value="PUTRA">Khusus Putra</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="pu-kost-city">Wilayah Kota</Label>
                            <Input
                              id="pu-kost-city"
                              value="Kota Palembang"
                              readOnly
                              className="bg-muted/60 font-semibold cursor-not-allowed"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="pu-kost-phone">No. WhatsApp Kost *</Label>
                            <Input
                              id="pu-kost-phone"
                              value={userForm.kostPhone}
                              onChange={(e) =>
                                setUserForm({
                                  ...userForm,
                                  kostPhone: e.target.value,
                                })
                              }
                              placeholder="0812xxxxxxxx"
                              required={userForm.createInitialKost}
                              disabled={isPending}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="pu-kost-address">Alamat Lengkap Kost *</Label>
                          <Textarea
                            id="pu-kost-address"
                            rows={2}
                            value={userForm.kostAddress}
                            onChange={(e) =>
                              setUserForm({
                                ...userForm,
                                kostAddress: e.target.value,
                              })
                            }
                            placeholder="Jl. Contoh No. 12, Kecamatan..."
                            required={userForm.createInitialKost}
                            disabled={isPending}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2.5 pt-2 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setUserModalOpen(false)}
                    disabled={isPending}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingUser ? "Simpan Perubahan" : "Buat Pengguna Kost"}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ======================================================= */}
      {/* MODAL 2: TAMBAH / EDIT PENYEWA & PENCARI KOST           */}
      {/* ======================================================= */}
      {tenantModalOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setTenantModalOpen(false)}
          >
            <div
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border bg-card shadow-2xl animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-card/95 backdrop-blur-xs px-6 py-4">
                <div>
                  <h3 className="text-lg font-bold">
                    {editingTenant
                      ? `Edit Penyewa "${editingTenant.name}"`
                      : "Tambah Penyewa / Pencari Kost"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Kelola biodata KTP, akses login portal penyewa, status akun, serta penempatan kamar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !isPending && setTenantModalOpen(false)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Tutup modal penyewa"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveTenant} className="p-6 space-y-5">
                {tenantFormError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{tenantFormError}</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-name">Nama Lengkap Sesuai KTP *</Label>
                    <Input
                      id="t-name"
                      value={tenantForm.name}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, name: e.target.value })
                      }
                      placeholder="Contoh: Andi Saputra"
                      required
                      disabled={isPending}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-nik">Nomor NIK KTP *</Label>
                    <Input
                      id="t-nik"
                      value={tenantForm.nik}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, nik: e.target.value })
                      }
                      placeholder="16 digit NIK"
                      required
                      disabled={isPending}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-gender">Jenis Kelamin *</Label>
                    <select
                      id="t-gender"
                      value={tenantForm.gender}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, gender: e.target.value })
                      }
                      disabled={isPending}
                      className={SELECT_CLASS}
                    >
                      <option value="Pria">Pria</option>
                      <option value="Wanita">Wanita</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-phone">Nomor WhatsApp / HP *</Label>
                    <Input
                      id="t-phone"
                      value={tenantForm.phone}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, phone: e.target.value })
                      }
                      placeholder="0812xxxxxxxx"
                      required
                      disabled={isPending}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-email">Email Portal Penyewa</Label>
                    <Input
                      id="t-email"
                      type="email"
                      value={tenantForm.email}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, email: e.target.value })
                      }
                      placeholder="penyewa@contoh.com (opsional)"
                      disabled={isPending}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-password">
                      {editingTenant
                        ? "Ganti Password Portal (Opsional)"
                        : "Password Portal Penyewa"}
                    </Label>
                    <Input
                      id="t-password"
                      type="password"
                      value={tenantForm.password}
                      onChange={(e) =>
                        setTenantForm({
                          ...tenantForm,
                          password: e.target.value,
                        })
                      }
                      placeholder={
                        editingTenant
                          ? editingTenant.hasPassword
                            ? "Kosongkan jika tidak diganti"
                            : "Wajib min. 6 karakter jika isi email"
                          : "Minimal 6 karakter (wajib jika isi email)"
                      }
                      minLength={tenantForm.password ? 6 : undefined}
                      disabled={isPending}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="t-address">Alamat Asal *</Label>
                  <Textarea
                    id="t-address"
                    rows={2}
                    value={tenantForm.address}
                    onChange={(e) =>
                      setTenantForm({ ...tenantForm, address: e.target.value })
                    }
                    placeholder="Alamat lengkap asal sesuai KTP..."
                    required
                    disabled={isPending}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="t-room">Penempatan Kamar Kost</Label>
                    <select
                      id="t-room"
                      value={tenantForm.roomId}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, roomId: e.target.value })
                      }
                      disabled={isPending}
                      className={SELECT_CLASS}
                    >
                      <option value="NONE">
                        Pencari Kost (Belum Menempati Kamar)
                      </option>
                      {groupedAssignableRooms.map((group) => (
                        <optgroup
                          key={group.kostId}
                          label={`${group.kostName} (${group.kostCity})`}
                        >
                          {group.rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              Kamar {r.number} (Lt. {r.floor}) —{" "}
                              {formatRupiah(r.price)}/bln
                              {r.id === editingTenant?.roomId ? " [Saat ini]" : ""}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-status">Status Akun *</Label>
                    <select
                      id="t-status"
                      value={tenantForm.status}
                      onChange={(e) =>
                        setTenantForm({
                          ...tenantForm,
                          status: e.target.value as TenantStatusType,
                        })
                      }
                      disabled={isPending}
                      className={SELECT_CLASS}
                    >
                      <option value="AKTIF">Aktif</option>
                      <option value="TIDAK_AKTIF">Nonaktif</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="t-joindate">Tanggal Bergabung</Label>
                    <Input
                      id="t-joindate"
                      type="date"
                      value={tenantForm.joinDate}
                      onChange={(e) =>
                        setTenantForm({
                          ...tenantForm,
                          joinDate: e.target.value,
                        })
                      }
                      disabled={isPending}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setTenantModalOpen(false)}
                    disabled={isPending}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingTenant ? "Simpan Perubahan" : "Simpan Penyewa"}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ======================================================= */}
      {/* MODAL 3: KONFIRMASI HAPUS                               */}
      {/* ======================================================= */}
      {deleteTarget &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => !isPending && setDeleteTarget(null)}
          >
            <div
              className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border bg-card shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold">
                    {deleteTarget.kind === "USER"
                      ? "Hapus Akun Pengguna Kost?"
                      : "Hapus Data Penyewa?"}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Anda yakin ingin menghapus{" "}
                    <span className="font-semibold text-foreground">
                      {deleteTarget.item.name}
                    </span>
                    ? Tindakan ini bersifat permanen.
                  </p>
                </div>
              </div>

              {deleteTarget.kind === "USER" &&
                deleteTarget.item.kostCount > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300 space-y-1">
                    <p className="font-semibold">
                      Peringatan Dampak Penghapusan ({deleteTarget.item.kostCount}{" "}
                      Lokasi Kost):
                    </p>
                    <p>
                      Seluruh lokasi kost, kamar, iklan, dan paket langganan milik akun ini akan ikut terhapus. Akun penyewa yang pernah menghuni kamar tersebut tetap aman dan hanya dilepas dari kamarnya.
                    </p>
                  </div>
                )}

              {deleteTarget.kind === "TENANT" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300 space-y-1">
                  <p className="font-semibold">Dampak Penghapusan:</p>
                  <p>
                    Sebanyak{" "}
                    <span className="font-semibold">
                      {deleteTarget.item.paymentCount} riwayat transaksi/tagihan
                    </span>{" "}
                    milik penyewa ini akan ikut terhapus, dan kamar terkait (jika ada) akan dikembalikan ke status KOSONG.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isPending}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isPending}
                  className="bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Ya, Hapus Permanen
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
