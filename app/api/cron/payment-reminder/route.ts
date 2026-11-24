import { NextResponse } from "next/server"
import { processPaymentReminders } from "@/src/lib/reminder-service"

export const dynamic = "force-dynamic"

function isAuthorizedCronRequest(request: Request) {
  const cronSecret = process.env.CRON_SECRET

  // Tetap kompatibel dengan setup lama selama CRON_SECRET belum dibuat.
  if (!cronSecret) {
    return true
  }

  const authorization = request.headers.get("authorization")
  const providedSecret = request.headers.get("x-cron-secret")
  return authorization === "Bearer " + cronSecret || providedSecret === cronSecret
}

// Dipanggil otomatis oleh Cron (Vercel Cron, cron-job.org, atau Webhook)
export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized cron request" }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const force = searchParams.get("force") === "true"

    const result = await processPaymentReminders({ force })
    return NextResponse.json(result)
  } catch (err: unknown) {
    console.error("Gagal menjalankan cron reminder:", err)
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}

// Dipanggil secara manual oleh trigger eksternal / admin
export async function POST(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized cron request" }, { status: 401 })
  }

  try {
    let force = true
    try {
      const body = await request.json()
      if (body && typeof body.force === "boolean") {
        force = body.force
      }
    } catch {
      // Body kosong, default force = true
    }

    const result = await processPaymentReminders({ force })
    return NextResponse.json(result)
  } catch (err: unknown) {
    console.error("Gagal menjalankan trigger manual reminder:", err)
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}
