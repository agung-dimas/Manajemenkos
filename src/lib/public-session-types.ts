export type PublicNavbarSession =
  | {
      kind: "TENANT"
      id: string
      name: string
      email: string | null
      hasActiveRoom: boolean
      roomNumber: string | null
      kostName: string | null
    }
  | {
      kind: "OWNER" | "SUPER_ADMIN"
      id: string
      name: string
      email: string
      role: "ADMIN" | "PETUGAS" | "SUPER_ADMIN"
      kostName: string | null
    }
