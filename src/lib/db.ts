import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http";

let client: SupabaseClient | undefined;

export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) {
    throw new ApiError(503, "데이터베이스가 아직 연결되지 않았어요. SUPABASE_URL과 SUPABASE_SECRET_KEY를 설정해 주세요.");
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/** Supabase 응답에서 오류를 확인하고 데이터만 꺼낸다. */
export function ok<T>(res: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (res.error) {
    if (/co_assignee_ids|claimed_by/.test(res.error.message)) {
      throw new ApiError(503, "담당자를 여러 명 지정하려면 supabase/02_co_assignees.sql을 먼저 실행해 주세요.");
    }
    if (/progress_percent/.test(res.error.message)) {
      throw new ApiError(503, "진행도를 적으려면 supabase/03_task_progress.sql을 먼저 실행해 주세요.");
    }
    if (res.error.code === "22P02") throw new ApiError(404, "찾을 수 없는 항목이에요.");
    console.error("db error", res.error.code, res.error.message);
    if (res.error.code === "42P01" || res.error.code === "PGRST205") {
      throw new ApiError(503, "데이터베이스에 표가 없어요. supabase/schema.sql을 먼저 실행해 주세요.");
    }
    throw new ApiError(500, "저장소와 통신하는 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.");
  }
  return res.data as NonNullable<T>;
}
