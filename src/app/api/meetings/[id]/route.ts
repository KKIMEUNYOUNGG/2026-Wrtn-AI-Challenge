import { requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/** 원문 보기 */
export const GET = (_req: Request, ctx: Ctx) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    const [m] = ok(await db().from("meetings").select("raw_text").eq("team_id", me.team_id).eq("id", id));
    if (!m) throw new ApiError(404, "기록을 찾을 수 없어요.");
    return { text: m.raw_text };
  });

/** 잘못 넣은 자료 지우기. 넣은 사람이나 팀장만 가능하고, 확인된 활동이 있으면 지울 수 없다. */
export const DELETE = (_req: Request, ctx: Ctx) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    const [m] = ok(await db().from("meetings").select("created_by").eq("team_id", me.team_id).eq("id", id));
    if (!m) throw new ApiError(404, "기록을 찾을 수 없어요.");
    if (m.created_by !== me.id && me.role !== "leader") {
      throw new ApiError(403, "자료를 넣은 사람이나 팀장만 지울 수 있어요.");
    }
    const confirmed = ok(await db().from("records").select("id").eq("meeting_id", id).eq("state", "confirmed").limit(1));
    if (confirmed.length > 0) throw new ApiError(400, "이미 확인된 활동이 들어 있어서 지울 수 없어요.");
    ok(await db().from("meetings").delete().eq("team_id", me.team_id).eq("id", id));
    return { ok: true };
  });
