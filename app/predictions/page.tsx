"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type League = { id: string; name: string; season: number; invite_code: string };
const SEASON = new Date().getMonth() < 6 ? new Date().getFullYear() - 1 : new Date().getFullYear();

export default function Leagues() {
  const [leagues, setLeagues] = useState<League[]>([]);
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data } = await supabase.from("leagues").select("id, name, season, invite_code").order("created_at", { ascending: false });
    setLeagues(data ?? []);
  };
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { setUser(data.user?.id ?? null); if (data.user) load(); });
  }, []);

  async function create() {
    if (!name.trim() || !user) return;
    const { error } = await supabase.from("leagues").insert({ name: name.trim(), season: SEASON, owner_id: user });
    setMsg(error ? error.message : ""); setName(""); load();
  }
  async function join() {
    const { error } = await supabase.rpc("join_league", { code: code.trim() });
    setMsg(error ? "Invalid invite code." : ""); setCode(""); load();
  }

  if (user === undefined) return <p className="muted">Loading...</p>;
  if (!user) return <p>Please <Link href="/login">log in</Link> to play.</p>;

  return (
    <div>
      <h1>Predictions</h1>
      <ul className="list">
        {leagues.map((l) => (
          <li key={l.id} className="row">
            <Link className="grow" href={`/predictions/${l.id}`}>{l.name} · {l.season}</Link>
            <span className="muted">Code: {l.invite_code}</span>
          </li>
        ))}
        {!leagues.length && <p className="muted">No leagues yet. Create one or join with a code.</p>}
      </ul>
      <h3>Create a league</h3>
      <input placeholder="League name" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="primary" onClick={create}>Create</button>
      <h3>Join with invite code</h3>
      <input placeholder="Invite code" value={code} onChange={(e) => setCode(e.target.value)} />
      <button className="primary" onClick={join}>Join</button>
      {msg && <p className="muted">{msg}</p>}
    </div>
  );
}
