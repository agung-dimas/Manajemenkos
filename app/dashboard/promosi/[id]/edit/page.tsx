import { notFound, redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getListingQuotaInfo } from "@/src/actions/promosi.action"
import { ListingForm } from "@/src/components/promosi/listing-form"

export const dynamic = "force-dynamic"
export const metadata = { title: "Edit Iklan Kost" }

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost?.kost) redirect("/login")

  const listing = await prisma.kostListing.findFirst({
    where: { id, kostId: userWithKost.kost.id },
  })
  if (!listing) notFound()

  const [rooms, quotaInfo] = await Promise.all([
    prisma.room.findMany({
      where: { kostId: userWithKost.kost.id },
      include: { facilities: { select: { name: true } } },
      orderBy: { number: "asc" },
    }),
    getListingQuotaInfo(),
  ])

  const kost = userWithKost.kost

  return (
    <ListingForm
      mode="edit"
      listingId={listing.id}
      planName={quotaInfo?.planName || "Gratis"}
      kost={{ name: kost.name, type: kost.type, city: kost.city, address: kost.address }}
      initial={{
        roomId: listing.roomId,
        title: listing.title,
        description: listing.description,
        roomType: listing.roomType || "",
        roomSize: listing.roomSize || "",
        availableRooms: listing.availableRooms,
        pricePerMonth: listing.pricePerMonth,
        pricePer3Month: listing.pricePer3Month,
        pricePer6Month: listing.pricePer6Month,
        pricePerYear: listing.pricePerYear,
        deposit: listing.deposit,
        minRentMonths: listing.minRentMonths,
        availableFrom: listing.availableFrom ? listing.availableFrom.toISOString() : null,
        electricityIncluded: listing.electricityIncluded,
        photos: listing.photos,
        roomFacilities: listing.roomFacilities,
        bathroomFacilities: listing.bathroomFacilities,
        sharedFacilities: listing.sharedFacilities,
        parkingFacilities: listing.parkingFacilities,
        rules: listing.rules,
        nearbyPlaces: listing.nearbyPlaces,
        district: listing.district || "",
        addressNotes: listing.addressNotes || "",
        mapQuery: listing.mapQuery || "",
        latitude: listing.latitude,
        longitude: listing.longitude,
      }}
      rooms={rooms.map((r) => ({
        id: r.id,
        number: r.number,
        floor: r.floor,
        price: r.price,
        size: r.size,
        status: r.status,
        description: r.description,
        photos: r.photos || [],
        facilities: r.facilities.map((f) => f.name),
      }))}
    />
  )
}

