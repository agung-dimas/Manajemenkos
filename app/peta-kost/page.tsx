// app/peta-kost/page.tsx
import type { Metadata } from "next"
import { getPublicNavbarSession } from "@/src/lib/public-session"
import { getPalembangMapKosts } from "@/src/lib/palembang-map"
import { LandingNavbar } from "@/components/landing/LandingNavbar"
import { LandingFooter } from "@/components/landing/LandingFooter"
import { PalembangMapClient } from "./palembang-map-client"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Peta Persebaran Kos Palembang - NgekostHub Palembang",
  description:
    "Visualisasi peta interaktif titik lokasi kos di Kota Palembang lengkap dengan harga sewa, jumlah kamar, tipe kos (Putra/Putri/Campur), dan rute Google Maps.",
}

export default async function PetaKostPage() {
  const [session, mapKosts] = await Promise.all([
    getPublicNavbarSession(),
    getPalembangMapKosts({ activeOnly: true }),
  ])

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar session={session} />
      <main className="flex-1 pt-24 pb-16 sm:pt-28 sm:pb-24">
        <PalembangMapClient initialKosts={mapKosts} />
      </main>
      <LandingFooter />
    </div>
  )
}
