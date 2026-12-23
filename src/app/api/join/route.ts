import { checkPin, hashPin, startSession } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { joinTeam } from "@/lib/input";

const MAX_MEMBERS = 12;

export const POST = (req: Request) =>
  handle(async () => {
    const { code, name, pin } = await body(req, joinTeam);
    const [team] = ok(await db().from("teams").select("id").eq("invite_code", code));
    if (!team) throw new ApiError(404, "초대코드를 찾을 수 없어요. 다시 확인해 주세요.");

    const members = ok(
      await db().from("members").select("id, name, pin_hash, pin_fails, pin_locked_until").eq("team_id", team.id),
    );
    const known = members.find((m) => m.name === name);

    if (known) {
      if (known.pin_locked_until && Date.parse(known.pin_locked_until) > Date.now()) {
        throw new ApiError(429, "비밀번호를 여러 번 틀려서 5분 동안 잠겼어요.");
      }
      if (!checkPin(pin, known.pin_hash)) {
        const fails = known.pin_fails + 1;
        ok(
          await db()
            .from("members")
            .update(
              fails >= 5
                ? { pin_fails: 0, pin_locked_until: new Date(Date.now() + 5 * 60_000).toISOString() }
                : { pin_fails: fails },
            )
            .eq("id", known.id),
        );
        throw new ApiError(403, "이미 있는 이름이에요. 본인이면 비밀번호를 확인하고, 아니면 다른 이름을 써 주세요.");
      }
      ok(await db().from("members").update({ pin_fails: 0, pin_locked_until: null }).eq("id", known.id));
      await startSession(known.id);
      return { ok: true };
    }

    if (members.length >= MAX_MEMBERS) throw new ApiError(400, "한 팀에는 12명까지 들어올 수 있어요.");
    const res = await db().from("members").insert({ team_id: team.id, name, pin_hash: hashPin(pin) }).select("id");
    if (res.error?.code === "23505") throw new ApiError(409, "방금 같은 이름으로 입장한 사람이 있어요.");
    await startSession(ok(res)[0].id);
    return { ok: true };
  });
