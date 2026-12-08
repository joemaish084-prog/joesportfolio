drop function public.hub_monthly_achievement_progress(date);
drop function public.hub_set_achievement_target(date,text,integer);
drop table public.hub_achievement_targets;

drop trigger stamp_lead_win on public.leads;
drop function public.hub_stamp_lead_win();
alter table public.leads drop column won_at;

drop trigger stamp_document_signature on public.documents;
drop function public.hub_stamp_document_signature();
alter table public.documents drop column signed_at;
