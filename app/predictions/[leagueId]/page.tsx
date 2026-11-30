"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { supabase, Team, Week } from "@/lib/supabase";
import Top25Editor from "@/components/Top25Editor";
import CfpBracket from "@/components/CfpBracket";
import Leaderboard from "@/components/Leaderboard";

export default function LeaguePage({ params }: { params: Promise<{ leagueId: string }> }) {
  const { leagueId } = use(params);
  const [tab, setTab] = useState<"top25" | "cfp" | "board">("top25");
  const [league, setLeague] = useState<{ name: string; season: number; invite_code: string } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [weekIdx, setWeekIdx] = useState(0);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
    supabase.from("leagues").select("name, season, invite_code").eq("id", leagueId).single()
      .then(({ data }) => {
        setLeague(data);
        if (!data) return;
        supabase.from("weeks").select("*").eq("season", data.season).order("week").then(({ data: w }) => {
          const list = (w ?? []) as Week[];
          setWeeks(list);
          // Default to the next week that hasn't locked yet, otherwise the latest.
          const upcoming = list.findIndex((x) => new Date(x.lock_at) > new Date());
          setWeekIdx(upcoming >= 0 ? upcoming : Math.max(list.length - 1, 0));
        });
      });
    supabase.from("teams").select("id, name, abbreviation, logo").order("name").then(({ data }) => setTeams((data ?? []) as Team[]));
  }, [leagueId]);

  if (!league || !userId) return <p className="muted">Loading...</p>;
  const week = weeks[weekIdx];

  return (
    <div>
      <Link href="/predictions">← Leagues</Link>
      <h1>{league.name}</h1>
      <p className="muted">Invite friends with code <b>{league.invite_code}</b></p>
      <div className="tabs">
        <button className={tab === "top25" ? "on" : ""} onClick={() => setTab("top25")}>Top 25</button>
        <button className={tab === "cfp" ? "on" : ""} onClick={() => setTab("cfp")}>CFP</button>
        <button className={tab === "board" ? "on" : ""} onClick={() => setTab("board")}>Leaderboard</button>
      </div>
      {tab === "top25" && (week ? (
        <>
          <select value={weekIdx} onChange={(e) => setWeekIdx(Number(e.target.value))}>
            {weeks.map((w, i) => <option key={w.week} value={i}>{w.label}</option>)}
          </select>
          <Top25Editor key={week.week} leagueId={leagueId} userId={userId} week={week} teams={teams} />
        </>
      ) : <p className="muted">No weeks have been added yet.</p>)}
      {tab === "cfp" && <CfpBracket leagueId={leagueId} userId={userId} season={league.season} teams={teams} />}
      {tab === "board" && <Leaderboard leagueId={leagueId} season={league.season} />}
    </div>
  );
}
