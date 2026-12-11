import { NextRequest, NextResponse } from "next/server"

import { getUsagePayload } from "@/lib/usage-data"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl

  try {
    const payload = await getUsagePayload({
      service: searchParams.get("service") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      q: searchParams.get("q") ?? undefined,
    })

    return NextResponse.json(payload)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load usage data"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
