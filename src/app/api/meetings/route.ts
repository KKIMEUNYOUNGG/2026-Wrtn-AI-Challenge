import { analyzeMeeting } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { shortDate } from "@/lib/dates";
import { db, ok } from "@/lib/db";
import { body, handle } from "@/lib/http";
import { createMeeting } from "@/lib/input";
import { loadMembers, loadTeam } from "@/lib/state";

export const maxDuration = 120;

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    const input = await body(req, createMeeting);
    const [team, members] = await Promise.all([loadTeam(me.team_id), loadMembers(me.team_id)]);
    const out = await analyzeMeeting(team, members, input);

    const title = input.title || `${shortDate(input.heldOn)} ${input.kind === "kakao" ? "카톡 대화" : "회의 메모"}`;
    const [meeting] = ok(
      await db()
        .from("meetings")
        .insert({
          team_id: me.team_id,
          kind: input.kind,
          title,
          held_on: input.heldOn,
          raw_text: input.text,
          summary: out.summary,
          decisions: out.decisions,
          created_by: me.id,
        })
        .select("id"),
    );
    if (out.activities.length > 0) {
      const res = await db()
        .from("records")
        .insert(out.activities.map((a) => ({ ...a, team_id: me.team_id, meeting_id: meeting.id })));
      if (res.error) await db().from("meetings").delete().eq("id", meeting.id); // 반쪽만 저장되지 않게
      ok(res);
    }
    return { id: meeting.id, found: out.activities.length, dropped: out.dropped };
  });
