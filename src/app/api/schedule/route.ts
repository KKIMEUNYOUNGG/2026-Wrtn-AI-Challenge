import { requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { body, handle } from "@/lib/http";
import { saveSchedule } from "@/lib/input";

/** 본인 시간표만 저장할 수 있다. */
export const PUT = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    const { blocks } = await body(req, saveSchedule);
    ok(
      await db()
        .from("schedules")
        .upsert({ member_id: me.id, team_id: me.team_id, blocks, updated_at: new Date().toISOString() }),
    );
    return { ok: true };
  });
