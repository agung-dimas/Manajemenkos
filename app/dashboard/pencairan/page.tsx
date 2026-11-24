import { getKostWalletSummary } from "@/src/repositories/pencairan.repo"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Wallet, ArrowDownLeft, CheckCircle2, Clock, Building2, CreditCard } from "lucide-react"
import { WithdrawalClient } from "./WithdrawalClient"

export const dynamic = "force-dynamic"

export default async function PencairanPage() {
  const summary = await getKostWalletSummary()

  if (!summary) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Sesi tidak ditemukan. Silakan masuk kembali.
      </div>
    )
  }

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0)

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30">
            Dompet Pembayaran Online
          </Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Dompet Saldo &amp; Pencairan Dana</h1>
        <p className="text-muted-foreground">
          Pembayaran online penghuni <strong>{summary.kost.name}</strong> masuk otomatis ke dompet ini (<strong>gratis admin untuk penghuni</strong>). Untuk reservasi kamar baru, dana akan masuk ke <strong>Saldo Siap Ditarik</strong> secara otomatis pada <strong>H+1 setelah tanggal mulai kos</strong> (jika tidak ada pembatalan), dengan fee tarik saldo ringan{" "}
          <strong>
            {summary.withdrawalFeeConfig.feePercent}%
            {summary.withdrawalFeeConfig.maxFeeCap > 0
              ? ` (maks. ${formatRupiah(summary.withdrawalFeeConfig.maxFeeCap)})`
              : ""}
          </strong>.
        </p>
      </div>

      {/* 4 Kartu Ringkasan Saldo */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Saldo Siap Ditarik</CardTitle>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatRupiah(summary.availableBalance)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Dapat langsung ditarik ke rekening {summary.kost.bankName || "Bank Anda"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Saldo Menunggu Penyewa Masuk</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {formatRupiah(summary.waitingCheckInBalance || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.waitingCheckInCount || 0} reservasi • Otomatis bisa ditarik H+1 masuk kos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sedang Diproses Transfer</CardTitle>
            <ArrowDownLeft className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatRupiah(summary.totalPendingWithdrawal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Pengajuan tarik saldo sedang ditransfer ke rekening Anda
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sudah Ditarik</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatRupiah(summary.totalWithdrawn)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total bersih masuk saldo: {formatRupiah(summary.totalGatewayIncome)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Form Pengajuan & Riwayat Pencairan */}
      <WithdrawalClient
        availableBalance={summary.availableBalance}
        withdrawalFeeConfig={summary.withdrawalFeeConfig}
        defaultBankName={summary.kost.bankName || "Bank Central Asia (BCA)"}
        defaultAccountNumber={summary.kost.accountNumber || ""}
        defaultAccountHolder={summary.kost.accountHolder || summary.ownerName.toUpperCase()}
        withdrawals={summary.withdrawals}
        allPlatformWithdrawals={summary.allPlatformWithdrawals}
        isSuperAdmin={summary.isSuperAdmin}
      />

      {/* Rincian Transaksi Penghuni yang Masuk ke Dompet Kost */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="h-5 w-5 text-primary" />
            Rincian Pembayaran Penghuni Masuk ke Dompet ({summary.kost.name})
          </CardTitle>
          <CardDescription>
            Tagihan bulanan rutin langsung masuk ke Saldo Siap Ditarik, reservasi baru otomatis masuk pada H+1 setelah tanggal mulai kos, dan kompensasi penalti uang jaminan masuk otomatis bila ada pembatalan reservasi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {summary.gatewayPayments.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Belum ada transaksi pembayaran non-tunai/online yang tercatat.
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {summary.gatewayPayments.map((p: any) => {
                const effectivePaid = p.status === "SEBAGIAN" && p.paidAmount > 0 ? p.paidAmount : p.amount
                const guaranteeAmt = p.guaranteeAmount || 0
                const grossPaid =
                  p.refundStatus === "APPROVED"
                    ? Math.max(0, effectivePaid - (p.refundAmount || 0))
                    : Math.max(0, effectivePaid - guaranteeAmt)
                const promoFee = p.refundStatus === "APPROVED" ? 0 : p.platformFee || 0
                const netPaid = Math.max(0, grossPaid - promoFee)
                const isReleased = p.fundStatus?.isReleased ?? true
                const statusCode = p.fundStatus?.statusCode

                // Kondisi A: Reservasi Dibatalkan & Refund Selesai -> Kompensasi Penalti Jaminan
                if (p.refundStatus === "APPROVED") {
                  const effectiveGuarantee = guaranteeAmt > 0 ? guaranteeAmt : 100_000
                  const penaltyPercent =
                    effectiveGuarantee > 0
                      ? Math.min(100, Math.round((netPaid / effectiveGuarantee) * 100))
                      : 0
                  const refundedAmt = p.refundAmount || 0
                  const rentPortion = Math.max(0, effectivePaid - effectiveGuarantee)
                  const displayDate = p.refundProcessedAt || p.paymentDate

                  return (
                    <div
                      key={p.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-sm"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div>
                          <span className="font-semibold text-foreground">{p.tenant.name}</span>{" "}
                          <span className="text-muted-foreground">
                            (Kamar {p.roomNumber || p.tenant.room?.number || "-"})
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
                          <span>Periode: {p.periodLabel || `${p.month}/${p.year}`}</span>
                          <span>•</span>
                          <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                            {p.method || "Midtrans (Online)"}
                          </Badge>
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/30 text-[10px] py-0 px-1.5">
                            Penalti Pembatalan Reservasi ({penaltyPercent}% Uang Jaminan)
                          </Badge>
                          <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] py-0 px-1.5">
                            Masuk Saldo Siap Ditarik (Kompensasi Batal)
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground rounded-lg border border-amber-200/70 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20 px-2.5 py-1.5 leading-relaxed">
                          <strong>Asal dana:</strong> Kompensasi potongan penalti pembatalan dari Uang Jaminan{" "}
                          {formatRupiah(effectiveGuarantee)} (biaya sewa/DP {formatRupiah(rentPortion)} dikembalikan 100% ke penyewa). Rincian: Bayar Awal {formatRupiah(effectivePaid)} − Refund Penyewa {formatRupiah(refundedAmt)} ={" "}
                          <strong>+{formatRupiah(netPaid)}</strong> (bebas komisi promosi 5%).
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0 space-y-0.5">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                          +{formatRupiah(netPaid)}
                        </span>
                        <div className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          Kompensasi Penalti Batal
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Bayar: {formatRupiah(effectivePaid)} • Refund: -{formatRupiah(refundedAmt)}
                        </div>
                        {displayDate && (
                          <div className="text-[11px] text-muted-foreground">
                            {new Date(displayDate).toLocaleDateString("id-ID")}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                }

                // Kondisi B: Pengajuan Pembatalan & Refund Sedang Diproses Super Admin
                if (p.refundStatus === "REQUESTED") {
                  const estRefund = p.refundAmount || 0
                  const estPenalty = Math.max(0, effectivePaid - estRefund)

                  return (
                    <div
                      key={p.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-sm"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div>
                          <span className="font-semibold text-foreground">{p.tenant.name}</span>{" "}
                          <span className="text-muted-foreground">
                            (Kamar {p.roomNumber || p.tenant.room?.number || "-"})
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
                          <span>Periode: {p.periodLabel || `${p.month}/${p.year}`}</span>
                          <span>•</span>
                          <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                            {p.method || "Midtrans (Online)"}
                          </Badge>
                          <Badge className="bg-rose-600 text-white text-[10px] py-0 px-1.5">
                            Pengajuan Batal &amp; Refund (Diproses Super Admin)
                          </Badge>
                          <Badge className="bg-amber-500 text-white text-[10px] py-0 px-1.5">
                            Dana Tertahan Sementara
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground rounded-lg border border-rose-200/70 bg-rose-50/50 dark:border-rose-900/50 dark:bg-rose-950/20 px-2.5 py-1.5 leading-relaxed">
                          Calon penyewa mengajukan pembatalan reservasi. Estimasi refund ke penyewa{" "}
                          <strong>{formatRupiah(estRefund)}</strong>, estimasi kompensasi penalti uang jaminan yang akan masuk ke dompet Anda{" "}
                          <strong>{formatRupiah(estPenalty)}</strong> setelah diverifikasi Super Admin.
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0 space-y-0.5">
                        <span className="font-bold text-amber-600 dark:text-amber-400 block">
                          +{formatRupiah(estPenalty)}
                        </span>
                        <div className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          Est. Penalti Batal (Tertahan)
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Bayar: {formatRupiah(effectivePaid)} • Est. Refund: -{formatRupiah(estRefund)}
                        </div>
                        {p.paymentDate && (
                          <div className="text-[11px] text-muted-foreground">
                            {new Date(p.paymentDate).toLocaleDateString("id-ID")}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                }

                // Kondisi C: Pembayaran Normal (Sewa Rutin / Reservasi Aktif)
                return (
                  <div
                    key={p.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-foreground">{p.tenant.name}</span>{" "}
                      <span className="text-muted-foreground">
                        (Kamar {p.roomNumber || p.tenant.room?.number || "-"})
                      </span>
                      <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>Periode: {p.periodLabel || `${p.month}/${p.year}`}</span>
                        <span>•</span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          {p.method || "Midtrans (Online)"}
                        </Badge>
                        {p.isPromotionBooking && (
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/30 text-[10px] py-0 px-1.5">
                            Hasil Promosi (Fee 5%: -{formatRupiah(promoFee)})
                          </Badge>
                        )}
                        {guaranteeAmt > 0 && (
                          <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300">
                            Deposit Jaminan: {formatRupiah(guaranteeAmt)}
                          </Badge>
                        )}
                        {statusCode === "WAITING_CHECKIN_PLUS_1" ? (
                          <Badge className="bg-amber-500 text-white text-[10px] py-0 px-1.5">
                            Menunggu Penyewa Masuk (Bisa ditarik H+1: {p.fundStatus.releaseDateStr})
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] py-0 px-1.5">
                            Sudah Masuk Saldo Siap Ditarik
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={
                          isReleased
                            ? "font-bold text-emerald-600 dark:text-emerald-400"
                            : "font-bold text-amber-600 dark:text-amber-400"
                        }
                      >
                        +{formatRupiah(netPaid)}
                      </span>
                      {(promoFee > 0 || guaranteeAmt > 0) && (
                        <div className="text-[10px] text-muted-foreground">
                          Bayar Penyewa: {formatRupiah(effectivePaid)}
                        </div>
                      )}
                      {p.paymentDate && (
                        <div className="text-[11px] text-muted-foreground">
                          {new Date(p.paymentDate).toLocaleDateString("id-ID")}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

