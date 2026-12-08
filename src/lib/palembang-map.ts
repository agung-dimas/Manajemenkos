// src/lib/palembang-map.ts
import prisma from "@/lib/prisma"
import {
  DEFAULT_PALEMBANG_MAP_KOSTS,
  formatMapPriceRange,
  parseGoogleMapsPair,
  type MapKostType,
  type PalembangMapKost,
} from "@/src/lib/palembang-map-seed"

export { formatMapPriceRange, parseGoogleMapsPair }
export type { MapKostType, PalembangMapKost }

const SETTING_KEY = "palembang_map_kosts"

export async function getPalembangMapKosts(options?: {
  activeOnly?: boolean
}): Promise<PalembangMapKost[]> {
  let items: PalembangMapKost[] = DEFAULT_PALEMBANG_MAP_KOSTS

  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key: SETTING_KEY },
      select: { value: true },
    })

    if (row?.value) {
      const parsed = JSON.parse(row.value)
      if (Array.isArray(parsed) && parsed.length > 0) {
        items = parsed
      }
    } else {
      // Seed otomatis saat pertama kali diakses jika DB belum memiliki data
      await prisma.systemSetting
        .upsert({
          where: { key: SETTING_KEY },
          update: { value: JSON.stringify(DEFAULT_PALEMBANG_MAP_KOSTS) },
          create: {
            key: SETTING_KEY,
            value: JSON.stringify(DEFAULT_PALEMBANG_MAP_KOSTS),
          },
        })
        .catch(() => null)
    }
  } catch {
    items = DEFAULT_PALEMBANG_MAP_KOSTS
  }

  if (options?.activeOnly) {
    return items.filter((item) => item.isActive !== false)
  }

  return items
}

export async function savePalembangMapKosts(
  items: PalembangMapKost[]
): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key: SETTING_KEY },
    update: { value: JSON.stringify(items) },
    create: {
      key: SETTING_KEY,
      value: JSON.stringify(items),
    },
  })
}
