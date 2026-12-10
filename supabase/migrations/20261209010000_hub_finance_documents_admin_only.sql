-- Finance documents become admin-only. Finance is already closed to non-admins
-- (20261209000000), but invoice and receipt PDFs live in public.documents and the
-- hub-documents bucket, which are governed only by the Documents section. A
-- finance document is one of kind invoice/receipt, or one an invoice
-- (invoices.document_id) or an expense (expenses.receipt_document_id) points at.
-- Contracts, proposals, quotations and every other kind are unchanged.

-- The reference check must read invoices and expenses, which editors can no
-- longer see, so it runs as the function owner rather than under the caller's RLS.
create function public.hub_is_finance_document(_doc_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.documents d where d.id = _doc_id and d.kind in ('invoice', 'receipt'))
    or exists (select 1 from public.invoices i where i.document_id = _doc_id)
    or exists (select 1 from public.expenses e where e.receipt_document_id = _doc_id)
$$;
revoke all on function public.hub_is_finance_document(uuid) from public, anon;
grant execute on function public.hub_is_finance_document(uuid) to authenticated;

-- Same check for a storage object, resolved through documents.storage_path.
create function public.hub_is_finance_file(_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.documents d
    where d.storage_path = _name and public.hub_is_finance_document(d.id)
  )
$$;
revoke all on function public.hub_is_finance_file(text) from public, anon;
grant execute on function public.hub_is_finance_file(text) to authenticated;

-- Restrictive policies also constrain the existing permissive Team policies.
-- Admins pass, and so does anyone who is not hub staff (portal clients), whose
-- access is decided by their own policies and portal_can_read_file.
create policy "Finance documents admin only" on public.documents as restrictive for all to authenticated
  using (
    public.is_hub_admin() or not public.hub_can_work()
    or not (kind in ('invoice', 'receipt') or public.hub_is_finance_document(id))
  )
  with check (
    public.is_hub_admin() or not public.hub_can_work()
    or not (kind in ('invoice', 'receipt') or public.hub_is_finance_document(id))
  );

-- Reads keep the portal exception used by "Allocated document storage".
create policy "Finance document files read" on storage.objects as restrictive for select to authenticated
  using (
    bucket_id <> 'hub-documents' or public.is_hub_admin() or not public.hub_can_work()
    or public.portal_can_read_file(name) or not public.hub_is_finance_file(name)
  );
create policy "Finance document files insert" on storage.objects as restrictive for insert to authenticated
  with check (
    bucket_id <> 'hub-documents' or public.is_hub_admin() or not public.hub_can_work()
    or not public.hub_is_finance_file(name)
  );
create policy "Finance document files update" on storage.objects as restrictive for update to authenticated
  using (
    bucket_id <> 'hub-documents' or public.is_hub_admin() or not public.hub_can_work()
    or not public.hub_is_finance_file(name)
  )
  with check (
    bucket_id <> 'hub-documents' or public.is_hub_admin() or not public.hub_can_work()
    or not public.hub_is_finance_file(name)
  );
create policy "Finance document files delete" on storage.objects as restrictive for delete to authenticated
  using (
    bucket_id <> 'hub-documents' or public.is_hub_admin() or not public.hub_can_work()
    or not public.hub_is_finance_file(name)
  );
