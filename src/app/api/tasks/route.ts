import { assertMembers, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { normalize } from "@/lib/evidence";
import { ApiError, body, handle } from "@/lib/http";
import { createTask } from "@/lib/input";
import { assigneeCols, loadRecords } from "@/lib/state";

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    const t = await body(req, createTask);
    await assertMembers(me.team_id, t.assigneeIds);

    // 회의 기록에서 만든 할 일이면 근거를 기록에서 직접 가져온다.
    let quote = "";
    let linked: string[] = [];
    let people = t.assigneeIds;
    if (t.recordId) {
      const all = await loadRecords(me.team_id);
      const rec = all.find((r) => r.id === t.recordId);
      if (!rec) throw new ApiError(404, "기록을 찾을 수 없어요.");
      if (rec.task_id) throw new ApiError(409, "이미 할 일로 추가했어요.");
      quote = rec.quote;
      // 같은 말에서 나온 같은 활동은 여럿이 함께 하기로 한 일이다. 할 일 하나로 묶는다.
      const together = all.filter(
        (r) =>
          r.meeting_id === rec.meeting_id &&
          r.state !== "rejected" &&
          !r.task_id &&
          r.progress === rec.progress &&
          normalize(r.quote) === normalize(rec.quote) &&
          normalize(r.activity) === normalize(rec.activity),
      );
      linked = [...new Set([rec.id, ...together.map((r) => r.id)])];
      people = [...new Set([...people, ...together.flatMap((r) => (r.member_id ? [r.member_id] : []))])];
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
          ...assigneeCols(people),
          start_date: t.startDate,
          due_date: t.dueDate,
        })
        .select("id"),
    );
    if (linked.length > 0) {
      ok(await db().from("records").update({ task_id: task.id }).eq("team_id", me.team_id).in("id", linked));
    }
    return { id: task.id };
  });
