import { requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { handle } from "@/lib/http";

export const DELETE = (_req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    ok(await db().from("events").delete().eq("team_id", me.team_id).eq("id", id));
    return { ok: true };
  });
