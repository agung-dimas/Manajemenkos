import { redirect } from "next/navigation"
import { createClient } from "@/src/lib/supabase/server"
import prisma from "@/lib/prisma"
import { getSuperAdminReportsData } from "@/src/repositories/super-admin-reports.repo"
import { ReportsClient } from "./reports-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminReportsPage() {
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

  const reportData = await getSuperAdminReportsData()

  return <ReportsClient data={reportData} />
}
