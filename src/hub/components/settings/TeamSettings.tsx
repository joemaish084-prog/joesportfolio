import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useHubAuth } from "../../auth/HubAuthProvider";
import { HUB_ROLE_LABEL, useSaveMember, useTeam, type HubRole, type MemberDraft, type TeamMember } from "../../lib/team";
import { ClientAvatar, SkeletonBlock } from "../ui";
import { ALL_HUB_SECTIONS, HUB_SECTIONS } from "../../lib/sections";

const NEW_MEMBER: MemberDraft = { email: "", full_name: "", job_title: "", phone: "", role: "contributor", active: true, sections: ["tasks"] };
const ROLE_DESCRIPTION: Record<HubRole, string> = {
  contributor: "Can update status, check off steps and view achievements for their assigned tasks. Use the Assignee field to give them access to a task.",
  editor: "Can view and update records in the sections you select below. Finance is admin-only.",
  admin: "Full hub access, including Finance, business funds, settings and team management.",
};

export function TeamSettings() {
  const team = useTeam();
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [version, setVersion] = useState(0);
  const reset = () => { setEditing(null); setVersion(v => v + 1); };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section>
        <h2 className="hub-section-title">Your team</h2>
        <div className="hub-card p-5 sm:p-6">
          <p className="mb-4 text-sm text-muted-foreground">Choose a hub role for each person. CRM and client portal access are managed separately.</p>
          {team.isLoading ? <SkeletonBlock className="h-40" /> : team.error ? (
            <p role="alert" className="text-sm text-destructive">Team management is not available yet. Your administrator needs to finish setup.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {team.data?.map(member => (
                <li key={member.user_id} className="flex items-start gap-3 py-4">
                  <ClientAvatar name={member.full_name || member.email} className="h-10 w-10 shrink-0 rounded-full text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold">{member.full_name || member.email}</p>
                    <p className="break-all text-xs text-muted-foreground">{member.email}</p>
                    {member.job_title && <p className="mt-1 break-words text-xs text-muted-foreground">{member.job_title}</p>}
                    <p className="mt-2 text-xs"><span className={member.active ? "text-on-tint" : "text-muted-foreground"}>{HUB_ROLE_LABEL[member.role]} · {member.active ? "Access enabled" : "Access disabled"}</span></p>
                    {member.role === "editor" && <p className="mt-1 text-xs text-muted-foreground">{member.sections == null ? "All work sections" : member.sections.length ? HUB_SECTIONS.filter(section => member.sections?.includes(section.id)).map(section => section.label).join(", ") : "Account settings only"}</p>}
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-10 w-10 shrink-0 rounded-full" onClick={() => setEditing(member)} aria-label={`Edit ${member.full_name || member.email}`}><Pencil className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
          <Button type="button" variant="secondary" className="mt-4 rounded-full" onClick={reset}><Plus className="mr-1.5 h-4 w-4" />Add another person</Button>
        </div>
      </section>
      <MemberForm key={`${editing?.user_id ?? "new"}-${version}`} member={editing} onDone={reset} />
    </div>
  );
}

function MemberForm({ member, onDone }: { member: TeamMember | null; onDone: () => void }) {
  const { session, refreshProfile } = useHubAuth();
  const save = useSaveMember();
  const [draft, setDraft] = useState<MemberDraft>(member ? { ...member, sections: member.sections?.filter(id => ALL_HUB_SECTIONS.some(section => section === id)) ?? null } : NEW_MEMBER);
  const [accountMode, setAccountMode] = useState<"create" | "link">("create");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const locked = member?.legacy_admin || member?.user_id === session?.user.id;
  const set = <K extends keyof MemberDraft>(key: K, value: MemberDraft[K]) => setDraft(d => ({ ...d, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const result = await save.mutateAsync({ draft, invite: !member, password: !member && accountMode === "create" ? password : undefined });
      if (member?.user_id === session?.user.id) await refreshProfile();
      setPassword("");
      save.reset();
      toast.success(result.status === "created" ? "Login created. Share the email and password with your teammate." : result.status === "linked" ? "User added with their existing login" : "Team member updated");
      onDone();
    } catch { /* Mutation error stays visible in the form. */ }
  };
  return (
    <section>
      <h2 className="hub-section-title">{member ? "Edit team member" : "Add a team member"}</h2>
      <form onSubmit={submit} className="hub-card space-y-4 p-5 sm:p-6">
        <p className="flex items-start gap-2 text-sm text-muted-foreground"><Users className="mt-0.5 h-4 w-4 shrink-0" />{member ? "Update their details, role or access." : "Create login details and share them directly. They can change their password in Settings → Account."}</p>
        {!member && <div className="space-y-1.5">
          <Label htmlFor="member-account-mode">Login setup</Label>
          <Select value={accountMode} onValueChange={value => { setAccountMode(value as "create" | "link"); setPassword(""); save.reset(); }} disabled={save.isPending}>
            <SelectTrigger id="member-account-mode"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="create">Create email and password login</SelectItem><SelectItem value="link">Use an existing account</SelectItem></SelectContent>
          </Select>
        </div>}
        <div className="space-y-1.5"><Label htmlFor="member-name">Full name</Label><Input id="member-name" value={draft.full_name} onChange={e => set("full_name", e.target.value)} required maxLength={120} /></div>
        <div className="space-y-1.5"><Label htmlFor="member-email">Email</Label><Input id="member-email" type="email" value={draft.email} onChange={e => set("email", e.target.value)} required maxLength={200} readOnly={!!member} autoComplete="off" /></div>
        {!member && accountMode === "create" && <div className="space-y-2">
          <Label htmlFor="member-password">Password</Label>
          <Input id="member-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required minLength={12} maxLength={128} aria-describedby="member-password-help" disabled={save.isPending} />
          <p id="member-password-help" className="text-xs text-muted-foreground">Use 12–128 characters. Save these details before creating the account so you can share them.</p>
          <div className="flex items-center gap-2"><Checkbox id="member-password-visible" checked={showPassword} onCheckedChange={value => setShowPassword(value === true)} /><Label htmlFor="member-password-visible">Show password</Label></div>
        </div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="member-title">Job title</Label><Input id="member-title" value={draft.job_title} onChange={e => set("job_title", e.target.value)} maxLength={120} /></div>
          <div className="space-y-1.5"><Label htmlFor="member-phone">Phone</Label><Input id="member-phone" type="tel" value={draft.phone} onChange={e => set("phone", e.target.value)} maxLength={40} /></div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="member-role">Role</Label>
          <Select value={draft.role} onValueChange={v => set("role", v as HubRole)} disabled={!!locked}>
            <SelectTrigger id="member-role" aria-describedby="member-role-description"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contributor">Task contributor</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <p id="member-role-description" className="text-xs leading-relaxed text-muted-foreground">{ROLE_DESCRIPTION[draft.role]}</p>
        </div>
        {draft.role === "editor" && <fieldset className="space-y-3 rounded-xl border border-border p-4" disabled={save.isPending}>
          <legend className="px-1 text-sm font-medium">Allowed Hub sections</legend>
          <p className="text-xs text-muted-foreground">Choose the areas this person can open and work in. Related forms can show client names for linking work. Clients access includes contact details and agreed fees. Finance is admin-only and cannot be allocated.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {HUB_SECTIONS.map(section => <div key={section.id} className="flex items-center gap-2">
              <Checkbox id={`member-section-${section.id}`} checked={draft.sections == null || draft.sections.includes(section.id)} onCheckedChange={checked => {
                const current = draft.sections ?? ALL_HUB_SECTIONS;
                set("sections", checked === true ? [...current, section.id] : current.filter(id => id !== section.id));
              }} />
              <Label htmlFor={`member-section-${section.id}`}>{section.label}</Label>
            </div>)}
          </div>
          <p className="text-xs text-muted-foreground">Account settings are always available. CRM membership is managed in CRM settings.</p>
        </fieldset>}
        {member && <div className="flex items-center gap-2"><Checkbox id="member-active" checked={draft.active} disabled={!!locked} onCheckedChange={v => set("active", v === true)} /><Label htmlFor="member-active">Allow access to the hub</Label></div>}
        {locked && <p className="text-xs text-muted-foreground">Your own admin access and original administrator accounts are protected.</p>}
        {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending || !draft.full_name.trim()} className="rounded-full">{save.isPending ? "Saving…" : member ? "Save changes" : accountMode === "create" ? "Create login" : "Add existing user"}</Button>
          {member && <Button type="button" variant="secondary" onClick={onDone} className="rounded-full">Cancel</Button>}
        </div>
      </form>
    </section>
  );
}
