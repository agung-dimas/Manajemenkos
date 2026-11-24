import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/src/components/theme-provider"
import prisma from "@/lib/prisma"

import { Suspense } from "react"
import { NavigationProgressBar } from "@/components/layout/NavigationProgressBar"

const inter = Inter({ subsets: ["latin"] })

export async function generateMetadata(): Promise<Metadata> {
  let platformName = "NgekostHub Palembang"
  try {
    const setting = await prisma.platformSetting.findUnique({
      where: { id: "platform" },
      select: { platformName: true },
    })
    if (setting?.platformName?.trim()) {
      platformName = setting.platformName.trim()
    }
  } catch {
    // Gunakan fallback nama platform saat build statis / offline
  }

  return {
    title: `${platformName} - Platform Cari & Kelola Kost Kota Palembang`,
    description:
      "Platform pencarian, reservasi, dan manajemen kos terpadu khusus wilayah Kota Palembang.",
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var clean=function(root){var els=(root||document).querySelectorAll?root.querySelectorAll('[bis_skin_checked],[bis_register]'):[];for(var i=0;i<els.length;i++){els[i].removeAttribute('bis_skin_checked');els[i].removeAttribute('bis_register');}if(document.body){var attrs=document.body.attributes;for(var j=attrs.length-1;j>=0;j--){var n=attrs[j].name;if(n.indexOf('bis_')===0||n.indexOf('__processed_')===0){document.body.removeAttribute(n);}}}};clean(document);var obs=new MutationObserver(function(muts){for(var i=0;i<muts.length;i++){var m=muts[i];if(m.type==='attributes'&&m.target&&m.attributeName&&(m.attributeName.indexOf('bis_')===0||m.attributeName.indexOf('__processed_')===0)){m.target.removeAttribute(m.attributeName);}else if(m.type==='childList'){clean(m.target);}}});obs.observe(document.documentElement,{attributes:true,childList:true,subtree:true});setTimeout(function(){obs.disconnect();},5000);}catch(e){}})();`,
          }}
        />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Suspense fallback={null}>
            <NavigationProgressBar />
          </Suspense>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
