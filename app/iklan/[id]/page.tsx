import type { Metadata } from "next"
import { notFound } from "next/navigation"
import prisma from "@/lib/prisma"
import { SUBSCRIPTION_FEATURES } from "@/src/lib/subscription"
import { isListingRoomAvailable } from "@/src/lib/listing"
import { inferPalembangDistrict } from "@/src/lib/palembang-scope"
import { getLoggedInTenantProfile } from "@/src/actions/booking.action"
import { getPublicNavbarSession } from "@/src/lib/public-session"
import { LandingNavbar } from "@/components/landing/LandingNavbar"
import { LandingFooter } from "@/components/landing/LandingFooter"
import {
  MamikosListingDetail,
  MamikosListingDetailData,
  RelatedListingCard,
} from "@/src/components/promosi/mamikos-listing-detail"

export const dynamic = "force-dynamic"

interface IklanDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({
  params,
}: IklanDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const listing = await prisma.kostListing.findUnique({
    where: { id },
    select: {
      title: true,
      district: true,
      kost: { select: { name: true, address: true } },
    },
  })
  if (!listing) {
    return { title: "Iklan Kos Tidak Ditemukan — NgekostHub Palembang" }
  }
  const kec = inferPalembangDistrict(listing.district, listing.kost?.address)
  const locSuffix = kec ? `Kec. ${kec}, Palembang` : "Kota Palembang"
  return {
    title: `${listing.title} (${locSuffix}) — NgekostHub Palembang`,
  }
}

export default async function IklanDetailPage({ params }: IklanDetailPageProps) {
  const { id } = await params

  const [listing, currentTenant, session] = await Promise.all([
    prisma.kostListing.findUnique({
      where: { id },
      include: {
        room: { select: { number: true, status: true } },
        kost: {
          include: {
            owner: { select: { name: true, role: true } },
            subscription: { include: { plan: true } },
            rooms: { select: { status: true } },
          },
        },
      },
    }),
    getLoggedInTenantProfile(),
    getPublicNavbarSession(),
  ])

  if (!listing || !listing.kost || listing.kost.owner.role === "SUPER_ADMIN") {
    notFound()
  }

  // Tambahkan jumlah dilihat (viewCount) secara asinkron
  await prisma.kostListing
    .update({
      where: { id: listing.id },
      data: { viewCount: { increment: 1 } },
    })
    .catch(() => null)

  const planName = listing.kost.subscription?.plan?.name || "Gratis"
  const isSubActive =
    listing.kost.subscription?.status === "ACTIVE" ||
    listing.kost.subscription?.status === "TRIAL"
  const hasCustomWebsite = Boolean(
    isSubActive &&
      listing.kost.subscription?.plan?.enabledFeatures?.includes(
        SUBSCRIPTION_FEATURES.PUBLIC_LISTING
      )
  )

  const isRoomAvailable = isListingRoomAvailable(listing)

  const detailData: MamikosListingDetailData = {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    roomType: listing.roomType,
    roomSize: listing.roomSize,
    availableRooms: isRoomAvailable ? 1 : 0,
    pricePerMonth: listing.pricePerMonth,
    pricePer3Month: listing.pricePer3Month,
    pricePer6Month: listing.pricePer6Month,
    pricePerYear: listing.pricePerYear,
    deposit: listing.deposit,
    minRentMonths: listing.minRentMonths,
    availableFrom: listing.availableFrom ? listing.availableFrom.toISOString() : null,
    electricityIncluded: listing.electricityIncluded,
    photos: listing.photos || [],
    roomFacilities: listing.roomFacilities || [],
    bathroomFacilities: listing.bathroomFacilities || [],
    sharedFacilities: listing.sharedFacilities || [],
    parkingFacilities: listing.parkingFacilities || [],
    rules: listing.rules || [],
    nearbyPlaces: listing.nearbyPlaces || [],
    district: listing.district,
    addressNotes: listing.addressNotes,
    mapQuery: listing.mapQuery,
    latitude: listing.latitude,
    longitude: listing.longitude,
    viewCount: listing.viewCount + 1,
    inquiryCount: listing.inquiryCount,
    updatedAt: listing.updatedAt.toISOString(),
    roomNumber: listing.room?.number || null,
    kost: {
      id: listing.kost.id,
      name: listing.kost.name,
      slug: listing.kost.slug,
      type: listing.kost.type,
      city: listing.kost.city,
      address: listing.kost.address,
      phone: listing.kost.phone,
      surveyHours: listing.kost.surveyHours,
      ownerName: listing.kost.owner.name,
      planName,
      hasCustomWebsite,
    },
  }

  // Ambil rekomendasi iklan lain yang sedang tayang & kamarnya tersedia (KOSONG)
  const otherListings = await prisma.kostListing.findMany({
    where: {
      id: { not: listing.id },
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
        owner: { role: { not: "SUPER_ADMIN" } },
        subscription: { status: { in: ["ACTIVE", "TRIAL"] } },
      },
    },
    include: {
      room: { select: { status: true } },
      kost: {
        include: {
          subscription: { include: { plan: true } },
          rooms: { select: { status: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 4,
  })

  const relatedCards: RelatedListingCard[] = otherListings.map((item) => ({
    id: item.id,
    title: item.title,
    city: item.kost.city,
    address: item.kost.address,
    type: item.kost.type,
    pricePerMonth: item.pricePerMonth,
    availableRooms: isListingRoomAvailable(item) ? 1 : 0,
    coverPhoto: item.photos[0] || item.kost.photos[0] || null,
    facilities: [...item.roomFacilities, ...item.bathroomFacilities],
    planName: item.kost.subscription?.plan?.name || "Gratis",
  }))

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <LandingNavbar session={session} />
      <main className="flex-1">
        <MamikosListingDetail
          listing={detailData}
          relatedListings={relatedCards}
          currentTenant={currentTenant}
        />
      </main>
      <LandingFooter />
    </div>
  )
}
