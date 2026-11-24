import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import prisma from "@/lib/prisma"
import { ensureLegacyKostMigrated } from "@/src/lib/kost-context"
import { getKostSubscriptionSummary } from "@/src/lib/subscription"
import { getPublicNavbarSession } from "@/src/lib/public-session"
import { LandingNavbar } from "@/components/landing/LandingNavbar"
import { RoomCatalog } from "@/components/landing/RoomCatalog"
import { ReservationGuide } from "@/components/landing/ReservationGuide"
import { LocationSection } from "@/components/landing/LocationSection"
import { LandingFooter } from "@/components/landing/LandingFooter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  MapPin,
  User,
  Phone,
  ShieldCheck,
  DoorOpen,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Lock,
  Layers,
} from "lucide-react"

export const dynamic = "force-dynamic"

interface KostDetailPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: KostDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const kost = await prisma.kost.findUnique({
    where: { slug },
    select: { name: true, type: true, city: true },
  })
  if (!kost) {
    return { title: "Kost Tidak Ditemukan - NgekostHub Palembang" }
  }
  return {
    title: `${kost.name} - Kost ${kost.type} Kota Palembang`,
  }
}

export default async function KostDetailPage({ params }: KostDetailPageProps) {
  const { slug } = await params
  await ensureLegacyKostMigrated()

  const [kost, session] = await Promise.all([
    prisma.kost.findUnique({
      where: { slug },
      include: {
        owner: {
          select: { name: true, email: true, role: true }
        },
        rooms: {
          include: {
            facilities: {
              select: {
                id: true,
                name: true,
                icon: true,
              },
            },
            tenants: {
              where: { status: "AKTIF" },
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    getPublicNavbarSession(),
  ])

  if (!kost || !kost.isActive || kost.owner.role === "SUPER_ADMIN") {
    notFound()
  }

  const subSummary = await getKostSubscriptionSummary(kost.id)

  // Jika kost masih berada di Paket Gratis (atau langganan Basic/Pro sudah kedaluwarsa),
  // halaman katalog publik /kost/[slug] dikunci hingga pengelola upgrade ke Basic/Pro
  if (!subSummary?.hasPublicListingAccess) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
        <LandingNavbar session={session} />
        <main className="flex-1 flex items-center justify-center px-4 pt-28 pb-16">
          <Card className="max-w-lg w-full p-8 text-center space-y-5 rounded-2xl shadow-lg border-border/80">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Lock className="h-7 w-7" />
            </div>
            <div className="space-y-2">
              <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-300">
                Katalog Publik Belum Diaktifkan
              </Badge>
              <h1 className="text-2xl font-extrabold tracking-tight">
                {kost.name}
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Halaman katalog publik dan iklan pencarian untuk kost ini hanya tersedia pada{" "}
                <strong className="text-foreground">Paket Basic</strong> dan{" "}
                <strong className="text-foreground">Paket Pro</strong>.
              </p>
            </div>
            <div className="rounded-xl bg-muted/50 p-4 text-xs text-muted-foreground text-left space-y-1.5">
              <p className="font-semibold text-foreground">Apakah Anda pengelola kost ini?</p>
              <p>
                Tingkatkan paket langganan Anda ke <strong>Paket Basic</strong> atau{" "}
                <strong>Paket Pro</strong> melalui menu <em>Paket & Langganan</em> di Dashboard agar halaman katalog kost Anda langsung tayang ke publik seperti Mamikos.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link href="/">
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Cari Kost Lainnya
                </Link>
              </Button>
              <Button
                asChild
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Link href="/dashboard/langganan">
                  <Layers className="h-4 w-4 mr-1.5" />
                  Upgrade Paket Kost
                </Link>
              </Button>
            </div>
          </Card>
        </main>
        <LandingFooter />
      </div>
    )
  }

  const activeQuotaRooms = kost.rooms.slice(0, subSummary.effectiveMaxRooms)

  const formattedRooms = activeQuotaRooms.map((r) => ({
    id: r.id,
    number: r.number,
    floor: r.floor,
    price: r.price,
    status: r.status,
    size: r.size,
    description: r.description,
    photos: r.photos || [],
    facilities: r.facilities || [],
  }))

  const totalRooms = formattedRooms.length
  const availableRooms = formattedRooms.filter((r) => r.status === "KOSONG").length
  const minPrice =
    formattedRooms.length > 0
      ? Math.min(...formattedRooms.map((r) => r.price))
      : 0

  const formattedMinPrice =
    minPrice > 0
      ? new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        }).format(minPrice)
      : "Hubungi Pengelola"

  const cleanWa = (kost.phone || "").replace(/[^0-9]/g, "").replace(/^0/, "62")
  const waLink = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    `Halo Pengelola ${kost.name}, saya melihat info kost Anda di platform Cari Kost ID dan ingin menanyakan ketersediaan kamar.`
  )}`

  const rulesList = (kost.rules || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <LandingNavbar kostName={kost.name} isDetailPage session={session} />

      <main className="flex-1 pt-24 pb-16">
        {/* Hero Detail Kost */}
        <section className="border-b border-border/60 bg-gradient-to-b from-emerald-50/40 via-background to-background dark:from-emerald-950/20 dark:via-background dark:to-background pb-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Direktori Semua Kost
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    className={
                      kost.type === "PUTRI"
                        ? "bg-pink-600 text-white hover:bg-pink-700"
                        : kost.type === "PUTRA"
                          ? "bg-blue-600 text-white hover:bg-blue-700"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                    }
                  >
                    Kost {kost.type === "PUTRI" ? "Putri" : kost.type === "PUTRA" ? "Putra" : "Campur"}
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    <MapPin className="h-3 w-3 text-emerald-600" />
                    {kost.city}
                  </Badge>
                  <Badge variant="secondary" className="gap-1 text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    Dikelola oleh {kost.owner.name}
                  </Badge>
                </div>

                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                  {kost.name}
                </h1>

                <p className="text-sm text-muted-foreground flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{kost.address}</span>
                </p>

                {kost.description && (
                  <p className="text-sm sm:text-base text-foreground/90 leading-relaxed pt-2">
                    {kost.description}
                  </p>
                )}

                {rulesList.length > 0 && (
                  <div className="pt-3">
                    <div className="p-4 rounded-2xl bg-card border border-border/80 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <FileText className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Tata Tertib & Ketentuan Hunian</span>
                      </div>
                      <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-muted-foreground">
                        {rulesList.map((rule, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{rule.replace(/^\d+\.\s*/, "")}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Ringkasan Harga & Kontak Cepat */}
              <div className="lg:col-span-4">
                <Card className="p-6 rounded-2xl border-emerald-500/30 shadow-lg space-y-5 bg-card">
                  <div className="flex items-center justify-between border-b border-border/60 pb-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Mulai dari</p>
                      <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formattedMinPrice}
                        {minPrice > 0 && <span className="text-xs font-normal text-muted-foreground"> / bulan</span>}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                        <DoorOpen className="h-3.5 w-3.5" />
                        {availableRooms} / {totalRooms} Kosong
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-emerald-600" />
                        Pengelola Kost
                      </span>
                      <span className="font-semibold text-foreground">{kost.owner.name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-emerald-600" />
                        WhatsApp Resmi
                      </span>
                      <span className="font-mono text-foreground">{kost.phone}</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <a href="#katalog-kamar" className="block">
                      <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl">
                        Pilih Kamar ({availableRooms} Tersedia)
                      </Button>
                    </a>
                    <a href={waLink} target="_blank" rel="noreferrer" className="block">
                      <Button variant="outline" className="w-full rounded-xl gap-2">
                        <Phone className="h-4 w-4 text-emerald-600" />
                        Tanya Pengelola via WhatsApp
                      </Button>
                    </a>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Katalog Kamar Kost Ini */}
        <RoomCatalog rooms={formattedRooms} adminPhone={kost.phone} kostName={kost.name} />

        {/* Panduan Reservasi */}
        <ReservationGuide />

        {/* Lokasi & Kontak */}
        <LocationSection
          adminPhone={kost.phone}
          kostName={kost.name}
          kostAddress={kost.address}
          ownerName={kost.owner.name}
          ownerEmail={kost.owner.email}
          surveyHours={kost.surveyHours || undefined}
          nearbyAccess={kost.nearbyAccess || undefined}
        />
      </main>

      <LandingFooter />
    </div>
  )
}

