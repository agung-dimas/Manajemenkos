// app/super-admin/subscriptions/page.tsx
import { redirect } from "next/navigation"
import { createClient } from "@/src/lib/supabase/server"
import prisma from "@/lib/prisma"
import { ensureAllKostSubscriptions } from "@/src/lib/subscription"
import { isListingRoomAvailable } from "@/src/lib/listing"
import {
  SubscriptionsManagerClient,
  type AdminSubscriptionRow,
  type AdminListingModerationRow,
} from "./subscriptions-manager-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminSubscriptionsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  })
  if (dbUser?.role !== "SUPER_ADMIN") redirect("/dashboard")

  await ensureAllKostSubscriptions()

  const resolvedParams = searchParams ? await searchParams : {}
  const initialTab =
    resolvedParams?.tab === "listings" ? "listings" : "subscriptions"

  const [plans, subscriptions, listings] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      orderBy: [{ priceMonthly: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        priceMonthly: true,
        maxRooms: true,
        maxLocations: true,
        isActive: true,
      },
    }),
    prisma.kostSubscription.findMany({
      where: {
        kost: {
          owner: { role: { not: "SUPER_ADMIN" } },
        },
      },
      include: {
        plan: true,
        kost: {
          include: {
            owner: {
              select: { id: true, name: true, email: true },
            },
            rooms: {
              select: {
                id: true,
                status: true,
                tenants: {
                  where: { status: "AKTIF" },
                  select: { id: true },
                },
              },
            },
            listings: {
              select: { id: true, status: true },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.kostListing.findMany({
      where: {
        kost: {
          owner: { role: { not: "SUPER_ADMIN" } },
        },
      },
      include: {
        room: {
          select: {
            id: true,
            number: true,
            status: true,
            price: true,
          },
        },
        kost: {
          include: {
            owner: {
              select: { id: true, name: true, email: true },
            },
            subscription: {
              include: {
                plan: { select: { name: true } },
              },
            },
            rooms: {
              select: { id: true, status: true },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ])

  const subscriptionRows: AdminSubscriptionRow[] = subscriptions.map((sub) => {
    const totalRooms = sub.kost.rooms.length
    const occupiedRooms = sub.kost.rooms.filter(
      (r) => r.status === "TERISI"
    ).length
    const emptyRooms = sub.kost.rooms.filter(
      (r) => r.status === "KOSONG"
    ).length
    const activeTenants = sub.kost.rooms.reduce(
      (acc, r) => acc + r.tenants.length,
      0
    )
    const activeListings = sub.kost.listings.filter(
      (l) => l.status === "ACTIVE"
    ).length

    return {
      subscriptionId: sub.id,
      kostId: sub.kost.id,
      kostName: sub.kost.name,
      kostSlug: sub.kost.slug,
      kostType: sub.kost.type,
      kostCity: sub.kost.city,
      kostPhone: sub.kost.phone,
      kostAddress: sub.kost.address,
      isKostActive: sub.kost.isActive,
      ownerName: sub.kost.owner.name,
      ownerEmail: sub.kost.owner.email,
      planId: sub.planId,
      planName: sub.plan.name,
      planPriceMonthly: sub.plan.priceMonthly,
      maxRooms: sub.plan.maxRooms,
      totalRooms,
      occupiedRooms,
      emptyRooms,
      activeTenants,
      activeListings,
      status: sub.status,
      startedAt: sub.startedAt.toISOString(),
      trialEndsAt: sub.trialEndsAt ? sub.trialEndsAt.toISOString() : null,
      currentPeriodEnd: sub.currentPeriodEnd
        ? sub.currentPeriodEnd.toISOString()
        : null,
      updatedAt: sub.updatedAt.toISOString(),
    }
  })

  const listingRows: AdminListingModerationRow[] = listings.map((listing) => {
    const roomAvailable = isListingRoomAvailable(listing)
    const isPubliclyVisible =
      listing.status === "ACTIVE" &&
      listing.kost.isActive &&
      ["ACTIVE", "TRIAL"].includes(listing.kost.subscription?.status || "") &&
      roomAvailable

    return {
      id: listing.id,
      title: listing.title,
      photoUrl: listing.photos[0] || null,
      pricePerMonth: listing.pricePerMonth,
      status: listing.status,
      rejectionReason: listing.rejectionReason,
      viewCount: listing.viewCount,
      inquiryCount: listing.inquiryCount,
      roomNumber: listing.room?.number || null,
      roomStatus: listing.room?.status || null,
      roomAvailable,
      isPubliclyVisible,
      kostId: listing.kost.id,
      kostName: listing.kost.name,
      kostSlug: listing.kost.slug,
      kostCity: listing.kost.city,
      kostType: listing.kost.type,
      isKostActive: listing.kost.isActive,
      ownerName: listing.kost.owner.name,
      ownerEmail: listing.kost.owner.email,
      planName: listing.kost.subscription?.plan.name || "Gratis",
      updatedAt: listing.updatedAt.toISOString(),
    }
  })

  return (
    <SubscriptionsManagerClient
      initialTab={initialTab}
      plans={plans}
      subscriptions={subscriptionRows}
      listings={listingRows}
    />
  )
}
