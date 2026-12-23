import { assertMember, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { createTask } from "@/lib/input";

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    const t = await body(req, createTask);
    await assertMember(me.team_id, t.assigneeId);

    // 회의 기록에서 만든 할 일이면 근거를 기록에서 직접 가져온다.
    let quote = "";
    if (t.recordId) {
      const [rec] = ok(
        await db().from("records").select("quote, task_id").eq("team_id", me.team_id).eq("id", t.recordId),
      );
      if (!rec) throw new ApiError(404, "기록을 찾을 수 없어요.");
      if (rec.task_id) throw new ApiError(409, "이미 할 일로 추가했어요.");
      quote = rec.quote;
    }
    const [task] = ok(
      await db()
        .from("tasks")
        .insert({
          team_id: me.team_id,
          title: t.title,
          detail: t.detail,
          quote,
          source: t.recordId ? "meeting" : "manual",
          assignee_id: t.assigneeId,
          start_date: t.startDate,
          due_date: t.dueDate,
        })
        .select("id"),
    );
    if (t.recordId) {
      ok(await db().from("records").update({ task_id: task.id }).eq("team_id", me.team_id).eq("id", t.recordId));
    }
    return { id: task.id };
  });
