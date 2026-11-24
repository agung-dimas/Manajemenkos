/**
 * Konstanta & helper untuk fitur Iklan Promosi Kamar Kost (Mamikos-style).
 */

export const LISTING_ROOM_FACILITY_OPTIONS = [
  "Kasur",
  "Lemari Pakaian",
  "Meja",
  "Kursi",
  "AC",
  "Kipas Angin",
  "Jendela",
  "TV",
  "Bantal & Guling",
  "Cermin",
  "Kulkas Mini",
  "Termasuk Listrik",
]

export const LISTING_BATHROOM_FACILITY_OPTIONS = [
  "K. Mandi Dalam",
  "K. Mandi Luar",
  "Kloset Duduk",
  "Kloset Jongkok",
  "Shower",
  "Air Panas / Water Heater",
  "Ember Mandi",
  "Wastafel",
]

export const LISTING_SHARED_FACILITY_OPTIONS = [
  "WiFi",
  "Dapur Bersama",
  "Kulkas Bersama",
  "Dispenser",
  "Mesin Cuci",
  "Ruang Jemur",
  "Ruang Tamu",
  "CCTV",
  "Penjaga Kost",
  "Musholla",
  "Pengurus Kebersihan",
  "Jemuran",
]

export const LISTING_PARKING_FACILITY_OPTIONS = [
  "Parkir Motor",
  "Parkir Mobil",
  "Parkir Sepeda",
  "Parkir Beratap",
]

export const LISTING_RULE_OPTIONS = [
  "Akses 24 Jam",
  "Jam Malam 22:00",
  "Tamu Dilarang Menginap",
  "Tamu Boleh Menginap (Lapor)",
  "Dilarang Merokok di Kamar",
  "Tidak Boleh Bawa Hewan",
  "Khusus Mahasiswa",
  "Khusus Karyawan",
  "Maks. 1 Orang / Kamar",
  "Boleh Pasutri (Bawa Surat Nikah)",
  "Wajib Sertakan KTP",
]

export const LISTING_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PENDING: "Menunggu Verifikasi",
  ACTIVE: "Tayang",
  REJECTED: "Ditolak",
  INACTIVE: "Dinonaktifkan",
}

/**
 * Kuota jumlah iklan aktif (Tayang + Menunggu Verifikasi) per paket langganan.
 * Paket Gratis hanya dapat mempromosikan 1 iklan kamar.
 */
export function getListingQuota(planName: string | undefined | null, isExpired: boolean) {
  if (isExpired) return 1
  if (planName === "Pro") return 999
  if (planName === "Basic") return 10
  return 1
}

export function formatRupiah(value: number | null | undefined) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0)
}

export function kostTypeLabel(type: string) {
  if (type === "PUTRI") return "Kost Putri"
  if (type === "PUTRA") return "Kost Putra"
  return "Kost Campur"
}

export function isListingRoomAvailable(listing: {
  room?: { status: string } | null
  kost?: { rooms?: { status: string }[] } | null
}): boolean {
  if (listing.room) {
    return listing.room.status === "KOSONG"
  }
  if (listing.kost?.rooms) {
    return listing.kost.rooms.some((r) => r.status === "KOSONG")
  }
  return false
}

