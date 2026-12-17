"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/app/lib/supabase/client";
import { toGameStreaks, type GameStreaks } from "./streaks";

/**
 * The signed-in student's Forty-Five and Flags streaks, straight from the
 * database, so /games stays a static page. Null while loading, signed out, for
 * guests, and before the migration. Changing `key` reads them again (a game
 * just ended); `off` doesn't ask at all.
 */
export function useGameStreaks(key: unknown = null, off = false): GameStreaks | null {
  const [streaks, setStreaks] = useState<GameStreaks | null>(null);
  useEffect(() => {
    if (off) return;
    let on = true;
    void (async () => {
      const db = createClient();
      const { data } = await db.auth.getSession();
      if (!data.session || data.session.user.is_anonymous) return;
      const r = await db.rpc("my_game_streaks");
      if (on && !r.error) setStreaks(toGameStreaks(r.data));
    })().catch(() => {});
    return () => { on = false; };
  }, [key, off]);
  return streaks;
}
