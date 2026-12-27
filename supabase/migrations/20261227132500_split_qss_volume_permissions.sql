create or replace function private.has_qss_admin_permission(p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (auth.jwt()->'app_metadata'->>'role') = 'super_admin'
    or (
      (auth.jwt()->'app_metadata'->>'role') = 'admin'
      and exists (
        select 1 from public.qss_admin_accounts a
        where a.user_id = auth.uid() and a.is_active = true
          and (
            coalesce((a.permissions->>p_permission)::boolean, false)
            or (
              p_permission in ('question_volumes', 'answer_volumes')
              and not (a.permissions ? 'question_volumes')
              and not (a.permissions ? 'answer_volumes')
              and coalesce((a.permissions->>'past_papers')::boolean, false)
            )
          )
      )
    ), false
  );
$$;

drop policy if exists "QSS volume admin manage" on public.qss_paper_volumes;
create policy "QSS volume admin manage" on public.qss_paper_volumes for all to authenticated
using ((volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (volume_type='answer' and private.has_qss_admin_permission('answer_volumes')))
with check ((volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (volume_type='answer' and private.has_qss_admin_permission('answer_volumes')));

drop policy if exists "QSS volume catalogue" on public.qss_paper_volumes;
create policy "QSS volume catalogue" on public.qss_paper_volumes for select to anon, authenticated
using (is_published=true or (volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (volume_type='answer' and private.has_qss_admin_permission('answer_volumes')) or (volume_type='answer' and private.has_qss_admin_permission('sales')));

drop policy if exists "QSS volume item admin manage" on public.qss_paper_volume_items;
create policy "QSS volume item admin manage" on public.qss_paper_volume_items for all to authenticated
using (exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_paper_volume_items.volume_id and v.volume_type='question' and private.has_qss_admin_permission('question_volumes')))
with check (exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_paper_volume_items.volume_id and v.volume_type='question' and private.has_qss_admin_permission('question_volumes')));

drop policy if exists "QSS volume item catalogue" on public.qss_paper_volume_items;
create policy "QSS volume item catalogue" on public.qss_paper_volume_items for select to anon, authenticated
using (exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_paper_volume_items.volume_id and (v.is_published=true or (v.volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('answer_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('sales')))));

drop policy if exists "QSS answer volume items admin" on public.qss_answer_volume_items;
create policy "QSS answer volume items admin" on public.qss_answer_volume_items for all to authenticated
using (private.has_qss_admin_permission('answer_volumes')) with check (private.has_qss_admin_permission('answer_volumes'));

drop policy if exists "QSS answer volume items read" on public.qss_answer_volume_items;
create policy "QSS answer volume items read" on public.qss_answer_volume_items for select to anon, authenticated
using (exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_answer_volume_items.volume_id and (v.is_published=true or private.has_qss_admin_permission('answer_volumes') or private.has_qss_admin_permission('sales'))));

drop policy if exists "QSS volume purchase admin manage" on public.qss_volume_purchases;
create policy "QSS volume purchase admin manage" on public.qss_volume_purchases for all to authenticated
using (exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_volume_purchases.volume_id and ((v.volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('answer_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('sales')))))
with check (exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_volume_purchases.volume_id and ((v.volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('answer_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('sales')))));

drop policy if exists "QSS volume purchase read" on public.qss_volume_purchases;
create policy "QSS volume purchase read" on public.qss_volume_purchases for select to authenticated
using (user_id=auth.uid() or exists(select 1 from public.qss_paper_volumes v where v.volume_id=qss_volume_purchases.volume_id and ((v.volume_type='question' and private.has_qss_admin_permission('question_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('answer_volumes')) or (v.volume_type='answer' and private.has_qss_admin_permission('sales')))));
