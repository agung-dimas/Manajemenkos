import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  ArrowDown,
  ShieldCheck,
  Wifi,
  CalendarCheck,
  DoorClosed,
  Home
} from "lucide-react"
import { HeroUnitSlider } from "@/components/landing/HeroUnitSlider"

interface LandingHeroProps {
  totalRooms: number
  availableRooms: number
  minPrice: number
}

export function LandingHero({ totalRooms, availableRooms, minPrice }: LandingHeroProps) {
  const formattedMinPrice = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(minPrice)

  return (
    <section className="relative pt-24 pb-12 sm:pb-16 lg:pt-28 lg:pb-20 overflow-hidden bg-radial from-emerald-50/40 via-background to-background dark:from-emerald-950/20 dark:via-background dark:to-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
          
          {/* Left Column: Copy & Value Proposition */}
          <div className="lg:col-span-6 space-y-6">
            {/* Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/70 dark:bg-emerald-950/60 border border-emerald-300/80 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>{availableRooms} Pintu Siap Huni Bulan Ini</span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-[1.15] text-balance">
              Hunian Kost Nyaman & Bersih Sistem 1 Pintu
            </h1>

            {/* Subtext */}
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[54ch]">
              Hitungan sewa per pintu unit mandiri. Setiap 1 pintu mencakup <strong>2 kamar tidur, 1 ruang tengah leluasa, dapur pribadi, dan kamar mandi dalam</strong> dengan denah layout seragam yang nyaman.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a href="#katalog-kamar">
                <Button
                  size="lg"
                  className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm gap-2"
                >
                  <CalendarCheck className="h-4 w-4" />
                  Cek Pintu Tersedia
                </Button>
              </a>

              <a href="#fasilitas">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 px-5 rounded-xl border-border text-foreground hover:bg-muted font-medium gap-2"
                >
                  Lihat Fasilitas Lengkap
                  <ArrowDown className="h-4 w-4 text-muted-foreground" />
                </Button>
              </a>
            </div>

            {/* Live Highlights Strip */}
            <div className="pt-4 border-t border-border/70 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="text-muted-foreground">Ketersediaan</span>
                <p className="font-bold text-foreground text-sm flex items-center gap-1">
                  <span className="text-emerald-600 font-extrabold">{availableRooms}</span> dari {totalRooms} Pintu
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-muted-foreground">Mulai Dari</span>
                <p className="font-bold text-foreground text-sm">
                  {formattedMinPrice}<span className="text-xs font-normal text-muted-foreground">/bln</span>
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-muted-foreground">Format Unit</span>
                <p className="font-bold text-foreground text-sm flex items-center gap-1">
                  <DoorClosed className="h-3.5 w-3.5 text-emerald-600" />
                  1 Pintu (2 Kamar)
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-muted-foreground">Konektivitas</span>
                <p className="font-bold text-foreground text-sm flex items-center gap-1">
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                  Free WiFi Cepat
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Real Unit Slider */}
          <div className="lg:col-span-6 relative">
            <HeroUnitSlider />
          </div>

        </div>
      </div>
    </section>
  )
}

