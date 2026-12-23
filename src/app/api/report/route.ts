import { collectEvidence, writeReport } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { loadMeetings, loadMembers, loadRecords, loadTasks, loadTeam } from "@/lib/state";

export const maxDuration = 120;

export const POST = () =>
  handle(async () => {
    const me = await requireMe();
    const t = me.team_id;
    const [team, members, tasks, meetings, records] = await Promise.all([
      loadTeam(t),
      loadMembers(t),
      loadTasks(t),
      loadMeetings(t),
      loadRecords(t),
    ]);
    const evidence = collectEvidence(
      records.filter((r) => r.state === "confirmed"),
      tasks,
      meetings,
      members,
    );
    if (evidence.length === 0) {
      throw new ApiError(400, "팀원이 확인한 활동이 아직 없어요. 활동을 먼저 확인해 주세요.");
    }
    const pending = records.filter((r) => r.state === "pending").length;
    const content = await writeReport(team, members, evidence, pending);
    ok(await db().from("reports").insert({ team_id: t, content, created_by: me.id }));
    return { ok: true };
  });
