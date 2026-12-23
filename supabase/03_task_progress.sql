-- 할 일에 진행도(0, 25, 50, 75, 100%)를 적기 위한 추가 SQL
-- Supabase SQL Editor에 붙여 넣고 Run을 누르세요. 기존 할 일은 그대로 남습니다.
-- 여러 번 실행해도 괜찮습니다.

-- 담당자가 직접 적는 참고용 숫자. 아직 적지 않았으면 비어 있다. 완료 여부와는 상관없다.
alter table public.tasks add column if not exists progress_percent smallint
  check (progress_percent in (0, 25, 50, 75, 100));

notify pgrst, 'reload schema';
