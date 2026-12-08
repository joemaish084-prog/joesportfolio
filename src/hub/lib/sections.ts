import type { HubProfile } from "./team";

export const HUB_SECTIONS = [
  { id: "tasks", label: "Tasks" },
  { id: "clients", label: "Clients" },
  { id: "onboarding", label: "Onboarding" },
  { id: "pipeline", label: "Pipeline" },
  { id: "documents", label: "Documents" },
  { id: "reports", label: "Reports & work log" },
  { id: "finance", label: "Finance" },
  { id: "calendar", label: "Calendar" },
  { id: "achievements", label: "Achievements" },
] as const;
export type HubSection = typeof HUB_SECTIONS[number]["id"];
export const ALL_HUB_SECTIONS = HUB_SECTIONS.map(section => section.id);

export function hasHubSection(profile: HubProfile | null, section: HubSection) {
  if (profile?.role === "admin") return true;
  if (profile?.role === "contributor") return section === "tasks" || section === "achievements";
  return profile?.role === "editor" && (profile.sections == null || profile.sections.includes(section));
}

export function canOpenHubPath(profile: HubProfile | null, admin: boolean, crm: boolean, path: string) {
  if (!path.startsWith("/hub") || path.startsWith("/hub/login") || path.startsWith("/hub/reset-password")) return false;
  if (admin) return true;
  const route = path.split("?")[0].replace(/\/$/, "");
  if (route === "/hub/settings") return !!profile && !path.includes("tab=cleanup");
  if (route === "/hub/crm" || route.startsWith("/hub/crm/")) return crm;
  if (route === "/hub") return profile?.role === "editor" && profile.sections == null;
  const section = route.split("/")[2];
  return ALL_HUB_SECTIONS.includes(section as HubSection) && hasHubSection(profile, section as HubSection);
}
