import Link from "next/link"
import { notFound } from "next/navigation"
import { getTenantById } from "@/src/repositories/penghuni.repo"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChevronLeft,
  CreditCard,
  FileText,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User,
} from "lucide-react"
import { format } from "date-fns"
import { id as idLocale } from "date-fns/locale"

interface PenghuniDetailPageProps {
  params: Promise<{ id: string }>
}

const formatDate = (date: Date | null | undefined) =>
  date ? format(new Date(date), "dd MMMM yyyy", { locale: idLocale }) : "-"

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0)

export default async function PenghuniDetailPage({ params }: PenghuniDetailPageProps) {
  const { id } = await params
  const tenant = await getTenantById(id)

  if (!tenant) {
    notFound()
  }

  return (
    <div className="max-w-5xl space-y-6 pb-10">
      <div className="flex flex-col gap-4 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/penghuni">
            <Button variant="outline" size="icon" aria-label="Kembali ke daftar penghuni">
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Detail Penghuni</h1>
            <p className="text-sm text-muted-foreground">Informasi lengkap dan riwayat sewa penghuni.</p>
          </div>
        </div>
        <Link href={`/dashboard/penghuni/edit/${tenant.id}`}>
          <Button className="w-full gap-2 sm:w-auto">
            <Pencil className="h-4 w-4" /> Edit Penghuni
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="h-fit">
          <CardContent className="flex flex-col items-center p-6 text-center">
            {tenant.photo ? (
              <img src={tenant.photo} alt={`Foto ${tenant.name}`} className="mb-4 h-32 w-32 rounded-full object-cover ring-4 ring-muted" />
            ) : (
              <div className="mb-4 flex h-32 w-32 items-center justify-center rounded-full bg-muted ring-4 ring-muted">
                <User className="h-14 w-14 text-muted-foreground" />
              </div>
            )}
            <h2 className="text-xl font-semibold">{tenant.name}</h2>
            <Badge variant={tenant.status === "AKTIF" ? "default" : "secondary"} className="mt-2">
              {tenant.status.replace("_", " ")}
            </Badge>
            <div className="mt-5 w-full space-y-3 text-left text-sm">
              <div className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 text-muted-foreground" /><span>{tenant.phone}</span></div>
              <div className="flex gap-2 break-all"><Mail className="mt-0.5 h-4 w-4 text-muted-foreground" /><span>{tenant.email || "Email belum diisi"}</span></div>
              <div className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" /><span className="whitespace-pre-line">{tenant.address}</span></div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Data Pribadi dan Sewa</CardTitle></CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <Info label="NIK" value={tenant.nik} />
              <Info label="Jenis Kelamin" value={tenant.gender || "-"} />
              <Info label="Kamar" value={tenant.room ? `Kamar ${tenant.room.number}` : "Belum Ada Kamar"} href={tenant.room ? `/dashboard/kamar/${tenant.room.id}` : undefined} />
              <Info label="Tanggal Masuk" value={formatDate(tenant.joinDate)} />
              <Info label="Tanggal Keluar" value={formatDate(tenant.leaveDate)} />
              <Info label="Terakhir Diperbarui" value={formatDate(tenant.updatedAt)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" /> Riwayat Pembayaran</CardTitle></CardHeader>
            <CardContent>
              {tenant.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada riwayat pembayaran.</p>
              ) : (
                <div className="space-y-3">
                  {tenant.payments.map((payment) => (
                    <div key={payment.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium">{payment.periodLabel || `${payment.month}/${payment.year}`}</p>
                        <p className="text-xs text-muted-foreground">{payment.paymentDate ? formatDate(payment.paymentDate) : "Belum dibayar"}{payment.method ? ` • ${payment.method}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold">{formatCurrency(payment.amount)}</span>
                        {payment.refundStatus === "REQUESTED" || payment.refundStatus === "APPROVED" ? (
                          <Badge variant="secondary">DIBATALKAN</Badge>
                        ) : (
                          <Badge variant={payment.status === "LUNAS" ? "default" : "secondary"}>{payment.status.replace("_", " ")}</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {(tenant.ktpPhoto || tenant.photo) && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Dokumen Penghuni</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {tenant.ktpPhoto && <DocumentLink label="Foto KTP" url={tenant.ktpPhoto} />}
                {tenant.photo && <DocumentLink label="Foto Profil" url={tenant.photo} />}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Info({ label, value, href }: { label: string; value: string; href?: string }) {
  const content = href ? <Link href={href} className="font-medium text-primary hover:underline">{value}</Link> : <span className="font-medium">{value}</span>
  return <div><p className="mb-1 text-xs text-muted-foreground">{label}</p>{content}</div>
}

function DocumentLink({ label, url }: { label: string; url: string }) {
  return <a href={url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-lg border"><img src={url} alt={label} className="h-40 w-full object-cover transition-transform group-hover:scale-105" /><p className="p-2 text-sm font-medium">{label}</p></a>
}
