export type PlatformUserRole = "ADMIN" | "PETUGAS" | "SUPER_ADMIN"
export type TenantStatusType = "AKTIF" | "TIDAK_AKTIF"
export type KostTypeOption = "PUTRI" | "PUTRA" | "CAMPUR"

export interface AdminPlatformUserKostSummary {
  id: string
  name: string
  city: string
  type: string
  isActive: boolean
}

export interface AdminPlatformUserItem {
  id: string
  name: string
  email: string
  role: PlatformUserRole
  createdAt: string
  kostCount: number
  roomCount: number
  kosts: AdminPlatformUserKostSummary[]
}

export interface AdminTenantItem {
  id: string
  name: string
  email: string | null
  hasPassword: boolean
  phone: string
  nik: string
  gender: string
  address: string
  status: TenantStatusType
  joinDate: string
  leaveDate: string | null
  createdAt: string
  roomId: string | null
  roomNumber: string | null
  roomPrice: number | null
  kostId: string | null
  kostName: string | null
  kostCity: string | null
  paymentCount: number
}

export interface AssignableRoomOption {
  id: string
  number: string
  floor: number
  price: number
  status: string
  kostId: string
  kostName: string
  kostCity: string
}

export interface CreatePlatformUserInput {
  name: string
  email: string
  password: string
  role: PlatformUserRole
  createInitialKost?: boolean
  kostName?: string
  kostType?: KostTypeOption
  kostCity?: string
  kostPhone?: string
  kostAddress?: string
}

export interface UpdatePlatformUserInput {
  name: string
  email: string
  role: PlatformUserRole
  newPassword?: string
}

export interface TenantAdminMutationInput {
  name: string
  email?: string
  password?: string
  phone: string
  nik: string
  gender: string
  address: string
  roomId?: string | null
  joinDate?: string
  status: TenantStatusType
}

export const PLATFORM_ROLE_LABELS: Record<PlatformUserRole, string> = {
  ADMIN: "Pemilik / Pengelola Kost",
  PETUGAS: "Petugas Kost",
  SUPER_ADMIN: "Super Admin",
}

export const PLATFORM_ROLE_DESCRIPTIONS: Record<PlatformUserRole, string> = {
  ADMIN: "Mengelola lokasi kost, kamar, penghuni, tagihan, promosi iklan, dan pencairan dana.",
  PETUGAS: "Membantu operasional harian pencatatan kamar, penghuni, dan pembayaran kost.",
  SUPER_ADMIN: "Akses penuh seluruh platform SaaS, paket langganan, mitra kost, dan pengguna.",
}

export const TENANT_STATUS_LABELS: Record<TenantStatusType, string> = {
  AKTIF: "Aktif",
  TIDAK_AKTIF: "Nonaktif",
}
