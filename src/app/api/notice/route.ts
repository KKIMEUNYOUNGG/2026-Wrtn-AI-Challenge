import { assertMember, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { quoteExists } from "@/lib/evidence";
import { ApiError, body, handle } from "@/lib/http";
import { saveNotice } from "@/lib/input";

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    if (me.role !== "leader") throw new ApiError(403, "과제 공지는 팀장이 등록할 수 있어요.");
    const input = await body(req, saveNotice);
    for (const id of new Set(input.tasks.map((t) => t.assigneeId))) await assertMember(me.team_id, id);

    if (input.tasks.length > 0) {
      ok(
        await db()
          .from("tasks")
          .insert(
            input.tasks.map((t) => {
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
    return { ok: true };
  });
