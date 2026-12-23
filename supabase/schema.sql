-- TeamLog 데이터베이스 구조
-- Supabase 대시보드 > SQL Editor에 전체를 붙여 넣고 Run을 누르세요.
-- 여러 번 실행해도 기존 데이터는 지워지지 않습니다.

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique,
  due_date date,
  notice_text text not null default '',
  notice_summary text not null default '',
  requirements jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  role text not null default 'member' check (role in ('leader', 'member')),
  pin_hash text not null,
  pin_fails int not null default 0,
  pin_locked_until timestamptz,
  created_at timestamptz not null default now(),
  unique (team_id, name)
);

create table if not exists public.sessions (
  token_hash text primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  detail text not null default '',
  quote text not null default '',
  source text not null default 'manual' check (source in ('notice', 'meeting', 'manual')),
  assignee_id uuid references public.members(id) on delete set null,
  start_date date,
  due_date date,
  -- todo 예정 / doing 진행 중 / claimed 완료 주장 / confirmed 팀원 확인
  status text not null default 'todo' check (status in ('todo', 'doing', 'claimed', 'confirmed')),
  confirmed_by uuid references public.members(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 첫 번째 담당자는 기존 assignee_id에 두고, 함께하는 사람을 여기에 둔다.
alter table public.tasks add column if not exists co_assignee_ids uuid[] not null default '{}';
-- 완료를 표시한 사람. 팀원 전원이 담당일 때 이 사람은 완료를 확인할 수 없다.
alter table public.tasks add column if not exists claimed_by uuid references public.members(id) on delete set null;
-- 담당자가 직접 적는 참고용 진행도. 아직 적지 않았으면 비어 있다. 완료 여부와는 상관없다.
alter table public.tasks add column if not exists progress_percent smallint
  check (progress_percent in (0, 25, 50, 75, 100));

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  kind text not null check (kind in ('kakao', 'memo')),
  title text not null,
  held_on date not null,
  raw_text text not null,
  summary text not null default '',
  decisions jsonb not null default '[]',
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  member_id uuid references public.members(id) on delete set null,
  speaker text not null default '',
  activity text not null check (char_length(activity) between 1 and 200),
  happened_on date,
  -- 대화에 나타난 진행 정도: planned 예정 / doing 진행 중 / done 완료 주장
  progress text not null check (progress in ('planned', 'doing', 'done')),
  quote text not null,
  state text not null default 'pending' check (state in ('pending', 'confirmed', 'rejected')),
  confirmed_by uuid references public.members(id) on delete set null,
  confirmed_at timestamptz,
  edited boolean not null default false,
  task_id uuid references public.tasks(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  content jsonb not null,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 달력에 직접 넣는 회의 일정
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null,
  on_date date not null,
  start_time text not null default '',
  end_time text not null default '',
  created_at timestamptz not null default now()
);

-- 팀원별 시간표
create table if not exists public.schedules (
  member_id uuid primary key references public.members(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  blocks jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

-- AI 호출 기록: 하루 사용량 제한과 성능 검증에 사용 (입력 내용은 저장하지 않음)
create table if not exists public.ai_logs (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  kind text not null,
  ok boolean not null default false,
  model text not null default '',
  ms int not null default 0,
  items int not null default 0,
  dropped int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists members_team on public.members(team_id);
create index if not exists tasks_team on public.tasks(team_id);
create index if not exists meetings_team on public.meetings(team_id);
create index if not exists records_team on public.records(team_id);
create index if not exists reports_team on public.reports(team_id, created_at desc);
create index if not exists events_team on public.events(team_id);
create index if not exists ai_logs_team on public.ai_logs(team_id, created_at desc);

-- 보안: 브라우저에서 직접 접근하지 못하게 막고, 서버(비밀 키)만 사용한다.
do $$
declare t text;
begin
  foreach t in array array['teams','members','sessions','tasks','meetings','records','reports','events','schedules','ai_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- API 서버가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
