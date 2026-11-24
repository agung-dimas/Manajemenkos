// app/faq/page.tsx
import type { Metadata } from "next"
import prisma from "@/lib/prisma"
import { getPublicNavbarSession } from "@/src/lib/public-session"
import { LandingNavbar } from "@/components/landing/LandingNavbar"
import { LandingFooter } from "@/components/landing/LandingFooter"
import { FaqClient } from "./faq-client"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Pusat Bantuan & Tanya Jawab (FAQ) - NgekostHub Palembang",
  description:
    "Panduan lengkap pengajuan sewa kamar kos, pembayaran DP 30% atau Lunas, kebijakan refund uang jaminan Rp 100.000, dan pengelolaan kos di Kota Palembang.",
}

export default async function FaqPage() {
  const [session, setting] = await Promise.all([
    getPublicNavbarSession(),
    prisma.platformSetting
      .findUnique({
        where: { id: "platform" },
        select: { platformName: true, supportEmail: true },
      })
      .catch(() => null),
  ])

  const platformName = setting?.platformName?.trim() || "NgekostHub Palembang"
  const supportEmail =
    setting?.supportEmail?.trim() || "support@ngekosthub.id"

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar session={session} />
      <main className="flex-1 pt-24 pb-16 sm:pt-28 sm:pb-24">
        <FaqClient
          platformName={platformName}
          supportEmail={supportEmail}
        />
      </main>
      <LandingFooter />
    </div>
  )
}
