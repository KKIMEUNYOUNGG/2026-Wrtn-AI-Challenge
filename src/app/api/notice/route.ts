import { assertMembers, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { isSameTask } from "@/lib/dedupe";
import { quoteExists } from "@/lib/evidence";
import { ApiError, body, handle } from "@/lib/http";
import { saveNotice } from "@/lib/input";
import { loadTasks } from "@/lib/state";

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    if (me.role !== "leader") throw new ApiError(403, "과제 공지는 팀장이 등록할 수 있어요.");
    const input = await body(req, saveNotice);
    await assertMembers(me.team_id, input.tasks.flatMap((t) => t.assigneeIds));

    // 응답을 못 받고 다시 누른 경우처럼 똑같은 할 일은 두 번 넣지 않는다.
    const existing = await loadTasks(me.team_id);
    const fresh = input.tasks.filter((t) => !existing.some((e) => isSameTask(t, e)));
    // 한 번에 넣는 줄들은 칸 구성이 같아야 해서, 함께 맡은 할 일이 하나라도 있으면 모두 맞춘다.
    const shared = fresh.some((t) => t.assigneeIds.length > 1);
    if (fresh.length > 0) {
      ok(
        await db()
          .from("tasks")
          .insert(
            fresh.map((t) => {
              const grounded = t.quote !== "" && quoteExists(input.text, t.quote);
              return {
                team_id: me.team_id,
                title: t.title,
                detail: t.detail,
                quote: grounded ? t.quote : "",
                source: grounded ? "notice" : "manual",
                assignee_id: t.assigneeIds[0] ?? null,
                ...(shared ? { co_assignee_ids: t.assigneeIds.slice(1) } : {}),
                start_date: t.startDate,
                due_date: t.dueDate,
              };
            }),
          ),
      );
    }
    ok(
      await db()
        .from("teams")
        .update({
          notice_text: input.text,
          notice_summary: input.summary,
          due_date: input.dueDate,
          requirements: input.requirements.filter((r) => quoteExists(input.text, r.quote)),
        })
        .eq("id", me.team_id),
    );
    if (input.removeIds.length > 0) {
      // 그 사이 누가 맡거나 시작한 할 일은 지우지 않는다.
      ok(
        await db()
          .from("tasks")
          .delete()
          .eq("team_id", me.team_id)
          .in("id", input.removeIds)
          .eq("source", "notice")
          .eq("status", "todo")
          .is("assignee_id", null),
      );
    }
    return { added: fresh.length };
  });
