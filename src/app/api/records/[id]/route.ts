import { assertMembers, requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { patchRecord } from "@/lib/input";
import { recordConfirmError } from "@/lib/rules";
import { RECORD_COLS } from "@/lib/state";
import type { ActivityRecord } from "@/lib/types";

/** 근거(원문)는 누구도 고칠 수 없다. 내용을 고치면 다시 확인을 받아야 한다. */
export const PATCH = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const me = await requireMe();
    const { id } = await ctx.params;
    const p = await body(req, patchRecord);
    const [rec] = ok(
      await db().from("records").select(RECORD_COLS).eq("team_id", me.team_id).eq("id", id),
    ) as ActivityRecord[];
    if (!rec) throw new ApiError(404, "기록을 찾을 수 없어요.");

    const patch: Partial<ActivityRecord> = {};
    if (p.memberId !== undefined && p.memberId !== rec.member_id) {
      await assertMembers(me.team_id, p.memberId ? [p.memberId] : []);
      patch.member_id = p.memberId;
    }
    if (p.activity !== undefined && p.activity !== rec.activity) patch.activity = p.activity;
    if (p.happenedOn !== undefined && p.happenedOn !== rec.happened_on) patch.happened_on = p.happenedOn;
    if (p.progress !== undefined && p.progress !== rec.progress) patch.progress = p.progress;

    if (Object.keys(patch).length > 0) {
      Object.assign(patch, { edited: true, state: "pending", confirmed_by: null, confirmed_at: null });
    } else if (p.state && p.state !== rec.state) {
      if (p.state === "confirmed") {
        const err = recordConfirmError(rec, me.id);
        if (err) throw new ApiError(403, err);
      }
      const yes = p.state === "confirmed";
      Object.assign(patch, {
        state: p.state,
        confirmed_by: yes ? me.id : null,
        confirmed_at: yes ? new Date().toISOString() : null,
      });
    } else return { ok: true };

    // 확인하는 사이에 내용이 바뀌었다면 멈춘다.
    let q = db()
      .from("records")
      .update(patch)
      .eq("team_id", me.team_id)
      .eq("id", id)
      .eq("state", rec.state)
      .eq("activity", rec.activity)
      .eq("progress", rec.progress);
    q = rec.member_id ? q.eq("member_id", rec.member_id) : q.is("member_id", null);
    if (ok(await q.select("id")).length === 0) {
      throw new ApiError(409, "방금 다른 팀원이 바꿨어요. 새 내용을 확인하고 다시 눌러 주세요.");
    }
    return { ok: true };
  });
