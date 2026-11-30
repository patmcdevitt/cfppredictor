import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

// POST /api/sync?season=2026&week=14   (header: x-sync-secret)
// Pulls FBS teams and the latest AP Top 25 from ESPN, then writes them to Supabase.
// Hit it from a Vercel Cron job after each Sunday/Tuesday poll release.
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/college-football";

export async function POST(req: NextRequest) {
  if (req.headers.get("x-sync-secret") !== process.env.SYNC_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const season = Number(req.nextUrl.searchParams.get("season"));
  const week = Number(req.nextUrl.searchParams.get("week"));
  if (!season || !week) return NextResponse.json({ error: "season and week required" }, { status: 400 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  const teamsRes = await (await fetch(`${ESPN}/teams?limit=400`)).json();
  const teams = (teamsRes.sports?.[0]?.leagues?.[0]?.teams ?? []).map((t: any) => ({
    id: String(t.team.id), name: t.team.displayName, abbreviation: t.team.abbreviation,
    logo: t.team.logos?.[0]?.href ?? null, color: t.team.color ? `#${t.team.color}` : null,
  }));
  if (teams.length) await db.from("teams").upsert(teams);

  const rankRes = await (await fetch(`${ESPN}/rankings`)).json();
  const ap = (rankRes.rankings ?? []).find((r: any) => /AP/i.test(r.name ?? r.shortName ?? ""));
  const ranks = (ap?.ranks ?? []).slice(0, 25).map((r: any) => ({
    season, week, rank: r.current, team_id: String(r.team.id),
  }));
  if (ranks.length === 25) {
    await db.from("official_rankings").delete().eq("season", season).eq("week", week);
    await db.from("official_rankings").insert(ranks);
  }
  return NextResponse.json({ teams: teams.length, ranked: ranks.length });
}
