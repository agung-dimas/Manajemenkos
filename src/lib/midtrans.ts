import crypto from "crypto"

/**
 * Layanan Integrasi Payment Gateway Midtrans (Snap API & Core API Status Verification)
 * Dokumentasi: https://docs.midtrans.com/reference/snap-api
 */

export interface MidtransCustomerDetails {
  first_name: string
  email?: string
  phone?: string
}

export interface MidtransItemDetail {
  id: string
  name: string
  price: number
  quantity: number
}

export interface CreateMidtransSnapParams {
  orderId: string
  amount: number
  customer?: MidtransCustomerDetails
  items?: MidtransItemDetail[]
}

export interface CreateMidtransSnapResult {
  success: boolean
  token?: string
  redirectUrl?: string
  orderId?: string
  clientKey?: string
  isProduction?: boolean
  isSimulation?: boolean
  error?: string
}

export function getMidtransConfig() {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || "").trim()
  const clientKey = (
    process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ||
    process.env.MIDTRANS_CLIENT_KEY ||
    ""
  ).trim()
  const isProduction =
    process.env.MIDTRANS_IS_PRODUCTION === "true" ||
    (!serverKey.startsWith("SB-Mid-") && Boolean(serverKey) && process.env.MIDTRANS_IS_PRODUCTION === "1")

  const snapApiUrl = isProduction
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions"

  const coreApiBaseUrl = isProduction
    ? "https://api.midtrans.com/v2"
    : "https://api.sandbox.midtrans.com/v2"

  const snapJsUrl = isProduction
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js"

  return {
    serverKey,
    clientKey,
    isProduction,
    snapApiUrl,
    coreApiBaseUrl,
    snapJsUrl,
    isConfigured: Boolean(serverKey),
  }
}

/**
 * Membuat transaksi Midtrans Snap (menghasilkan snap token & redirect_url)
 */
export async function createMidtransSnapTransaction({
  orderId,
  amount,
  customer,
  items,
}: CreateMidtransSnapParams): Promise<CreateMidtransSnapResult> {
  const config = getMidtransConfig()
  const grossAmount = Math.round(amount)

  // Jika MIDTRANS_SERVER_KEY belum diisi di .env, jalankan mode simulasi interaktif
  if (!config.isConfigured) {
    console.log(`\n--- [MIDTRANS SNAP SIMULASI] ---`)
    console.log(`Order ID : ${orderId}`)
    console.log(`Nominal  : Rp ${grossAmount.toLocaleString("id-ID")}`)
    console.log(
      `Keterangan: Berjalan dalam mode simulasi karena MIDTRANS_SERVER_KEY belum diisi di .env`
    )
    console.log(`--------------------------------\n`)

    return {
      success: true,
      token: `SIM-MIDTRANS-${Date.now()}`,
      orderId,
      isSimulation: true,
      isProduction: false,
    }
  }

  try {
    const authString = Buffer.from(`${config.serverKey}:`).toString("base64")
    const safeOrderId = orderId.substring(0, 48)

    const payload: Record<string, any> = {
      transaction_details: {
        order_id: safeOrderId,
        gross_amount: grossAmount,
      },
      credit_card: {
        secure: true,
      },
    }

    if (customer) {
      payload.customer_details = {
        first_name: customer.first_name,
        ...(customer.email ? { email: customer.email } : {}),
        ...(customer.phone ? { phone: customer.phone } : {}),
      }
    }

    if (items && items.length > 0) {
      payload.item_details = items.map((item) => ({
        id: item.id.substring(0, 48),
        name: item.name.substring(0, 48),
        price: Math.round(item.price),
        quantity: item.quantity,
      }))
    }

    const response = await fetch(config.snapApiUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authString}`,
      },
      body: JSON.stringify(payload),
    })

    const result = await response.json()

    if (response.ok && (result.token || result.redirect_url)) {
      return {
        success: true,
        token: result.token,
        redirectUrl: result.redirect_url,
        orderId,
        clientKey: config.clientKey,
        isProduction: config.isProduction,
        isSimulation: false,
      }
    }

    console.error("[MIDTRANS SNAP ERROR] Gagal membuat transaksi:", result)
    const errMsg = Array.isArray(result.error_messages)
      ? result.error_messages.join(", ")
      : result.message || "Gagal membuat transaksi Midtrans Snap."

    return {
      success: false,
      error: errMsg,
    }
  } catch (err: any) {
    console.error("[MIDTRANS SNAP EXCEPTION]:", err)
    return {
      success: false,
      error: err.message || "Gagal menghubungi server Midtrans.",
    }
  }
}

/**
 * Memeriksa status transaksi langsung ke Midtrans Core API v2
 */
export async function checkMidtransTransactionStatus(orderId: string) {
  const config = getMidtransConfig()
  if (!config.isConfigured) {
    return {
      success: true,
      isSettled: true,
      status: "settlement",
      paymentType: "midtrans_simulation",
    }
  }

  try {
    const authString = Buffer.from(`${config.serverKey}:`).toString("base64")
    const res = await fetch(
      `${config.coreApiBaseUrl}/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${authString}`,
        },
        cache: "no-store",
      }
    )

    const data = await res.json()
    const txStatus = data.transaction_status
    const fraudStatus = data.fraud_status
    const isSettled =
      txStatus === "settlement" ||
      (txStatus === "capture" && (!fraudStatus || fraudStatus === "accept"))

    return {
      success: res.ok,
      isSettled,
      status: txStatus || "unknown",
      paymentType: data.payment_type || "midtrans",
      raw: data,
    }
  } catch (err: any) {
    console.error("[checkMidtransTransactionStatus] Error:", err)
    return {
      success: false,
      isSettled: false,
      status: "error",
      paymentType: "midtrans",
    }
  }
}

/**
 * Verifikasi Signature Key Webhook Midtrans:
 * SHA512(order_id + status_code + gross_amount + ServerKey)
 */
export function verifyMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  incomingSignature: string
): boolean {
  const config = getMidtransConfig()
  if (!config.serverKey) return true

  const raw = `${orderId}${statusCode}${grossAmount}${config.serverKey}`
  const expected = crypto.createHash("sha512").update(raw).digest("hex")
  return expected.toLowerCase() === (incomingSignature || "").toLowerCase()
}
