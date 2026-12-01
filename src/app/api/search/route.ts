import { searchTrips, type SearchInput } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const amenities = url.searchParams.get("amenities");
  const input: SearchInput = {
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    date: url.searchParams.get("date") ?? undefined,
    passengers: Number(url.searchParams.get("passengers") ?? 1) || 1,
    sort: (url.searchParams.get("sort") as SearchInput["sort"]) ?? "horaire",
    minSafety: url.searchParams.get("minSafety") ? Number(url.searchParams.get("minSafety")) : undefined,
    certifiedOnly: url.searchParams.get("certifiedOnly") === "1",
    amenities: amenities ? amenities.split(",").filter(Boolean) : undefined,
  };
  const results = await searchTrips(input);
  return Response.json({ count: results.length, trips: results });
}
