import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { getCurrentUserWithKost } from "@/src/lib/kost-context"
import { getListingQuotaInfo } from "@/src/actions/promosi.action"
import { ListingForm } from "@/src/components/promosi/listing-form"

export const dynamic = "force-dynamic"
export const metadata = { title: "Ajukan Iklan Kost" }

export default async function NewListingPage() {
  const userWithKost = await getCurrentUserWithKost()
  if (!userWithKost?.kost) redirect("/login")

  const quotaInfo = await getListingQuotaInfo()
  if (quotaInfo && !quotaInfo.canSubmit) {
    redirect("/dashboard/promosi")
  }

  const rooms = await prisma.room.findMany({
    where: { kostId: userWithKost.kost.id },
    include: { facilities: { select: { name: true } } },
    orderBy: { number: "asc" },
  })

  const kost = userWithKost.kost

  return (
    <ListingForm
      mode="create"
      planName={quotaInfo?.planName || "Gratis"}
      kost={{ name: kost.name, type: kost.type, city: kost.city, address: kost.address }}
      initial={{ nearbyPlaces: kost.nearbyAccess ? kost.nearbyAccess.split("\n").filter(Boolean) : [] }}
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

