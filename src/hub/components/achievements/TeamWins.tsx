import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Ellipsis, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useHubAuth } from "../../auth/HubAuthProvider";
import { MONTHLY_TARGETS_KEY, useTeamWins, WIN_PAGE_SIZE } from "../../lib/achievements";
import { useDeleteRow, useSaveRow } from "../../lib/data";
import { formatDate } from "../../lib/format";
import type { HubWin } from "../../lib/types";
import { Field, FormDialog, inputClass } from "../form";
import { EmptyState, SkeletonBlock } from "../ui";

function WinDialog({ win, onClose, onSaved }: { win: HubWin | null; onClose: () => void; onSaved: () => void }) {
  const save = useSaveRow("hub_wins");
  const [title, setTitle] = useState(win?.title ?? "");
  const [achievedOn, setAchievedOn] = useState(win?.achieved_on ?? format(new Date(), "yyyy-MM-dd"));
  const [credit, setCredit] = useState(win?.credit ?? "");
  const [note, setNote] = useState(win?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (save.isPending) return;
    if (!title.trim()) return setError("Give the win a title.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(achievedOn) || achievedOn < "0001-01-01") {
      return setError("Choose the date the win happened.");
    }
    setError(null);
    save.mutate({
      id: win?.id,
      values: { title: title.trim(), achieved_on: achievedOn, credit: credit.trim() || null, note: note.trim() || null },
    }, {
      onSuccess: () => {
        toast.success(win ? "Win updated" : "Win logged");
        onSaved();
      },
      onError: () => setError("Couldn’t save your win. Try again."),
    });
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}
      title={win ? "Edit win" : "Log a win"}
      description="Hub admins and editors with Achievements access can see this win."
      submitLabel={win ? "Save changes" : "Log win"}
      onSubmit={submit}
      pending={save.isPending}
      error={error}
    >
      <Field label="What did you achieve?" htmlFor="win-title">
        <Input id="win-title" className={inputClass} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Date" htmlFor="win-date">
        <Input id="win-date" type="date" className={inputClass} required min="0001-01-01" max="9999-12-31" value={achievedOn} onChange={(e) => setAchievedOn(e.target.value)} />
      </Field>
      <Field label="Recognize someone (optional)" htmlFor="win-credit">
        <Input id="win-credit" className={inputClass} placeholder="Person or team" maxLength={100} value={credit} onChange={(e) => setCredit(e.target.value)} />
      </Field>
      <Field label="Notes (optional)" htmlFor="win-note">
        <Textarea id="win-note" className="rounded-xl bg-background" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </FormDialog>
  );
}

export function TeamWins({ editor, onEditorChange }: {
  editor: { win: HubWin | null } | null;
  onEditorChange: (editor: { win: HubWin | null } | null) => void;
}) {
  const { status, session } = useHubAuth();
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [toRemove, setToRemove] = useState<HubWin | null>(null);
  const wins = useTeamWins(page);
  const remove = useDeleteRow("hub_wins");
  const rows = wins.data?.slice(0, WIN_PAGE_SIZE) ?? [];

  const deleteWin = () => {
    if (!toRemove || remove.isPending) return;
    remove.mutate(toRemove.id, {
      onSuccess: () => {
        setToRemove(null);
        if (page > 0 && rows.length === 1) setPage(page - 1);
        void client.invalidateQueries({ queryKey: MONTHLY_TARGETS_KEY });
        toast.success("Win removed");
      },
      onError: () => toast.error("Couldn’t remove this win. Try again."),
    });
  };

  return (
    <section className="hub-card min-w-0 p-5 md:p-6" aria-labelledby="team-wins-title">
      <h2 id="team-wins-title" className="text-lg font-semibold">Team wins</h2>
      <p className="mt-1 text-sm text-muted-foreground">Save client feedback, launches, and the work you want the team to remember.</p>

      {wins.isPending ? (
        <div role="status" className="mt-5 space-y-3">
          <span className="sr-only">Loading team wins</span>
          <SkeletonBlock className="h-16" />
          <SkeletonBlock className="h-16" />
        </div>
      ) : wins.isError ? (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">Couldn’t load team wins.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void wins.refetch()}>Try again</Button>
        </div>
      ) : rows.length === 0 && page === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No wins logged yet"
          action={
            <Button type="button" size="sm" variant="secondary" onClick={() => onEditorChange({ win: null })}>
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />Log a win
            </Button>
          }
        />
      ) : (
        <>
          {rows.length === 0 && <p className="mt-5 text-sm text-muted-foreground">No wins on this page.</p>}
          <ul className="mt-4 divide-y divide-border">
            {rows.map((win) => (
              <li key={win.id} className="flex items-start justify-between gap-2 py-4">
                <div className="min-w-0 space-y-1">
                  <time dateTime={win.achieved_on} className="hub-tabular text-xs text-muted-foreground">{formatDate(win.achieved_on)}</time>
                  <h3 className="break-words font-semibold leading-snug">{win.title}</h3>
                  {win.credit && <p className="break-words text-xs font-medium text-on-tint">Credit to {win.credit}</p>}
                  {win.note && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{win.note}</p>}
                </div>
                {(status === "admin" || win.created_by === session?.user.id) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-xl" aria-label={`Manage ${win.title}`}>
                        <Ellipsis className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onEditorChange({ win })}><Pencil className="mr-2 h-4 w-4" />Edit win</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setToRemove(win)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" />Remove win</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </li>
            ))}
          </ul>
          {(page > 0 || (wins.data?.length ?? 0) > WIN_PAGE_SIZE) && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <Button type="button" size="sm" variant="outline" disabled={page === 0 || wins.isPlaceholderData} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-xs text-muted-foreground">Page {page + 1}</span>
              <Button type="button" size="sm" variant="outline" disabled={wins.isPlaceholderData || (wins.data?.length ?? 0) <= WIN_PAGE_SIZE} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}

      {editor && <WinDialog win={editor.win} onClose={() => onEditorChange(null)} onSaved={() => {
        if (!editor.win) setPage(0);
        void client.invalidateQueries({ queryKey: MONTHLY_TARGETS_KEY });
        onEditorChange(null);
      }} />}
      <AlertDialog open={!!toRemove} onOpenChange={(open) => { if (!open && !remove.isPending) setToRemove(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this win?</AlertDialogTitle>
            <AlertDialogDescription>“{toRemove?.title}” will be removed from the team’s win log.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={remove.isPending} onClick={(event) => { event.preventDefault(); deleteWin(); }}>
              {remove.isPending ? "Removing…" : "Remove win"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
