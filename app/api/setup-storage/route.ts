import { NextResponse } from "next/server"
import { ensureStorageBuckets } from "@/src/lib/storage-setup"

export async function GET() {
  const result = await ensureStorageBuckets()
  if (!result.success) {
    return NextResponse.json({
      success: false,
      error: result.error
    }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    message: "Storage Supabase berhasil dihubungkan dan dikonfigurasi! Bucket 'payments', 'rooms', dan 'tenants' siap digunakan."
  })
}

