drop policy if exists "QSS question-volume admins read past papers" on public.qss_past_papers;
create policy "QSS question-volume admins read past papers" on public.qss_past_papers for select to authenticated
using (private.has_qss_admin_permission('question_volumes'));
