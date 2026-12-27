drop policy if exists "QSS delegated admin guard" on public.answer_submissions;
create policy "QSS delegated admin guard" on public.answer_submissions as restrictive for all to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') not in ('admin','super_admin') or private.has_qss_admin_permission('submissions') or private.has_qss_admin_permission('answer_volumes'))
with check (coalesce(auth.jwt()->'app_metadata'->>'role','') not in ('admin','super_admin') or private.has_qss_admin_permission('submissions') or private.has_qss_admin_permission('answer_volumes'));

drop policy if exists "QSS answer-volume admins read approved PDF submissions" on public.answer_submissions;
create policy "QSS answer-volume admins read approved PDF submissions" on public.answer_submissions for select to authenticated
using (status='approved' and submission_mode='files' and pdf_path is not null and private.has_qss_admin_permission('answer_volumes'));

drop policy if exists "QSS answer-volume admins insert own answer PDFs" on public.answer_submissions;
create policy "QSS answer-volume admins insert own answer PDFs" on public.answer_submissions for insert to authenticated
with check (user_id=auth.uid() and status='approved' and submission_mode='files' and pdf_path is not null and source_path is not null and private.has_qss_admin_permission('answer_volumes'));

drop policy if exists "QSS answer-volume admins read own created answer PDFs" on public.answer_submissions;
create policy "QSS answer-volume admins read own created answer PDFs" on public.answer_submissions for select to authenticated
using (user_id=auth.uid() and submission_mode='files' and private.has_qss_admin_permission('answer_volumes'));

drop policy if exists "QSS answer-volume admins delete own created answer PDFs" on public.answer_submissions;
create policy "QSS answer-volume admins delete own created answer PDFs" on public.answer_submissions for delete to authenticated
using (user_id=auth.uid() and status='approved' and submission_mode='files' and private.has_qss_admin_permission('answer_volumes'));

drop policy if exists "QSS delegated admin storage guard" on storage.objects;
create policy "QSS delegated admin storage guard" on storage.objects as restrictive for all to authenticated
using (coalesce(auth.jwt()->'app_metadata'->>'role','') not in ('admin','super_admin') or bucket_id not in ('answer-submissions','question-papers') or (bucket_id='answer-submissions' and (private.has_qss_admin_permission('submissions') or private.has_qss_admin_permission('answer_volumes'))) or (bucket_id='question-papers' and private.has_qss_admin_permission('paper_orders')))
with check (coalesce(auth.jwt()->'app_metadata'->>'role','') not in ('admin','super_admin') or bucket_id not in ('answer-submissions','question-papers') or (bucket_id='answer-submissions' and (private.has_qss_admin_permission('submissions') or private.has_qss_admin_permission('answer_volumes'))) or (bucket_id='question-papers' and private.has_qss_admin_permission('paper_orders')));

drop policy if exists "QSS answer-volume admins manage own answer PDF storage" on storage.objects;
create policy "QSS answer-volume admins manage own answer PDF storage" on storage.objects for all to authenticated
using (bucket_id='answer-submissions' and (storage.foldername(name))[1]=auth.uid()::text and private.has_qss_admin_permission('answer_volumes'))
with check (bucket_id='answer-submissions' and (storage.foldername(name))[1]=auth.uid()::text and private.has_qss_admin_permission('answer_volumes'));
