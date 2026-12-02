type SignedInStatus = "admin" | "member" | "contributor" | "crm";
export type HubStatus = SignedInStatus | "loading" | "signed-out" | "mfa";

export function isHubSignedIn(status: HubStatus): status is SignedInStatus {
  return status === "admin" || status === "member" || status === "contributor" || status === "crm";
}
