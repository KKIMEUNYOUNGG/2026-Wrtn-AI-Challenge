import { assertMember, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { patchTask } from "@/lib/input";
import { taskMoveError } from "@/lib/rules";
import type { Task } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = (req: Request, ctx: Ctx) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    const p = await body(req, patchTask);
    const [task] = ok(await db().from("tasks").select("*").eq("team_id", me.team_id).eq("id", id)) as Task[];
    if (!task) throw new ApiError(404, "할 일을 찾을 수 없어요. 이미 지워졌을 수 있어요.");

    const patch: Partial<Task> = {};
    if (p.title !== undefined) patch.title = p.title;
    if (p.detail !== undefined) patch.detail = p.detail;
    if (p.startDate !== undefined) patch.start_date = p.startDate;
    if (p.dueDate !== undefined) patch.due_date = p.dueDate;

    const changesWork =
      (p.assigneeId !== undefined && p.assigneeId !== task.assignee_id) ||
      (p.title !== undefined && p.title !== task.title);
    if (task.status === "confirmed" && changesWork) {
      throw new ApiError(400, "확인이 끝난 할 일이에요. 먼저 '진행 중'으로 되돌려 주세요.");
    }
    if (p.assigneeId !== undefined && p.assigneeId !== task.assignee_id) {
      await assertMember(me.team_id, p.assigneeId);
      patch.assignee_id = p.assigneeId;
      patch.status = "todo"; // 담당자가 바뀌면 이전 사람의 완료 표시를 이어받지 않는다
    } else if (p.status !== undefined && p.status !== task.status) {
      const err = taskMoveError(task, p.status, me.id);
      if (err) throw new ApiError(403, err);
      patch.status = p.status;
      const done = p.status === "confirmed";
      patch.confirmed_by = done ? me.id : null;
      patch.confirmed_at = done ? new Date().toISOString() : null;
    }
    if (Object.keys(patch).length === 0) return { ok: true };

    // 그 사이 다른 사람이 상태나 담당자를 바꿨다면 덮어쓰지 않는다.
    let q = db().from("tasks").update(patch).eq("team_id", me.team_id).eq("id", id).eq("status", task.status);
    q = task.assignee_id ? q.eq("assignee_id", task.assignee_id) : q.is("assignee_id", null);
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
