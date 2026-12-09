import { describe, expect, it } from "vitest";
import { canOpenHubPath, hasHubSection } from "./sections";
import type { HubProfile } from "./team";

const editor: HubProfile = { role: "editor", full_name: "Staff", job_title: "", phone: "", sections: ["tasks", "documents"] };

describe("Hub section navigation", () => {
  it("opens allocated routes and denies direct links to restricted sections", () => {
    for (const route of ["/hub/tasks", "/hub/documents?new=upload", "/hub/settings"]) {
      expect(canOpenHubPath(editor, false, false, route)).toBe(true);
    }
    for (const route of ["/hub", "/hub/clients/id", "/hub/finance/invoices/id", "/hub/pipeline", "/hub/funds", "/hub/settings?tab=cleanup", "/hub/crm"]) {
      expect(canOpenHubPath(editor, false, false, route)).toBe(false);
    }
  });
  it("preserves existing full editors and separate CRM memberships", () => {
    expect(canOpenHubPath({ ...editor, sections: null }, false, false, "/hub/tasks")).toBe(true);
    expect(canOpenHubPath(editor, false, true, "/hub/crm/leads")).toBe(true);
    expect(canOpenHubPath(null, false, true, "/hub/tasks")).toBe(false);
  });
  it("keeps the business overview and finance admin-only", () => {
    const fullEditor = { ...editor, sections: null };
    for (const route of ["/hub", "/hub/finance", "/hub/finance/invoices/id"]) {
      expect(canOpenHubPath(fullEditor, false, false, route)).toBe(false);
      expect(canOpenHubPath({ ...editor, role: "contributor" }, false, false, route)).toBe(false);
      expect(canOpenHubPath(editor, true, false, route)).toBe(true);
    }
  });
  it("opens My Day for any Hub profile but not for no profile", () => {
    expect(canOpenHubPath(editor, false, false, "/hub/my-day")).toBe(true);
    expect(canOpenHubPath({ ...editor, sections: null }, false, false, "/hub/my-day")).toBe(true);
    expect(canOpenHubPath({ ...editor, role: "contributor" }, false, false, "/hub/my-day")).toBe(true);
    expect(canOpenHubPath(null, false, false, "/hub/my-day")).toBe(false);
  });
  it("keeps contributors on assigned tasks and admins fully authorized", () => {
    expect(hasHubSection({ ...editor, role: "contributor", sections: [] }, "tasks")).toBe(true);
    expect(canOpenHubPath(editor, true, false, "/hub/finance")).toBe(true);
    expect(canOpenHubPath({ ...editor, sections: [] }, false, false, "/hub/tasks")).toBe(false);
  });
  it("opens Achievements for full editors, allocated editors and contributors", () => {
    const route = "/hub/achievements";
    expect(canOpenHubPath(editor, true, false, route)).toBe(true);
    expect(canOpenHubPath({ ...editor, sections: null }, false, false, route)).toBe(true);
    expect(canOpenHubPath({ ...editor, sections: ["achievements"] }, false, false, route)).toBe(true);
    expect(canOpenHubPath({ ...editor, role: "contributor" }, false, false, route)).toBe(true);
    expect(canOpenHubPath(editor, false, false, route)).toBe(false);
    expect(canOpenHubPath(null, false, true, route)).toBe(false);
  });
});
