import { createClient } from "@supabase/supabase-js";

// If CFB Central already exports a browser client, import that instead and delete this file.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "anon"
);

export type Team = { id: string; name: string; abbreviation: string | null; logo: string | null };
export type Week = { season: number; week: number; label: string; lock_at: string };
