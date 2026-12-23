-- 할 일 하나에 담당자를 여러 명 지정하기 위한 추가 SQL
-- Supabase SQL Editor에 붙여 넣고 Run을 누르세요. 기존 할 일과 담당자는 그대로 남습니다.
-- 여러 번 실행해도 괜찮습니다.

-- 첫 번째 담당자는 기존 assignee_id에 두고, 함께하는 사람을 여기에 둔다.
alter table public.tasks add column if not exists co_assignee_ids uuid[] not null default '{}';
-- 완료를 표시한 사람. 팀원 전원이 담당일 때 이 사람은 완료를 확인할 수 없다.
alter table public.tasks add column if not exists claimed_by uuid references public.members(id) on delete set null;

notify pgrst, 'reload schema';
