-- ============================================================
-- 비로그인 검색·다운로드 허용 (기존 DB에 적용)
-- Supabase 대시보드 > SQL Editor 에서 실행하세요.
-- ============================================================

-- documents 읽기
create policy "documents_select_anon" on public.documents
  for select to anon using (true);

-- 필터 드롭다운용 선택 목록 읽기
create policy "departments_select_anon" on public.departments
  for select to anon using (true);

create policy "school_departments_select_anon" on public.school_departments
  for select to anon using (true);

-- 파일 다운로드용 storage 읽기
create policy "documents_bucket_read_anon" on storage.objects
  for select to anon using (bucket_id = 'documents');

-- 필터 RPC 실행 권한
grant execute on function public.list_school_names() to anon, authenticated;
grant execute on function public.list_years() to anon, authenticated;
