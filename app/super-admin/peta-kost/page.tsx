// app/super-admin/peta-kost/page.tsx
import { getPalembangMapKosts } from "@/src/lib/palembang-map"
import { MapKostManagerClient } from "./map-kost-manager-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminPetaKostPage() {
  const mapKosts = await getPalembangMapKosts({ activeOnly: false })
  return <MapKostManagerClient initialKosts={mapKosts} />
}
