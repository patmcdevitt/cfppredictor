"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase, Team } from "@/lib/supabase";

// 12-team format. Seeds 1-4 get byes. Slot numbers are fixed by seed:
// first:   s1 = 5v12, s2 = 8v9, s3 = 6v11, s4 = 7v10
// quarter: s1 = 1 vs W(8v9), s2 = 4 vs W(5v12), s3 = 3 vs W(6v11), s4 = 2 vs W(7v10)
// semi:    s1 = W(q1) vs W(q2), s2 = W(q3) vs W(q4)
// final:   s1 = W(semi1) vs W(semi2)
type Picks = Record<string, string>; // key "round:slot" or "seed:n" -> team id

export default function CfpBracket({ leagueId, userId, season, teams }: {
  leagueId: string; userId: string; season: number; teams: Team[];
}) {
  const [picks, setPicks] = useState<Picks>({});
  const [msg, setMsg] = useState("");
  const byId = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const name = (id?: string) => (id ? byId.get(id)?.name ?? id : "—");

  useEffect(() => {
    supabase.from("cfp_picks").select("round, slot, winner_team_id")
      .eq("league_id", leagueId).eq("user_id", userId).eq("season", season)
      .then(({ data }) => {
        const p: Picks = {};
        (data ?? []).forEach((d) => (p[`${d.round}:${d.slot}`] = d.winner_team_id));
        setPicks(p);
      });
  }, [leagueId, userId, season]);

  const seed = (n: number) => picks[`seed:${n}`];
  const set = (k: string, v: string) => setPicks((p) => ({ ...p, [k]: v }));

  // Matchups derived from the user's own seeds and earlier picks.
  const first: [string?, string?][] = [[seed(5), seed(12)], [seed(8), seed(9)], [seed(6), seed(11)], [seed(7), seed(10)]];
  const quarter: [string?, string?][] = [
    [seed(1), picks["first:2"]], [seed(4), picks["first:1"]], [seed(3), picks["first:3"]], [seed(2), picks["first:4"]],
  ];
  const semi: [string?, string?][] = [[picks["quarter:1"], picks["quarter:2"]], [picks["quarter:3"], picks["quarter:4"]]];
  const final: [string?, string?][] = [[picks["semi:1"], picks["semi:2"]]];

  async function save() {
    setMsg("Saving...");
    const rows = Object.entries(picks).map(([k, winner_team_id]) => {
      const [round, slot] = k.split(":");
      return { league_id: leagueId, user_id: userId, season, round, slot: Number(slot), winner_team_id };
    });
    await supabase.from("cfp_picks").delete().eq("league_id", leagueId).eq("user_id", userId).eq("season", season);
    const { error } = await supabase.from("cfp_picks").insert(rows);
    setMsg(error ? "Could not save." : "Saved!");
  }

  const Round = ({ title, round, games }: { title: string; round: string; games: [string?, string?][] }) => (
    <section>
      <h4>{title}</h4>
      {games.map((g, i) => (
        <div key={i} className="game">
          {[g[0], g[1]].map((id, k) => (
            <button
              key={k} disabled={!id}
              className={picks[`${round}:${i + 1}`] === id && id ? "pick on" : "pick"}
              onClick={() => id && set(`${round}:${i + 1}`, id)}
            >{name(id)}</button>
          ))}
        </div>
      ))}
    </section>
  );

  return (
    <div>
      <h4>1. Choose your 12 playoff teams by seed</h4>
      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
        <div key={n} className="row">
          <b>{n}</b>
          <select value={seed(n) ?? ""} onChange={(e) => set(`seed:${n}`, e.target.value)}>
            <option value="">Select team</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      ))}
      <h4>2. Pick the winners</h4>
      <Round title="First round (campus sites)" round="first" games={first} />
      <Round title="Quarterfinals" round="quarter" games={quarter} />
      <Round title="Semifinals" round="semi" games={semi} />
      <Round title="National Championship" round="final" games={final} />
      <button className="primary" onClick={save}>Save my bracket</button>
      {msg && <p className="muted">{msg}</p>}
    </div>
  );
}
