import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { tableKey } from "./data";
import { db } from "./db";
import { unwrap } from "./queries";

export const WIN_PAGE_SIZE = 8;

export function useAchievementTotals() {
  return useQuery({
    queryKey: ["hub", "achievement-totals"],
    queryFn: async () => unwrap(await db.rpc("hub_achievement_totals")),
  });
}

export function useTeamWins(page: number) {
  const offset = page * WIN_PAGE_SIZE;
  return useQuery({
    queryKey: [...tableKey("hub_wins"), page],
    queryFn: async () => unwrap(await db.from("hub_wins").select("*")
      .order("achieved_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + WIN_PAGE_SIZE)),
    placeholderData: keepPreviousData,
  });
}
