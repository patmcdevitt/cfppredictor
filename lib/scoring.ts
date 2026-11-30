export type Pick = { rank: number; team_id: string };

/** Points for one predicted team given how far off it was. */
export function slotPoints(diff: number | null): number {
  if (diff === null) return 0; // team not in the official Top 25
  if (diff === 0) return 10;
  if (diff === 1) return 7;
  if (diff === 2) return 5;
  if (diff === 3) return 3;
  if (diff <= 5) return 2;
  return 1; // right team, wrong neighborhood
}

export type WeekScore = { total: number; exact: number; inTop25: number };

/** Score one user's Top 25 against the official poll for a week. */
export function scoreTop25(picks: Pick[], official: Pick[]): WeekScore {
  const actual = new Map(official.map((o) => [o.team_id, o.rank]));
  let total = 0;
  let exact = 0;
  let inTop25 = 0;
  for (const p of picks) {
    const r = actual.get(p.team_id);
    const diff = r === undefined ? null : Math.abs(r - p.rank);
    total += slotPoints(diff);
    if (diff === 0) exact++;
    if (diff !== null) inTop25++;
  }
  // Bonus: nailed the whole top 4 in order.
  const top4 = [1, 2, 3, 4].every((rk) => {
    const mine = picks.find((p) => p.rank === rk);
    return mine && actual.get(mine.team_id) === rk;
  });
  if (top4) total += 15;
  return { total, exact, inTop25 };
}

export const CFP_ROUNDS = ["first", "quarter", "semi", "final"] as const;
export type CfpRound = (typeof CFP_ROUNDS)[number];

/** 12-team playoff: 4 first-round games, 4 quarterfinals, 2 semis, 1 final. */
export const CFP_SLOTS: Record<CfpRound, number> = { first: 4, quarter: 4, semi: 2, final: 1 };
export const CFP_POINTS: Record<CfpRound, number> = { first: 2, quarter: 4, semi: 8, final: 16 };

export type CfpPick = { round: string; slot: number; winner_team_id: string };

export function scoreCfp(picks: CfpPick[], results: CfpPick[]): number {
  const res = new Map(results.map((r) => [`${r.round}:${r.slot}`, r.winner_team_id]));
  let total = 0;
  for (const p of picks) {
    if (res.get(`${p.round}:${p.slot}`) === p.winner_team_id) {
      total += CFP_POINTS[p.round as CfpRound] ?? 0;
    }
  }
  return total;
}
