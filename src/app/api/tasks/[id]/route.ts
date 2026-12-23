import { assertMembers, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { patchTask } from "@/lib/input";
import { percentError, statusAfterReassign, taskMoveError } from "@/lib/rules";
import { assigneeCols, loadMembers, loadTasks } from "@/lib/state";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = (req: Request, ctx: Ctx) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    const p = await body(req, patchTask);
    const [tasks, members] = await Promise.all([loadTasks(me.team_id), loadMembers(me.team_id)]);
    const task = tasks.find((t) => t.id === id);
    if (!task) throw new ApiError(404, "할 일을 찾을 수 없어요. 이미 지워졌을 수 있어요.");

    const patch: Record<string, unknown> = {};
    if (p.title !== undefined) patch.title = p.title;
    if (p.detail !== undefined) patch.detail = p.detail;
    if (p.startDate !== undefined) patch.start_date = p.startDate;
    if (p.dueDate !== undefined) patch.due_date = p.dueDate;

    const before = task.assignee_ids;
    const people = p.assigneeIds;
    const reassign = people !== undefined && (people.length !== before.length || people.some((x) => !before.includes(x)));
    if (task.status === "confirmed" && (reassign || (p.title !== undefined && p.title !== task.title))) {
      throw new ApiError(400, "확인이 끝난 할 일이에요. 먼저 '진행 중'으로 되돌려 주세요.");
    }
    // 혼자 맡은 일은 완료한 사람이 곧 담당자라서, 새 칸이 없는 표에서도 동작한다.
    const shared = before.length > 1;
    if (reassign) {
      await assertMembers(me.team_id, people);
      Object.assign(patch, assigneeCols(people, before));
      patch.status = statusAfterReassign(task.status, before, people);
      if (task.claimed_by) patch.claimed_by = null;
      // 새 담당자가 이전 담당자의 진행도를 이어받지 않게 한다.
      if (patch.status === "todo" && task.percent != null) patch.progress_percent = null;
    } else if (p.status !== undefined && p.status !== task.status) {
      const err = taskMoveError(task, p.status, me.id, members.map((m) => m.id));
      if (err) throw new ApiError(403, err);
      patch.status = p.status;
      const done = p.status === "confirmed";
      patch.confirmed_by = done ? me.id : null;
      patch.confirmed_at = done ? new Date().toISOString() : null;
      if (p.status === "claimed" && shared) patch.claimed_by = me.id;
      else if (!done && task.claimed_by) patch.claimed_by = null;
    }
    if (p.percent !== undefined) {
      const err = percentError(task, me.id);
      if (err) throw new ApiError(403, err);
      patch.progress_percent = p.percent;
    }
    if (Object.keys(patch).length === 0) return { ok: true };

    // 그 사이 다른 사람이 상태나 담당자를 바꿨다면 덮어쓰지 않는다.
    let q = db().from("tasks").update(patch).eq("team_id", me.team_id).eq("id", id).eq("status", task.status);
    q = before[0] ? q.eq("assignee_id", before[0]) : q.is("assignee_id", null);
    if (shared) q = q.filter("co_assignee_ids", "eq", `{${before.slice(1).join(",")}}`);
    if (ok(await q.select("id")).length === 0) {
      throw new ApiError(409, "방금 다른 팀원이 바꿨어요. 새 내용을 확인하고 다시 눌러 주세요.");
    }
    return { ok: true };
  });

export const DELETE = (_req: Request, ctx: Ctx) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    const gone = ok(
      await db()
        .from("tasks")
        .delete()
        .eq("team_id", me.team_id)
        .eq("id", id)
        .neq("status", "confirmed")
        .select("id"),
    );
    if (gone.length === 0) throw new ApiError(400, "확인이 끝난 할 일은 지울 수 없어요.");
    return { ok: true };
  });
