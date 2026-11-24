// src/lib/palembang-scope.ts

export const PALEMBANG_CITY_NAME = "Palembang"

export const PALEMBANG_CENTER_COORDS = {
  latitude: -2.976074,
  longitude: 104.775431,
}

/**
 * Daftar 18 Kecamatan Resmi di Kota Palembang
 */
export const PALEMBANG_DISTRICTS = [
  "Alang-Alang Lebar",
  "Bukit Kecil",
  "Gandus",
  "Ilir Barat I",
  "Ilir Barat II",
  "Ilir Timur I",
  "Ilir Timur II",
  "Ilir Timur III",
  "Jakabaring",
  "Kalidoni",
  "Kemuning",
  "Kertapati",
  "Plaju",
  "Sako",
  "Seberang Ulu I",
  "Seberang Ulu II",
  "Sematang Borang",
  "Sukarami",
] as const

export type PalembangDistrict = (typeof PALEMBANG_DISTRICTS)[number]

export interface PalembangPopularArea {
  key: string
  title: string
  badge: string
  districtFilter: string
  keywords: string[]
  subtitle: string
}

/**
 * 4 Kawasan Pencarian Kost Terpopuler di Kota Palembang (Tanpa Gambar Stok)
 */
export const PALEMBANG_POPULAR_AREAS: PalembangPopularArea[] = [
  {
    key: "bukit-besar",
    title: "Bukit Besar & Ilir Barat I",
    badge: "Kawasan Kampus",
    districtFilter: "Ilir Barat I",
    keywords: [
      "ilir barat i",
      "bukit besar",
      "padang selasa",
      "srijaya",
      "demang",
      "pakjo",
      "unsri",
      "polsri",
    ],
    subtitle: "UNSRI Bukit · Polsri · Padang Selasa · Demang Lebar Daun",
  },
  {
    key: "kemuning-sekip",
    title: "Kemuning & Sekip",
    badge: "Kampus & RS",
    districtFilter: "Kemuning",
    keywords: [
      "kemuning",
      "sekip",
      "pahlawan",
      "pipa reja",
      "angkt 66",
      "angkatan 66",
      "basuki rahmat",
      "uin",
      "rsmh",
      "hoesin",
    ],
    subtitle: "UIN Raden Fatah · RS Moh. Hoesin · Sekip Jaya · Basuki Rahmat",
  },
  {
    key: "plaju-jakabaring",
    title: "Plaju & Seberang Ulu",
    badge: "Kampus & LRT",
    districtFilter: "Plaju",
    keywords: [
      "plaju",
      "seberang ulu",
      "jakabaring",
      "silaberanti",
      "bina darma",
      "ump",
      "pgri",
      "a. yani",
      "ahmad yani",
    ],
    subtitle: "Univ. Bina Darma · UMP · PGRI · Silaberanti · Jakabaring",
  },
  {
    key: "ilir-timur-sukarami",
    title: "Ilir Timur, PTC & Sukarami",
    badge: "Bisnis & Bandara",
    districtFilter: "Ilir Timur I",
    keywords: [
      "ilir timur",
      "sukarami",
      "ptc",
      "sudirman",
      "veteran",
      "kenten",
      "bandara",
      "celentang",
      "kalidoni",
      "sako",
    ],
    subtitle: "Jl. Jenderal Sudirman · PTC Mall · Kenten · Akses Bandara SMB II",
  },
]

/**
 * Mencocokkan kecamatan dari teks alamat Palembang apabila listing lama belum mengisi kolom district.
 */
export function inferPalembangDistrict(
  district?: string | null,
  address?: string | null
): string | null {
  if (district && district.trim()) {
    const clean = district.trim()
    const exact = PALEMBANG_DISTRICTS.find(
      (d) => d.toLowerCase() === clean.toLowerCase()
    )
    return exact || clean
  }

  if (!address) return null
  const lower = address.toLowerCase()

  for (const d of PALEMBANG_DISTRICTS) {
    if (lower.includes(d.toLowerCase())) {
      return d
    }
  }

  if (
    lower.includes("bukit besar") ||
    lower.includes("padang selasa") ||
    lower.includes("demang")
  ) {
    return "Ilir Barat I"
  }
  if (lower.includes("sekip") || lower.includes("basuki rahmat")) {
    return "Kemuning"
  }
  if (lower.includes("silaberanti")) {
    return "Jakabaring"
  }
  if (lower.includes("ahmad yani") || lower.includes("bina darma")) {
    return "Seberang Ulu II"
  }
  if (lower.includes("sudirman") || lower.includes("veteran")) {
    return "Ilir Timur I"
  }

  return null
}
