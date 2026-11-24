import type { Metadata } from "next"
import prisma from "@/lib/prisma"
import { ensureLegacyKostMigrated } from "@/src/lib/kost-context"
import { ensureAllKostSubscriptions, SUBSCRIPTION_FEATURES } from "@/src/lib/subscription"
import { ensureDefaultKostListings } from "@/src/lib/listing-seed"
import { isListingRoomAvailable } from "@/src/lib/listing"
import { getPublicNavbarSession } from "@/src/lib/public-session"
import { LandingNavbar } from "@/components/landing/LandingNavbar"
import { KostMarketplace, KostDirectoryItem } from "@/components/landing/KostMarketplace"
import { LandingFooter } from "@/components/landing/LandingFooter"

export const metadata: Metadata = {
  title: "NgekostHub Palembang — Cari, Booking & Sewa Kos di Kota Palembang",
  description:
    "Platform pencarian dan manajemen kos khusus Kota Palembang. Cari kos putri, putra, dan campur di 18 kecamatan Palembang dengan fasilitas terverifikasi dan booking online.",
}

export const dynamic = "force-dynamic"

export default async function HomePage() {
  await ensureLegacyKostMigrated()
  await ensureAllKostSubscriptions()
  await ensureDefaultKostListings()

  // Ambil seluruh iklan promosi kamar (KostListing) yang berstatus ACTIVE (Tayang)
  // dan kamarnya masih tersedia (KOSONG). Jika kamar sudah direservasi / terisi,
  // iklan otomatis disembunyikan dan akan tampil kembali apabila kamar KOSONG lagi.
  const [activeListings, session] = await Promise.all([
    prisma.kostListing.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { room: { status: "KOSONG" } },
          {
            roomId: null,
            kost: {
              rooms: {
                some: { status: "KOSONG" },
              },
            },
          },
        ],
        kost: {
          isActive: true,
          owner: {
            role: { not: "SUPER_ADMIN" },
          },
          subscription: {
            status: { in: ["ACTIVE", "TRIAL"] },
          },
        },
      },
      include: {
        room: {
          select: {
            id: true,
            number: true,
            floor: true,
            price: true,
            status: true,
            size: true,
            description: true,
            photos: true,
            facilities: {
              select: { id: true, name: true, icon: true },
            },
          },
        },
        kost: {
          include: {
            owner: { select: { name: true } },
            subscription: { include: { plan: true } },
            rooms: {
              select: { id: true, status: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    getPublicNavbarSession(),
  ])

  // Urutkan prioritas: Paket Pro -> Paket Basic -> Paket Gratis
  const getPlanWeight = (planName?: string) => {
    if (planName === "Pro") return 3
    if (planName === "Basic") return 2
    return 1
  }

  const sortedListings = [...activeListings].sort(
    (a, b) =>
      getPlanWeight(b.kost.subscription?.plan?.name) -
      getPlanWeight(a.kost.subscription?.plan?.name)
  )

  const formattedKosts: KostDirectoryItem[] = sortedListings.map((listing) => {
    const k = listing.kost
    const planName = k.subscription?.plan?.name || "Gratis"
    const hasCustomWebsite = Boolean(
      k.subscription?.plan?.enabledFeatures?.includes(
        SUBSCRIPTION_FEATURES.PUBLIC_LISTING
      )
    )

    const isRoomAvailable = isListingRoomAvailable(listing)

    const allFacilities = Array.from(
      new Set([
        ...(listing.roomFacilities || []),
        ...(listing.bathroomFacilities || []),
        ...(listing.sharedFacilities || []),
        ...(listing.parkingFacilities || []),
      ])
    )

    const photos =
      listing.photos && listing.photos.length > 0
        ? listing.photos
        : k.photos && k.photos.length > 0
        ? k.photos
        : listing.room?.photos || []

    return {
      id: listing.id,
      kostId: k.id,
      name: k.name,
      slug: k.slug,
      type: k.type,
      city: k.city,
      district: listing.district || null,
      address: k.address,
      phone: k.phone,
      description: listing.description || k.description,
      ownerName: k.owner.name,
      coverPhoto: photos[0] || null,
      photosCount: photos.length,
      totalRooms: k.rooms.length,
      availableRooms: isRoomAvailable ? 1 : 0,
      minPrice: listing.pricePerMonth,
      facilities: allFacilities,
      rules: listing.rules || [],
      electricityIncluded: listing.electricityIncluded,
      roomSize: listing.roomSize || listing.room?.size || "3x4",
      roomType: listing.roomType || (listing.room ? `Tipe Kamar ${listing.room.number}` : null),
      viewCount: listing.viewCount,
      planName,
      hasCustomWebsite,
      primaryListingId: listing.id,
      listingTitle: listing.title,
      promotedRoom: listing.room
        ? {
            id: listing.room.id,
            number: listing.room.number,
            floor: listing.room.floor,
            price: listing.room.price,
            status: listing.room.status,
            size: listing.room.size,
            description: listing.room.description,
            photos: listing.room.photos || [],
            facilities: listing.room.facilities || [],
          }
        : null,
    }
  })

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900 dark:selection:bg-emerald-900/60 dark:selection:text-emerald-100">
      <LandingNavbar session={session} />

      <main className="flex-1">
        <KostMarketplace kosts={formattedKosts} session={session} />
      </main>

      <LandingFooter />
    </div>
  )
}
