// src/lib/refund-proof.ts
import prisma from "@/lib/prisma"

export interface RefundExecutionMeta {
  proofUrl: string | null
  adminNote: string | null
  updatedAt: string
}

const REFUND_META_PREFIX = "refund_meta:"

export async function getRefundMetaMap(
  paymentIds: string[]
): Promise<Map<string, RefundExecutionMeta>> {
  const map = new Map<string, RefundExecutionMeta>()
  if (paymentIds.length === 0) return map

  try {
    const keys = Array.from(
      new Set(paymentIds.map((id) => `${REFUND_META_PREFIX}${id}`))
    )
    const rows = await prisma.systemSetting.findMany({
      where: { key: { in: keys } },
    })

    for (const row of rows) {
      const paymentId = row.key.slice(REFUND_META_PREFIX.length)
      try {
        const parsed = JSON.parse(row.value)
        map.set(paymentId, {
          proofUrl: parsed?.proofUrl || null,
          adminNote: parsed?.adminNote || null,
          updatedAt: parsed?.updatedAt || row.updatedAt.toISOString(),
        })
      } catch {
        // abaikan JSON rusak
      }
    }
  } catch (err) {
    console.warn("[getRefundMetaMap] Warning:", err)
  }

  return map
}

export async function saveRefundExecutionMeta(
  paymentId: string,
  input: { proofUrl?: string | null; adminNote?: string | null }
): Promise<RefundExecutionMeta> {
  const key = `${REFUND_META_PREFIX}${paymentId}`
  let current: RefundExecutionMeta = {
    proofUrl: null,
    adminNote: null,
    updatedAt: new Date().toISOString(),
  }

  const existing = await prisma.systemSetting.findUnique({ where: { key } })
  if (existing?.value) {
    try {
      const parsed = JSON.parse(existing.value)
      current = {
        proofUrl: parsed?.proofUrl || null,
        adminNote: parsed?.adminNote || null,
        updatedAt: parsed?.updatedAt || existing.updatedAt.toISOString(),
      }
    } catch {
      // abaikan
    }
  }

  const nextMeta: RefundExecutionMeta = {
    proofUrl:
      input.proofUrl !== undefined ? input.proofUrl : current.proofUrl,
    adminNote:
      input.adminNote !== undefined && input.adminNote !== ""
        ? input.adminNote
        : current.adminNote,
    updatedAt: new Date().toISOString(),
  }

  await prisma.systemSetting.upsert({
    where: { key },
    update: { value: JSON.stringify(nextMeta) },
    create: { key, value: JSON.stringify(nextMeta) },
  })

  return nextMeta
}
