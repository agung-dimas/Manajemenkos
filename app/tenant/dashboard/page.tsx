import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import prisma from "@/lib/prisma"
import { verifyTenantSession } from "@/src/lib/tenant-auth"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ExternalLink,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Clock,
  Search,
  Building2,
} from "lucide-react"
import { format } from "date-fns"
import { id } from "date-fns/locale"
import { PayOnlineButton } from "./PayOnlineButton"
import { ManualPaymentForm } from "./ManualPaymentForm"
import { RefundRequestButton } from "./RefundRequestButton"
import { FacilityIcon } from "@/components/kamar/FacilityIcon"
import { getIconForFacility } from "@/src/lib/facilities"

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

export default async function TenantDashboardPage() {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get("tenant_session")

  if (!sessionCookie) redirect("/tenant/login")

  const tenantId = verifyTenantSession(sessionCookie.value)
  if (!tenantId) redirect("/tenant/login")

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: {
      room: {
        include: {
          facilities: true,
          kost: true,
        },
      },
      payments: {
        orderBy: [{ createdAt: "desc" }],
        take: 10,
        include: {
          installments: true,
        },
      },
    },
  })

  if (!tenant) redirect("/tenant/login")

  const { getRefundMetaMap } = await import("@/src/lib/refund-proof")
  const refundMetaMap = await getRefundMetaMap(
    tenant.payments.map((p: any) => p.id)
  )

  const formatRupiah = (amount: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(amount)

  // Jika akun penyewa baru dibuat atau reservasi sebelumnya sudah dibatalkan sehingga belum ada kamar aktif
  if (!tenant.room) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Halo, {tenant.name.split(" ")[0]}
          </h1>
          <p className="text-muted-foreground">
            Akun pencari & penyewa kos Anda sudah aktif. Silakan pilih kamar kos idaman Anda untuk mulai mengajukan sewa.
          </p>
        </div>

        <Card className="p-8 sm:p-10 text-center space-y-4 border-dashed">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
            <Building2 className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold">Anda Belum Memiliki Kamar Kos Aktif</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Temukan kos nyaman di halaman utama, pilih tanggal masuk (reservasi maksimal 1 bulan ke depan), lalu klik <strong>Ajukan Sewa</strong> dengan pilihan Bayar DP 30% atau Lunas 100% + Uang Jaminan Reservasi Rp 100.000 (deposit check-in).
            </p>
          </div>
          <div>
            <Button asChild className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
              <Link href="/">
                <Search className="h-4 w-4" />
                Cari & Booking Kamar Kos Sekarang
              </Link>
            </Button>
          </div>
        </Card>

        {tenant.payments.length > 0 && (
          <Card className="border-primary/10 shadow-sm overflow-hidden">
            <CardHeader className="bg-muted/30 pb-4 border-b">
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                Riwayat Reservasi & Status Pengembalian Dana (Refund)
              </CardTitle>
            </CardHeader>
            <div className="divide-y divide-border/50">
              {tenant.payments.map((payment: any) => {
                const refundMeta = refundMetaMap.get(payment.id)
                return (
                  <div
                    key={payment.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-foreground">
                        Periode:{" "}
                        {payment.periodLabel || `${MONTHS[payment.month - 1]} ${payment.year}`}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Total Awal: {formatRupiah(payment.amount)}
                        {payment.paidAmount > 0
                          ? ` (Dana Masuk: ${formatRupiah(payment.paidAmount)})`
                          : ""}{" "}
                        • Reservasi Dibatalkan (Sisa pelunasan dihapuskan)
                      </p>
                      {payment.refundAmount > 0 && (
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Nominal Refund: {formatRupiah(payment.refundAmount)} (
                          {payment.refundStatus === "APPROVED"
                            ? "Refund Selesai Ditransfer Super Admin"
                            : "Menunggu Verifikasi & Transfer Super Admin"}
                          )
                        </p>
                      )}
                      {refundMeta?.adminNote && (
                        <p className="text-xs text-muted-foreground">
                          Catatan Admin: {refundMeta.adminNote}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col sm:items-end gap-2">
                      <Badge variant="secondary" className="w-fit">
                        {payment.refundStatus === "REQUESTED"
                          ? "DIBATALKAN • MENUNGGU REFUND"
                          : payment.refundStatus === "APPROVED" && payment.refundAmount > 0
                          ? "DIBATALKAN • REFUND SELESAI"
                          : "RESERVASI DIBATALKAN"}
                      </Badge>
                      {refundMeta?.proofUrl && (
                        <a
                          href={refundMeta.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          <span>Lihat Bukti Transfer Refund</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        )}
      </div>
    )
  }

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Filter hanya tagihan aktif (yang belum dibatalkan / diajukan refund)
  // Karena sudah diurutkan createdAt DESC, activePayments[0] adalah reservasi terbaru penyewa
  const activePayments = tenant.payments.filter(
    (p: any) => p.refundStatus !== "REQUESTED" && p.refundStatus !== "APPROVED"
  )

  const currentBill =
    activePayments[0] ||
    tenant.payments.find((p: any) => p.month === currentMonth && p.year === currentYear) ||
    tenant.payments[0]

  const joinDateStr = format(new Date(tenant.joinDate), "dd MMMM yyyy", { locale: id })
  const leaveDateStr = tenant.leaveDate
    ? format(new Date(tenant.leaveDate), "dd MMMM yyyy", { locale: id })
    : "Belum ditentukan"

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          Halo, {tenant.name.split(" ")[0]}
        </h1>
        <p className="text-muted-foreground">
          Selamat datang di portal informasi sewa{" "}
          <strong>{tenant.room.kost?.name || "Kost"}</strong>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Info Kamar */}
        <Card className="border-primary/10 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Informasi Sewa Kamar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Kamar Saat Ini</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-bold">Kamar {tenant.room.number}</span>
                <Badge variant={tenant.status === "AKTIF" ? "default" : "secondary"}>
                  {tenant.status}
                </Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 border-t pt-3">
              <div>
                <p className="text-xs text-muted-foreground">Tanggal Mulai Masuk</p>
                <p className="text-sm font-medium">{joinDateStr}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Rencana Keluar</p>
                <p className="text-sm font-medium">{leaveDateStr}</p>
              </div>
            </div>

            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Fasilitas & Inventaris Kamar
              </p>
              {tenant.room.facilities && tenant.room.facilities.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {tenant.room.facilities.map((f: any) => {
                    const iconName = f.icon || getIconForFacility(f.name)
                    return (
                      <Badge
                        key={f.id}
                        variant="secondary"
                        className="text-xs py-1 px-2.5 font-normal bg-primary/5 text-primary border border-primary/10 flex items-center gap-1.5"
                      >
                        <FacilityIcon name={iconName} className="h-3.5 w-3.5 text-primary" />
                        <span>{f.name}</span>
                      </Badge>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Fasilitas Standar Bawaan Kost
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tagihan Bulan Ini / Status DP & Pelunasan */}
        <Card
          className={`border-2 shadow-sm ${
            currentBill && currentBill.status !== "LUNAS"
              ? "border-red-200 bg-red-50/30 dark:bg-red-950/10"
              : "border-primary/10"
          }`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              {currentBill && currentBill.status === "SEBAGIAN"
                ? "Status DP (30%) & Sisa Pelunasan Sewa"
                : currentBill && currentBill.status !== "LUNAS"
                ? "Tagihan Perlu Dibayar"
                : "Status Tagihan Terkini"}
            </CardTitle>
            <CardDescription>
              {currentBill
                ? currentBill.periodLabel ||
                  `${MONTHS[currentBill.month - 1]} ${currentBill.year}`
                : `${MONTHS[currentMonth - 1]} ${currentYear}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!currentBill ? (
              <div className="flex flex-col items-center justify-center h-24 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-green-500 opacity-50" />
                <p className="text-sm text-muted-foreground">
                  Belum ada tagihan yang diterbitkan untuk bulan ini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">
                      {currentBill.guaranteeAmount > 0
                        ? "Total Sewa + Jaminan Reservasi"
                        : "Total Sewa"}
                    </p>
                    <p className="text-3xl font-bold">{formatRupiah(currentBill.amount)}</p>
                    {currentBill.guaranteeAmount > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Sewa: {formatRupiah(Math.max(0, currentBill.amount - currentBill.guaranteeAmount))}{" "}
                        • Jaminan Check-in: {formatRupiah(currentBill.guaranteeAmount)}
                      </p>
                    )}
                  </div>
                  <Badge
                    variant={
                      currentBill.status === "LUNAS"
                        ? "default"
                        : currentBill.status === "SEBAGIAN"
                        ? "outline"
                        : "destructive"
                    }
                    className="mb-1 text-sm py-1 px-3"
                  >
                    {currentBill.status === "SEBAGIAN"
                      ? "DP MASUK (BELUM LUNAS)"
                      : currentBill.status.replace("_", " ")}
                  </Badge>
                </div>

                {currentBill.paidAmount > 0 && currentBill.status !== "LUNAS" && (
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 space-y-1 text-xs">
                    <div className="flex justify-between items-center font-semibold text-amber-800 dark:text-amber-300">
                      <span>
                        {currentBill.guaranteeAmount > 0
                          ? "DP (30%) + Uang Jaminan Telah Dibayar:"
                          : "Uang Muka (DP) Telah Dibayar:"}
                      </span>
                      <span>{formatRupiah(currentBill.paidAmount)}</span>
                    </div>
                    {currentBill.guaranteeAmount > 0 && (
                      <div className="flex justify-between items-center text-[11px] text-amber-700/90 dark:text-amber-300/90">
                        <span>Rincian: DP Sewa + Deposit Jaminan Check-in</span>
                        <span>
                          {formatRupiah(
                            Math.max(0, currentBill.paidAmount - currentBill.guaranteeAmount)
                          )}{" "}
                          + {formatRupiah(Math.min(currentBill.paidAmount, currentBill.guaranteeAmount))}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center font-bold text-rose-600 dark:text-rose-400 pt-1 border-t border-amber-200/70 dark:border-amber-800/70">
                      <span>Sisa Pelunasan Sewa (Wajib Lunas Saat Masuk):</span>
                      <span>{formatRupiah(currentBill.amount - currentBill.paidAmount)}</span>
                    </div>
                  </div>
                )}

                {currentBill.status === "LUNAS" ? (
                  <div className="space-y-3">
                    <div className="bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-300 p-3 rounded-md text-sm flex items-start gap-2">
                      <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                      <div>
                        <p>Terima kasih! Pembayaran sewa Anda telah lunas sepenuhnya.</p>
                        {currentBill.guaranteeAmount > 0 && (
                          <p className="text-xs mt-1">
                            Termasuk Uang Jaminan Reservasi sebesar{" "}
                            <strong>{formatRupiah(currentBill.guaranteeAmount)}</strong> yang dikembalikan / diperhitungkan sebagai deposit saat check-in.
                          </p>
                        )}
                      </div>
                    </div>
                    {currentBill.paidAmount > 0 && (
                      <RefundRequestButton
                        paymentId={currentBill.id}
                        paidAmount={currentBill.paidAmount}
                        guaranteeAmount={currentBill.guaranteeAmount || 0}
                        joinDate={tenant.joinDate.toISOString()}
                        refundStatus={currentBill.refundStatus}
                        refundAmount={currentBill.refundAmount}
                        refundReason={currentBill.refundReason}
                      />
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <PayOnlineButton
                      paymentId={currentBill.id}
                      amount={currentBill.amount - (currentBill.paidAmount || 0)}
                      monthlyPrice={tenant.room.price}
                      initialMonths={currentBill.durationMonth || 1}
                      allowCustomMonths={(currentBill.paidAmount || 0) === 0}
                      className="w-full h-11 text-sm font-bold"
                    />
                    <ManualPaymentForm
                      paymentId={currentBill.id}
                      hasProof={Boolean(currentBill.proofUrl)}
                    />

                    {currentBill.paidAmount > 0 && (
                      <RefundRequestButton
                        paymentId={currentBill.id}
                        paidAmount={currentBill.paidAmount}
                        guaranteeAmount={currentBill.guaranteeAmount || 0}
                        joinDate={tenant.joinDate.toISOString()}
                        refundStatus={currentBill.refundStatus}
                        refundAmount={currentBill.refundAmount}
                        refundReason={currentBill.refundReason}
                      />
                    )}

                    <div className="bg-amber-100/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 p-3 rounded-md text-xs flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                      <div>
                        <p className="font-semibold">Opsi Pembayaran Transfer Manual:</p>
                        <p className="mt-0.5 text-muted-foreground">
                          Selain pembayaran online instan di atas, Anda juga dapat transfer manual ke rekening resmi{" "}
                          <strong>{tenant.room.kost?.name || "Pengelola Kost"}</strong>
                          {tenant.room.kost?.bankName && tenant.room.kost?.accountNumber
                            ? ` (${tenant.room.kost.bankName} — ${tenant.room.kost.accountNumber} a.n. ${
                                tenant.room.kost.accountHolder || tenant.room.kost.name
                              })`
                            : ""}{" "}
                          lalu unggah bukti transfernya.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Riwayat Pembayaran */}
      <Card className="border-primary/10 shadow-sm overflow-hidden">
        <CardHeader className="bg-muted/30 pb-4 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Riwayat Pembayaran Terakhir
          </CardTitle>
        </CardHeader>
        <div className="divide-y divide-border/50">
          {tenant.payments.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Belum ada riwayat pembayaran yang tercatat.
            </div>
          ) : (
            tenant.payments.map((payment: any) => {
              const refundMeta = refundMetaMap.get(payment.id)
              // Tagihan dianggap dibatalkan/gugur apabila:
              // 1. Sudah diajukan/disetujui refund (REQUESTED / APPROVED), ATAU
              // 2. Masih berstatus SEBAGIAN/BELUM_BAYAR tetapi sudah ada reservasi baru (payment.id !== currentBill?.id)
              const isCancelledOrSuperseded =
                payment.refundStatus === "REQUESTED" ||
                payment.refundStatus === "APPROVED" ||
                (payment.status !== "LUNAS" && currentBill && payment.id !== currentBill.id)

              return (
                <div
                  key={payment.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/10 transition-colors"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">
                      Periode:{" "}
                      {payment.periodLabel || `${MONTHS[payment.month - 1]} ${payment.year}`}
                    </p>
                    {isCancelledOrSuperseded ? (
                      <>
                        <p className="text-sm text-muted-foreground">
                          Total Awal: {formatRupiah(payment.amount)}
                          {payment.paidAmount > 0
                            ? ` (DP Masuk: ${formatRupiah(payment.paidAmount)})`
                            : ""}{" "}
                          •{" "}
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            Reservasi Dibatalkan (Sisa pelunasan dihapuskan)
                          </span>
                        </p>
                        {payment.refundAmount > 0 && (
                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Nominal Refund: {formatRupiah(payment.refundAmount)} (
                            {payment.refundStatus === "APPROVED"
                              ? "Refund Selesai Ditransfer Super Admin"
                              : "Menunggu Verifikasi & Transfer Super Admin"}
                            )
                          </p>
                        )}
                        {refundMeta?.adminNote && (
                          <p className="text-xs text-muted-foreground">
                            Catatan Admin: {refundMeta.adminNote}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Total: {formatRupiah(payment.amount)}
                        {payment.paidAmount > 0 && payment.paidAmount < payment.amount
                          ? ` (Terbayar DP: ${formatRupiah(payment.paidAmount)})`
                          : ""}{" "}
                        • {payment.method || "Transfer"}
                      </p>
                    )}
                    {payment.paymentDate && (
                      <p className="text-xs text-muted-foreground">
                        Tgl Bayar: {format(new Date(payment.paymentDate), "dd MMM yyyy")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end gap-2">
                    {isCancelledOrSuperseded ? (
                      <Badge variant="secondary" className="w-fit">
                        {payment.refundStatus === "REQUESTED"
                          ? "DIBATALKAN • MENUNGGU REFUND"
                          : payment.refundStatus === "APPROVED" && payment.refundAmount > 0
                          ? "DIBATALKAN • REFUND SELESAI"
                          : "RESERVASI DIBATALKAN"}
                      </Badge>
                    ) : (
                      <Badge
                        variant={
                          payment.status === "LUNAS"
                            ? "default"
                            : payment.status === "SEBAGIAN"
                            ? "outline"
                            : payment.status === "BELUM_BAYAR"
                            ? "secondary"
                            : "destructive"
                        }
                        className="w-fit"
                      >
                        {payment.status.replace("_", " ")}
                      </Badge>
                    )}

                    {payment.status !== "LUNAS" && !isCancelledOrSuperseded && (
                      <div className="space-y-2 w-full sm:w-auto">
                        <PayOnlineButton
                          paymentId={payment.id}
                          amount={payment.amount - (payment.paidAmount || 0)}
                          className="h-8 text-xs py-1 px-3 mt-1"
                        />
                        <ManualPaymentForm
                          paymentId={payment.id}
                          hasProof={Boolean(payment.proofUrl)}
                        />
                      </div>
                    )}

                    <div className="flex flex-col sm:items-end gap-1 mt-1">
                      {refundMeta?.proofUrl && (
                        <a
                          href={refundMeta.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline flex items-center gap-1 text-xs"
                        >
                          Lihat Bukti Transfer Refund{" "}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {payment.proofUrl && (
                        <a
                          href={payment.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-green-600 dark:text-green-500 hover:underline flex items-center gap-1 text-xs"
                        >
                          {payment.status === "LUNAS" ? "Kuitansi Lunas" : "Bukti Pembayaran"}{" "}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {payment.installments &&
                        payment.installments.map(
                          (inst: any, idx: number) =>
                            inst.receiptUrl && (
                              <a
                                key={inst.id}
                                href={inst.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-orange-600 dark:text-orange-500 hover:underline flex items-center gap-1 text-xs"
                              >
                                Kuitansi Cicilan {idx + 1} <ExternalLink className="h-3 w-3" />
                              </a>
                            )
                        )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </Card>
    </>
  )
}
