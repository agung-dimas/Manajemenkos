export const SUBSCRIPTION_FEATURES = {
  EMAIL_REMINDER: "email_reminder",
  PUBLIC_LISTING: "public_listing",
  PAYMENT_GATEWAY: "payment_gateway",
  ADVANCED_REPORTS: "advanced_reports",
  MULTI_USER: "multi_user",
  CUSTOM_BRANDING: "custom_branding",
} as const

export interface SubscriptionFeatureCatalogItem {
  key: string
  label: string
  description: string
}

export const SUBSCRIPTION_FEATURE_CATALOG: SubscriptionFeatureCatalogItem[] = [
  {
    key: SUBSCRIPTION_FEATURES.EMAIL_REMINDER,
    label: "Pengingat Tagihan Email Otomatis",
    description: "Kirim reminder H-3 & invoice PDF via email otomatis ke penghuni",
  },
  {
    key: SUBSCRIPTION_FEATURES.PUBLIC_LISTING,
    label: "Website Pribadi Kost (/kost/[slug])",
    description: "Halaman katalog eksklusif kost & prioritas di direktori publik",
  },
  {
    key: SUBSCRIPTION_FEATURES.PAYMENT_GATEWAY,
    label: "Pembayaran Online & Dompet Saldo Kost",
    description: "Integrasi Midtrans QRIS/VA & pencairan saldo ke rekening pemilik",
  },
  {
    key: SUBSCRIPTION_FEATURES.ADVANCED_REPORTS,
    label: "Export Laporan Keuangan PDF & Excel",
    description: "Unduh rekapitulasi laba-rugi format .xlsx dan .pdf resmi",
  },
  {
    key: SUBSCRIPTION_FEATURES.MULTI_USER,
    label: "Multi-Cabang & Prioritas Mitra PRO",
    description: "Kelola beberapa cabang lokasi kost & lencana Mitra PRO pilihan",
  },
  {
    key: SUBSCRIPTION_FEATURES.CUSTOM_BRANDING,
    label: "Kustomisasi Identitas Dokumen",
    description: "Identitas & branding kost pada invoice dan e-Kuitansi PDF",
  },
]

export const SUBSCRIPTION_FEATURE_LABELS: Record<string, string> = Object.fromEntries(
  SUBSCRIPTION_FEATURE_CATALOG.map((item) => [item.key, item.label])
)

export const ALLOWED_FEATURE_KEYS: string[] = Object.values(SUBSCRIPTION_FEATURES)

export type SubscriptionBillingCycle = "monthly" | "quarterly" | "semiannual" | "yearly"

export interface BillingCycleOption {
  key: SubscriptionBillingCycle
  label: string
  months: number
  durationDays: number
  unitLabel: string
  shortCode: "1M" | "3M" | "6M" | "12M"
  periodDesc: string
}

export const BILLING_CYCLE_OPTIONS: BillingCycleOption[] = [
  {
    key: "monthly",
    label: "1 Bulan",
    months: 1,
    durationDays: 30,
    unitLabel: "bulan",
    shortCode: "1M",
    periodDesc: "1 Bulan (30 Hari)",
  },
  {
    key: "quarterly",
    label: "3 Bulan",
    months: 3,
    durationDays: 90,
    unitLabel: "3 bulan",
    shortCode: "3M",
    periodDesc: "3 Bulan (90 Hari)",
  },
  {
    key: "semiannual",
    label: "6 Bulan",
    months: 6,
    durationDays: 180,
    unitLabel: "6 bulan",
    shortCode: "6M",
    periodDesc: "6 Bulan (180 Hari)",
  },
  {
    key: "yearly",
    label: "12 Bulan",
    months: 12,
    durationDays: 365,
    unitLabel: "tahun",
    shortCode: "12M",
    periodDesc: "12 Bulan (1 Tahun)",
  },
]

export function getPlanCyclePricing(
  plan: {
    priceMonthly: number
    price3Months?: number | null
    price6Months?: number | null
    priceYearly: number
  },
  cycle: SubscriptionBillingCycle
) {
  const option =
    BILLING_CYCLE_OPTIONS.find((o) => o.key === cycle) || BILLING_CYCLE_OPTIONS[0]
  const monthlyPrice = plan.priceMonthly || 0

  let price = monthlyPrice
  let isCustomPrice = true

  if (option.key === "quarterly") {
    if (plan.price3Months && plan.price3Months > 0) {
      price = plan.price3Months
      isCustomPrice = true
    } else {
      price = monthlyPrice * 3
      isCustomPrice = monthlyPrice === 0
    }
  } else if (option.key === "semiannual") {
    if (plan.price6Months && plan.price6Months > 0) {
      price = plan.price6Months
      isCustomPrice = true
    } else {
      price = monthlyPrice * 6
      isCustomPrice = monthlyPrice === 0
    }
  } else if (option.key === "yearly") {
    if (plan.priceYearly && plan.priceYearly > 0) {
      price = plan.priceYearly
      isCustomPrice = true
    } else {
      price = monthlyPrice * 12
      isCustomPrice = monthlyPrice === 0
    }
  }

  const normalPrice = monthlyPrice * option.months
  const savingsAmount =
    normalPrice > 0 && price > 0 && price < normalPrice ? normalPrice - price : 0
  const savingsPercent =
    savingsAmount > 0 ? Math.round((savingsAmount / normalPrice) * 100) : 0
  const equivalentMonthly =
    option.months > 0 ? Math.round(price / option.months) : price

  return {
    ...option,
    price,
    normalPrice,
    savingsAmount,
    savingsPercent,
    equivalentMonthly,
    isCustomPrice,
  }
}

export interface PlanMutationInput {
  name: string
  description?: string | null
  priceMonthly: number
  price3Months: number
  price6Months: number
  priceYearly: number
  maxLocations: number
  maxRooms: number
  maxStaff: number
  storageLimitMb: number
  enabledFeatures: string[]
  isActive: boolean
}
