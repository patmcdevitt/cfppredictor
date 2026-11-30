"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { scoreTop25, scoreCfp } from "@/lib/scoring";

type Row = { user_id: string; name: string; weekly: Record<number, number>; cfp: number; total: number };

export default function Leaderboard({ leagueId, season }: { leagueId: string; season: number }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [weeks, setWeeks] = useState<number[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: members }, { data: profs }, { data: picks }, { data: official }, { data: cfp }, { data: res }] =
        await Promise.all([
          supabase.from("league_members").select("user_id").eq("league_id", leagueId),
          supabase.from("profiles").select("id, display_name"),
          supabase.from("top25_picks").select("user_id, week, rank, team_id").eq("league_id", leagueId).eq("season", season),
          supabase.from("official_rankings").select("week, rank, team_id").eq("season", season),
          supabase.from("cfp_picks").select("user_id, round, slot, winner_team_id").eq("league_id", leagueId).eq("season", season),
          supabase.from("cfp_results").select("round, slot, winner_team_id").eq("season", season),
        ]);
      const officialWeeks = [...new Set((official ?? []).map((o) => o.week))].sort((a, b) => a - b);
      setWeeks(officialWeeks);
      const names = new Map((profs ?? []).map((p) => [p.id, p.display_name]));
      const out: Row[] = (members ?? []).map((m) => {
        const weekly: Record<number, number> = {};
        for (const w of officialWeeks) {
          const mine = (picks ?? []).filter((p) => p.user_id === m.user_id && p.week === w);
          weekly[w] = mine.length ? scoreTop25(mine, (official ?? []).filter((o) => o.week === w)).total : 0;
        }
        const cfpScore = scoreCfp((cfp ?? []).filter((c) => c.user_id === m.user_id), res ?? []);
        const total = Object.values(weekly).reduce((a, b) => a + b, 0) + cfpScore;
        return { user_id: m.user_id, name: names.get(m.user_id) ?? "Player", weekly, cfp: cfpScore, total };
      });
      setRows(out.sort((a, b) => b.total - a.total));
    })();
  }, [leagueId, season]);

  if (!rows.length) return <p className="muted">No scores yet. They appear once the first poll is published.</p>;
  return (
    <table className="board">
      <thead>
        <tr><th>#</th><th>Player</th>{weeks.map((w) => <th key={w}>W{w}</th>)}<th>CFP</th><th>Total</th></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.user_id}>
            <td>{i + 1}</td><td>{r.name}</td>
            {weeks.map((w) => <td key={w}>{r.weekly[w]}</td>)}
            <td>{r.cfp}</td><td><b>{r.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
