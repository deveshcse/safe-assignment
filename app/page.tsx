import { UsageDashboard } from "@/components/dashboard/usage-dashboard"
import { getUsagePayload } from "@/lib/usage-data"

export default async function Page() {
  const initialData = await getUsagePayload({})

  return <UsageDashboard initialData={initialData} />
}
