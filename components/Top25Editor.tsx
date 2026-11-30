"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase, Team, Week } from "@/lib/supabase";

export default function Top25Editor({
  leagueId, userId, week, teams,
}: { leagueId: string; userId: string; week: Week; teams: Team[] }) {
  const [order, setOrder] = useState<string[]>([]); // team ids, index 0 = #1
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState("");
  const locked = new Date() >= new Date(week.lock_at);
  const byId = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  useEffect(() => {
    supabase.from("top25_picks").select("rank, team_id")
      .eq("league_id", leagueId).eq("user_id", userId).eq("season", week.season).eq("week", week.week)
      .order("rank").then(({ data }) => setOrder((data ?? []).map((d) => d.team_id)));
  }, [leagueId, userId, week.season, week.week]);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };
  const remove = (i: number) => setOrder(order.filter((_, k) => k !== i));
  const add = (id: string) => { if (order.length < 25 && !order.includes(id)) setOrder([...order, id]); setQuery(""); };

  const matches = query.length < 2 ? [] : teams
    .filter((t) => !order.includes(t.id) && t.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);

  async function save() {
    if (order.length !== 25) return setMsg("Pick all 25 teams first.");
    setMsg("Saving...");
    await supabase.from("top25_picks").delete()
      .eq("league_id", leagueId).eq("user_id", userId).eq("season", week.season).eq("week", week.week);
    const rows = order.map((team_id, i) => ({
      league_id: leagueId, user_id: userId, season: week.season, week: week.week, rank: i + 1, team_id,
    }));
    const { error } = await supabase.from("top25_picks").insert(rows);
    setMsg(error ? "Could not save (picks may be locked)." : "Saved!");
  }

  return (
    <div>
      <p className="muted">
        {week.label} · {locked ? "Locked" : `Locks ${new Date(week.lock_at).toLocaleString()}`} · {order.length}/25
      </p>
      {!locked && (
        <div className="search">
          <input placeholder="Add a team..." value={query} onChange={(e) => setQuery(e.target.value)} />
          {matches.map((t) => (
            <button key={t.id} className="row" onClick={() => add(t.id)}>+ {t.name}</button>
          ))}
        </div>
      )}
      <ol className="list">
        {order.map((id, i) => (
          <li key={id} className="row">
            <b>{i + 1}</b>
            {byId.get(id)?.logo && <img src={byId.get(id)!.logo!} alt="" width={24} height={24} />}
            <span className="grow">{byId.get(id)?.name ?? id}</span>
            {!locked && (
              <>
                <button onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                <button onClick={() => remove(i)} aria-label="Remove">✕</button>
              </>
            )}
          </li>
        ))}
      </ol>
      {!locked && <button className="primary" onClick={save}>Save my Top 25</button>}
      {msg && <p className="muted">{msg}</p>}
    </div>
  );
}
