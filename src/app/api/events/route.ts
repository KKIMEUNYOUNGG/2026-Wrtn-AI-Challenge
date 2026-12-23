import { requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { body, handle } from "@/lib/http";
import { createEvent } from "@/lib/input";

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    const e = await body(req, createEvent);
    ok(
      await db().from("events").insert({
        team_id: me.team_id,
        title: e.title,
        on_date: e.onDate,
        start_time: e.startTime,
        end_time: e.endTime,
      }),
    );
    return { ok: true };
  });
