import { assertMember, requireMe } from "@/lib/auth";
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
    for (const id of new Set(input.tasks.map((t) => t.assigneeId))) await assertMember(me.team_id, id);

    // 응답을 못 받고 다시 누른 경우처럼 똑같은 할 일은 두 번 넣지 않는다.
    const existing = await loadTasks(me.team_id);
    const fresh = input.tasks.filter((t) => !existing.some((e) => isSameTask(t, e)));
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
                assignee_id: t.assigneeId,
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
