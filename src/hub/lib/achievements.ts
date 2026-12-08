import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { tableKey } from "./data";
import { db } from "./db";
import { unwrap } from "./queries";

export const WIN_PAGE_SIZE = 8;
export const MONTHLY_TARGETS_KEY = ["hub", "monthly-achievement-targets"] as const;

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

export function useMonthlyTargets(month: string) {
  return useQuery({
    queryKey: [...MONTHLY_TARGETS_KEY, month],
    queryFn: async () => unwrap(await db.rpc("hub_monthly_achievement_progress", { _month: month })),
  });
}

export function useSaveMonthlyTarget(month: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ metric, target }: { metric: string; target: number | null }) => {
      const { error } = await db.rpc("hub_set_achievement_target", { _month: month, _metric: metric, _target: target });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: [...MONTHLY_TARGETS_KEY, month] }),
  });
}
