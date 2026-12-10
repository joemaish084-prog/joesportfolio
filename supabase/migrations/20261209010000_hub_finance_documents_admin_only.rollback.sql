-- Restores the previous behaviour: invoice and receipt documents and files are
-- governed by the Documents section again. Finance tables stay admin-only.
drop policy "Finance document files delete" on storage.objects;
drop policy "Finance document files update" on storage.objects;
drop policy "Finance document files insert" on storage.objects;
drop policy "Finance document files read" on storage.objects;
drop policy "Finance documents admin only" on public.documents;
drop function public.hub_is_finance_file(text);
drop function public.hub_is_finance_document(uuid);
