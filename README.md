# CFB Central: Predictions module

## Add to CFB Central
1. Run `supabase/predictions.sql` in the Supabase SQL editor.
2. Copy `app/predictions`, `app/api/sync`, `components/`, `lib/scoring.ts` into your project.
   (`lib/supabase.ts` and `app/layout.tsx` are demo only. Use your existing ones. The login link in
   `app/predictions/page.tsx` points to `/login`; change it to your login route.)
3. Add env vars in Vercel: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SYNC_SECRET.
4. Add each player's name to `profiles` on signup (display_name shows on the leaderboard).

## Each season
Add the poll weeks (picks lock at `lock_at`, set it to that week's first kickoff):
    insert into weeks values (2026, 1, 'Week 1', '2026-09-03 23:00+00');
After each poll drops, load teams and the AP Top 25:
    curl -X POST -H "x-sync-secret: $SYNC_SECRET" "https://YOURSITE/api/sync?season=2026&week=1"
After each CFP game, insert the winner into `cfp_results` (round, slot per the map in components/CfpBracket.tsx).

## Scoring
Per team: exact 10, off by 1 = 7, 2 = 5, 3 = 3, 4-5 = 2, in the Top 25 but further = 1. Exact top 4: +15.
CFP winners: first round 2, quarters 4, semis 8, final 16.
