import { hashPin, newInviteCode, startSession } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { createTeam } from "@/lib/input";

export const POST = (req: Request) =>
  handle(async () => {
    const { teamName, name, pin } = await body(req, createTeam);
    for (let i = 0; i < 5; i++) {
      const res = await db().from("teams").insert({ name: teamName, invite_code: newInviteCode() }).select("id");
      if (res.error?.code === "23505") continue; // 초대코드가 겹치면 새로 만든다
      const [team] = ok(res);
      const [me] = ok(
        await db()
          .from("members")
          .insert({ team_id: team.id, name, role: "leader", pin_hash: hashPin(pin) })
          .select("id"),
      );
      await startSession(me.id);
      return { ok: true };
    }
    throw new ApiError(500, "초대코드를 만들지 못했어요. 다시 시도해 주세요.");
  });
