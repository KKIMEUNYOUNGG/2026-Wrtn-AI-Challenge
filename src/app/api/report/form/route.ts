import { fillForm } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { db, ok } from "@/lib/db";
import { ApiError, body, handle } from "@/lib/http";
import { reportForm } from "@/lib/input";
import type { ReportContent } from "@/lib/types";

export const maxDuration = 120;

/** 교수님 양식의 항목을 가장 최근 보고서의 확인된 기록으로 채운다. 결과는 저장하지 않는다. */
export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    const { form } = await body(req, reportForm);
    const [report] = ok(
      await db()
        .from("reports")
        .select("content")
        .eq("team_id", me.team_id)
        .order("created_at", { ascending: false })
        .limit(1),
    ) as { content: ReportContent }[];
    if (!report) throw new ApiError(400, "보고서를 먼저 만들어 주세요.");
    return fillForm(me.team_id, report.content, form);
  });
