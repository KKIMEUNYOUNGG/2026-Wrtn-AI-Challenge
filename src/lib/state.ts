import "server-only";
import type { Me } from "./auth";
import { db, ok } from "./db";
import type { ActivityRecord, Schedule, Meeting, Member, Task, Team, TeamEvent, TeamState } from "./types";

export const RECORD_COLS =
  "id, meeting_id, member_id, speaker, activity, happened_on, progress, quote, state, confirmed_by, confirmed_at, edited, task_id";
const TASK_COLS =
  "id, title, detail, quote, source, assignee_id, start_date, due_date, status, confirmed_by, confirmed_at, created_at";

export const loadTeam = async (id: string) =>
  ok(
    await db()
      .from("teams")
      .select("id, name, invite_code, due_date, notice_text, notice_summary, requirements")
      .eq("id", id),
  )[0] as Team;

export const loadMembers = async (teamId: string) =>
  ok(await db().from("members").select("id, name, role").eq("team_id", teamId).order("created_at")) as Member[];

type TaskRow = Omit<Task, "assignee_ids" | "claimed_by" | "percent"> & {
  assignee_id: string | null;
  co_assignee_ids?: string[];
  claimed_by?: string | null;
  progress_percent?: number | null;
};

export async function loadTasks(teamId: string): Promise<Task[]> {
  const read = (cols: string) =>
    db()
      .from("tasks")
      .select(cols)
      .eq("team_id", teamId)
      .order("due_date", { nullsFirst: false })
      .order("created_at")
      .order("id");
  let res = await read(`${TASK_COLS}, co_assignee_ids, claimed_by, progress_percent`);
  // 03_task_progress.sql이나 02_co_assignees.sql을 아직 실행하지 않았어도 기존 기능은 그대로 쓸 수 있게 한다.
  if (res.error?.code === "42703") res = await read(`${TASK_COLS}, co_assignee_ids, claimed_by`);
  if (res.error?.code === "42703") res = await read(TASK_COLS);
  return (ok(res) as unknown as TaskRow[]).map(({ assignee_id, co_assignee_ids, claimed_by, progress_percent, ...t }) => ({
    ...t,
    assignee_ids: [...new Set([assignee_id, ...(co_assignee_ids ?? [])])].filter((id): id is string => !!id),
    claimed_by: claimed_by ?? null,
    percent: progress_percent,
  }));
}

/** 담당자 목록을 표에 저장할 모양으로 바꾼다. 혼자면 새 칸을 건드리지 않는다. */
export const assigneeCols = (ids: string[], before: string[] = []) => ({
  assignee_id: ids[0] ?? null,
  ...(ids.length > 1 || before.length > 1 ? { co_assignee_ids: ids.slice(1) } : {}),
});

export const loadMeetings = async (teamId: string) =>
  ok(
    await db()
      .from("meetings")
      .select("id, kind, title, held_on, summary, decisions, created_at")
      .eq("team_id", teamId)
      .order("held_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ) as Meeting[];

export const loadRecords = async (teamId: string) =>
  ok(
    await db()
      .from("records")
      .select(RECORD_COLS)
      .eq("team_id", teamId)
      .order("happened_on")
      .order("created_at")
      .order("id"),
  ) as ActivityRecord[];

export async function loadState(me: Me): Promise<TeamState> {
  const t = me.team_id;
  const [team, members, tasks, meetings, records, events, reports, schedules] = await Promise.all([
    loadTeam(t),
    loadMembers(t),
    loadTasks(t),
    loadMeetings(t),
    loadRecords(t),
    db()
      .from("events")
      .select("id, title, on_date, start_time, end_time")
      .eq("team_id", t)
      .order("on_date")
      .order("start_time")
      .then((r) => ok(r) as TeamEvent[]),
    db()
      .from("reports")
      .select("id, content, created_at")
      .eq("team_id", t)
      .order("created_at", { ascending: false })
      .limit(1)
      .then((r) => ok(r) as TeamState["report"][]),
    db()
      .from("schedules")
      .select("member_id, blocks")
      .eq("team_id", t)
      .then((r) => ok(r) as Schedule[]),
  ]);
  return {
    me: { id: me.id, name: me.name, role: me.role },
    team,
    members,
    tasks,
    meetings,
    records,
    events,
    // 다른 팀원에게는 바쁜 시간만 보이고, 수업이나 일정 이름은 보이지 않는다.
    schedules: schedules.map((s) =>
      s.member_id === me.id ? s : { ...s, blocks: s.blocks.map((b) => ({ ...b, label: "" })) },
    ),
    report: reports[0] ?? null,
  };
}
