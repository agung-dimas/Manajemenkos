import Link from "next/link"
import prisma from "@/lib/prisma"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getListingQuotaInfo } from "@/src/actions/promosi.action"
import { ensureDefaultKostListings } from "@/src/lib/listing-seed"
import {
  formatRupiah,
  isListingRoomAvailable,
  LISTING_STATUS_LABEL,
} from "@/src/lib/listing"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  Megaphone,
  Eye,
  MessageCircle,
  Clock,
  CheckCircle2,
  XCircle,
  FileEdit,
  ImageIcon,
  ClipboardList,
  ShieldCheck,
  Rocket,
  PauseCircle,
} from "lucide-react"
import { ListingRowActions } from "@/src/components/promosi/listing-row-actions"
import { NewListingButton } from "@/src/components/promosi/new-listing-button"

export const dynamic = "force-dynamic"

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
  INACTIVE: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800",
}

export default async function PromosiPage() {
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost?.kost) return null

  await ensureDefaultKostListings()

  const [listings, quotaInfo] = await Promise.all([
    prisma.kostListing.findMany({
      where: { kostId: userWithKost.kost.id },
      include: {
        room: { select: { id: true, number: true, status: true } },
        kost: {
          select: {
            rooms: { select: { status: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    getListingQuotaInfo(),
  ])

  const totalViews = listings.reduce((acc, l) => acc + l.viewCount, 0)
  const totalInquiries = listings.reduce((acc, l) => acc + l.inquiryCount, 0)

  const autoPausedListings = listings.filter(
    (l) => l.status === "ACTIVE" && !isListingRoomAvailable(l)
  )
  const manageableListings = listings.filter(
    (l) => !(l.status === "ACTIVE" && !isListingRoomAvailable(l))
  )
  const liveActiveCount = listings.filter(
    (l) => l.status === "ACTIVE" && isListingRoomAvailable(l)
  ).length

  const quotaLabel = quotaInfo ? (quotaInfo.quota >= 999 ? "Tanpa Batas" : `${quotaInfo.used}/${quotaInfo.quota}`) : "-"

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold tracking-tight">Promosi Iklan Kost</h1>
            {quotaInfo && (
              <Badge variant="outline" className="text-xs font-semibold">
                Kuota Iklan: {quotaLabel} (Paket {quotaInfo.planName})
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground">
            Pasang iklan kamar kost kosong Anda di halaman depan NgekostHub. Iklan otomatis disembunyikan saat kamar direservasi/terisi, dan otomatis tampil lagi jika batal atau kosong kembali.
          </p>
        </div>
        <NewListingButton
          canSubmit={Boolean(quotaInfo?.canSubmit)}
          planName={quotaInfo?.planName || "Gratis"}
        />
      </div>

      {/* Statistik Iklan */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Megaphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">Iklan Tayang Publik</p>
              <p className="text-xl font-bold">{liveActiveCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <PauseCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">Dijeda Otomatis (Terisi)</p>
              <p className="text-xl font-bold">{autoPausedListings.length}</p>
              <p className="text-[10px] text-muted-foreground truncate">
                Otomatis tayang lagi jika batal/kosong
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">Kuota Iklan</p>
              <p className="text-xl font-bold">{quotaLabel}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Eye className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">Total Dilihat</p>
              <p className="text-xl font-bold">{totalViews}</p>
              <p className="text-[10px] text-muted-foreground truncate">
                {totalInquiries} menghubungi pengelola
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {listings.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-8 sm:p-12">
            <div className="max-w-2xl mx-auto text-center space-y-3">
              <div className="h-14 w-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                <Megaphone className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold">Belum Ada Iklan Kost</h2>
              <p className="text-sm text-muted-foreground">
                Ajukan iklan pertama Anda. Setelah diverifikasi tim NgekostHub, iklan langsung tampil di halaman depan
                lengkap dengan foto, fasilitas, harga, dan tombol hubungi pemilik.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-4 mt-8 text-left">
              {[
                { icon: FileEdit, title: "1. Isi Data Kamar", desc: "Judul, tipe, ukuran & deskripsi kamar." },
                { icon: ImageIcon, title: "2. Unggah Foto", desc: "Bangunan, dalam kamar & kamar mandi." },
                { icon: ShieldCheck, title: "3. Verifikasi", desc: "Tim kami cek kelengkapan maks. 1x24 jam." },
                { icon: Rocket, title: "4. Iklan Tayang", desc: "Tampil di halaman depan NgekostHub." },
              ].map((step) => (
                <div key={step.title} className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                  <step.icon className="h-5 w-5 text-emerald-600" />
                  <p className="text-sm font-semibold">{step.title}</p>
                  <p className="text-xs text-muted-foreground">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-center mt-6">
              <NewListingButton
                canSubmit={Boolean(quotaInfo?.canSubmit)}
                planName={quotaInfo?.planName || "Gratis"}
                label="Ajukan Iklan Pertama"
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* Bagian 1: Iklan Tayang Publik, Draft, Pending, Ditolak, & Nonaktif */}
          {manageableListings.length === 0 ? (
            <Card className="border-dashed bg-muted/20">
              <CardContent className="p-6 text-center space-y-2">
                <PauseCircle className="h-8 w-8 mx-auto text-amber-500" />
                <p className="text-sm font-semibold">
                  Semua iklan aktif Anda saat ini sedang dijeda otomatis karena kamarnya sudah disewa/direservasi
                </p>
                <p className="text-xs text-muted-foreground max-w-xl mx-auto">
                  Anda dapat mempromosikan kamar kosong lainnya (selama kuota tersedia), atau menunggu iklan di bawah otomatis tayang kembali jika ada pembatalan reservasi maupun penghuni keluar.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {manageableListings.map((listing) => (
                <Card key={listing.id} className="overflow-hidden shadow-xs">
                  <div className="flex flex-col sm:flex-row">
                    <div className="sm:w-56 h-40 sm:h-auto bg-muted shrink-0 relative">
                      {listing.photos[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={listing.photos[0]} alt={listing.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                          <ImageIcon className="h-8 w-8 opacity-50" />
                        </div>
                      )}
                      <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        {listing.photos.length} foto
                      </span>
                    </div>

                    <div className="flex-1 p-4 sm:p-5 flex flex-col gap-3 min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className={cn("text-[11px] font-semibold gap-1", STATUS_STYLE[listing.status])}>
                              {listing.status === "ACTIVE" && <CheckCircle2 className="h-3 w-3" />}
                              {listing.status === "PENDING" && <Clock className="h-3 w-3" />}
                              {listing.status === "REJECTED" && <XCircle className="h-3 w-3" />}
                              {LISTING_STATUS_LABEL[listing.status]}
                            </Badge>
                            {listing.room && (
                              <span className="text-xs text-muted-foreground">Kamar {listing.room.number}</span>
                            )}
                            {listing.roomType && (
                              <span className="text-xs text-muted-foreground">• {listing.roomType}</span>
                            )}
                          </div>
                          <h3 className="font-bold text-base leading-snug line-clamp-2">{listing.title}</h3>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                            {formatRupiah(listing.pricePerMonth)}
                            <span className="text-xs font-normal text-muted-foreground"> /bulan</span>
                          </p>
                        </div>
                      </div>

                      {listing.status === "REJECTED" && listing.rejectionReason && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                          <strong>Alasan ditolak:</strong> {listing.rejectionReason}
                        </div>
                      )}
                      {listing.status === "PENDING" && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                          Iklan sedang diverifikasi oleh tim NgekostHub (maks. 1x24 jam). Anda akan melihat status &quot;Tayang&quot; setelah disetujui.
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2 border-t border-border/60">
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {listing.viewCount} dilihat</span>
                          <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> {listing.inquiryCount} menghubungi</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {listing.status === "ACTIVE" && (
                            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                              <Link href={`/iklan/${listing.id}`} target="_blank">
                                <Eye className="h-3.5 w-3.5 mr-1" /> Lihat Iklan
                              </Link>
                            </Button>
                          )}
                          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                            <Link href={`/dashboard/promosi/${listing.id}/edit`}>
                              <FileEdit className="h-3.5 w-3.5 mr-1" /> Edit
                            </Link>
                          </Button>
                          <ListingRowActions id={listing.id} status={listing.status} planName={quotaInfo?.planName || "Gratis"} />
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Bagian 2: Iklan Disembunyikan Otomatis Karena Kamar Direservasi / Terisi */}
          {autoPausedListings.length > 0 && (
            <div className="space-y-3 pt-2 border-t">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <PauseCircle className="h-5 w-5 text-amber-500" />
                  Disembunyikan Otomatis — Kamar Direservasi / Terisi ({autoPausedListings.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Iklan di bawah ini otomatis tidak ditampilkan ke pencari kos karena kamarnya sudah ditempati atau sedang direservasi. Jika calon penyewa membatalkan reservasi / minta refund atau penghuni keluar sehingga kamar kembali <strong>KOSONG</strong>, iklan ini akan <strong>otomatis tampil lagi</strong> tanpa perlu dibuat ulang.
                </p>
              </div>

              <div className="grid gap-4">
                {autoPausedListings.map((listing) => {
                  const isMaintenance = listing.room?.status === "MAINTENANCE"
                  return (
                    <Card key={listing.id} className="overflow-hidden shadow-xs border-amber-300/60 dark:border-amber-800/60 bg-amber-50/15 dark:bg-amber-950/10">
                      <div className="flex flex-col sm:flex-row">
                        <div className="sm:w-56 h-40 sm:h-auto bg-muted shrink-0 relative">
                          {listing.photos[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={listing.photos[0]} alt={listing.title} className="h-full w-full object-cover opacity-80" />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                              <ImageIcon className="h-8 w-8 opacity-50" />
                            </div>
                          )}
                          <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            {listing.photos.length} foto
                          </span>
                        </div>

                        <div className="flex-1 p-4 sm:p-5 flex flex-col gap-3 min-w-0">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="text-[11px] font-semibold gap-1 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                                  <PauseCircle className="h-3 w-3" />
                                  {isMaintenance
                                    ? "Dijeda Otomatis • Perawatan"
                                    : "Dijeda Otomatis • Kamar Terisi / Direservasi"}
                                </Badge>
                                {listing.room && (
                                  <span className="text-xs text-muted-foreground">Kamar {listing.room.number}</span>
                                )}
                                {listing.roomType && (
                                  <span className="text-xs text-muted-foreground">• {listing.roomType}</span>
                                )}
                              </div>
                              <h3 className="font-bold text-base leading-snug line-clamp-2">{listing.title}</h3>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                                {formatRupiah(listing.pricePerMonth)}
                                <span className="text-xs font-normal text-muted-foreground"> /bulan</span>
                              </p>
                            </div>
                          </div>

                          <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30 p-2.5 text-xs text-amber-900 dark:text-amber-200">
                            Otomatis tersembunyi dari halaman promosi publik karena status kamar saat ini <strong>{listing.room?.status || "TIDAK TERSEDIA"}</strong>. Iklan akan otomatis tayang kembali begitu status kamar menjadi <strong>KOSONG</strong>.
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2 border-t border-border/60">
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {listing.viewCount} dilihat</span>
                              <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> {listing.inquiryCount} menghubungi</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                                <Link href={`/dashboard/promosi/${listing.id}/edit`}>
                                  <FileEdit className="h-3.5 w-3.5 mr-1" /> Edit
                                </Link>
                              </Button>
                              <ListingRowActions id={listing.id} status={listing.status} planName={quotaInfo?.planName || "Gratis"} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export const metadata = { title: "Promosi Iklan Kost" }
