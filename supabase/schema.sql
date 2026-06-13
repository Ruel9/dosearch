-- ============================================================
-- 학교 문서 검색 시스템 - Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에서 이 파일 전체를 실행하세요.
-- ============================================================

-- 한글 부분일치 검색 성능을 위한 확장
create extension if not exists pg_trgm;

-- ------------------------------------------------------------
-- 1. 사용자 프로필 (auth.users 와 1:1)
-- ------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  school_name text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. 선택 목록 (관리자가 관리)
-- ------------------------------------------------------------
-- 교육청 과
create table public.departments (
  id bigint generated always as identity primary key,
  name text not null unique,
  sort_order int not null default 0
);

-- 학교 부서
create table public.school_departments (
  id bigint generated always as identity primary key,
  name text not null unique,
  sort_order int not null default 0
);

-- ------------------------------------------------------------
-- 3. 문서
-- ------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  storage_path text not null unique,
  file_size bigint not null default 0,
  year int,                                  -- 문서 생산년도
  levels text[] not null default '{}',       -- 구분: 유아/초등/중등/특수 (복수)
  department text,                            -- 교육청 과
  school_department text,                     -- 학교 부서
  school_name text not null,                  -- 등록자 소속 학교 (자동)
  uploader_id uuid references public.profiles (id) on delete set null,
  uploader_name text not null,                -- 생산자 (자동)
  tags text[] not null default '{}',          -- 자유 키워드 태그
  search_text text not null default '',       -- 파일명+태그 결합 (트리거로 자동 갱신)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 검색/필터용 인덱스
create index documents_search_text_trgm on public.documents using gin (search_text gin_trgm_ops);
create index documents_levels_idx on public.documents using gin (levels);
create index documents_tags_idx on public.documents using gin (tags);
create index documents_year_idx on public.documents (year);
create index documents_department_idx on public.documents (department);
create index documents_school_department_idx on public.documents (school_department);
create index documents_school_name_idx on public.documents (school_name);
create index documents_created_at_idx on public.documents (created_at desc);

-- search_text 자동 갱신 트리거
create or replace function public.documents_set_search_text()
returns trigger
language plpgsql
as $$
begin
  new.search_text := new.file_name || ' ' || coalesce(array_to_string(new.tags, ' '), '');
  new.updated_at := now();
  return new;
end;
$$;

create trigger documents_search_text_trigger
before insert or update on public.documents
for each row execute function public.documents_set_search_text();

-- ------------------------------------------------------------
-- 4. 수정 이력
-- ------------------------------------------------------------
create table public.edit_logs (
  id bigint generated always as identity primary key,
  document_id uuid references public.documents (id) on delete cascade,
  user_id uuid,
  user_name text not null,
  action text not null,         -- 'create' | 'update' | 'delete'
  detail jsonb,
  created_at timestamptz not null default now()
);

create index edit_logs_document_idx on public.edit_logs (document_id, created_at desc);

-- ------------------------------------------------------------
-- 5. 태그 자동완성용 RPC
-- ------------------------------------------------------------
create or replace function public.suggest_tags(prefix text)
returns table (tag text, cnt bigint)
language sql
stable
as $$
  select t.tag, count(*) as cnt
  from public.documents d, unnest(d.tags) as t(tag)
  where t.tag ilike '%' || prefix || '%'
  group by t.tag
  order by cnt desc, t.tag
  limit 20;
$$;

-- 등록된 학교 이름 목록 (필터 드롭다운용)
create or replace function public.list_school_names()
returns table (school_name text)
language sql
stable
as $$
  select distinct school_name from public.documents order by school_name;
$$;

-- 등록된 년도 목록 (필터 드롭다운용)
create or replace function public.list_years()
returns table (year int)
language sql
stable
as $$
  select distinct year from public.documents where year is not null order by year desc;
$$;

grant execute on function public.list_school_names() to anon, authenticated;
grant execute on function public.list_years() to anon, authenticated;

-- ------------------------------------------------------------
-- 6. RLS (Row Level Security)
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.school_departments enable row level security;
alter table public.documents enable row level security;
alter table public.edit_logs enable row level security;

-- 관리자 여부 확인 헬퍼
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- profiles: 로그인 사용자는 모든 프로필 조회 가능(이름 표시용), 수정은 관리자만
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);
create policy "profiles_admin_all" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 선택 목록: 조회는 모두(비로그인 포함), 관리는 관리자만
create policy "departments_select_anon" on public.departments
  for select to anon using (true);
create policy "departments_select" on public.departments
  for select to authenticated using (true);
create policy "departments_admin" on public.departments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "school_departments_select_anon" on public.school_departments
  for select to anon using (true);
create policy "school_departments_select" on public.school_departments
  for select to authenticated using (true);
create policy "school_departments_admin" on public.school_departments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- documents: 로그인 사용자는 조회/등록/수정 가능, 삭제는 등록자 본인 또는 관리자
-- 비로그인(anon) 사용자는 검색·다운로드용 읽기만 허용
create policy "documents_select_anon" on public.documents
  for select to anon using (true);
create policy "documents_select" on public.documents
  for select to authenticated using (true);
create policy "documents_insert" on public.documents
  for insert to authenticated with check (auth.uid() = uploader_id);
create policy "documents_update" on public.documents
  for update to authenticated using (true) with check (true);
create policy "documents_delete" on public.documents
  for delete to authenticated using (auth.uid() = uploader_id or public.is_admin());

-- edit_logs: 조회/기록은 로그인 사용자 모두
create policy "edit_logs_select" on public.edit_logs
  for select to authenticated using (true);
create policy "edit_logs_insert" on public.edit_logs
  for insert to authenticated with check (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 7. Storage 버킷 (파일 저장소)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "documents_bucket_read" on storage.objects
  for select to authenticated using (bucket_id = 'documents');
create policy "documents_bucket_read_anon" on storage.objects
  for select to anon using (bucket_id = 'documents');
create policy "documents_bucket_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'documents');
create policy "documents_bucket_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'documents' and (owner = auth.uid() or public.is_admin()));

-- ------------------------------------------------------------
-- 8. 기본 선택 목록 데이터 (필요에 맞게 수정하세요)
-- ------------------------------------------------------------
insert into public.departments (name, sort_order) values
  ('초등교육과', 1), ('중등교육과', 2), ('유아특수교육과', 3),
  ('교육과정운영과', 4), ('민주시민교육과', 5), ('교원인사과', 6),
  ('행정과', 7), ('감사관', 8), ('기타', 99)
on conflict (name) do nothing;

insert into public.school_departments (name, sort_order) values
  ('교무부', 1), ('연구부', 2), ('생활지도부', 3), ('정보부', 4),
  ('과학부', 5), ('체육부', 6), ('보건실', 7), ('행정실', 8), ('기타', 99)
on conflict (name) do nothing;
