import { analyzeNotice } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { ApiError, body, handle } from "@/lib/http";
import { noticeText } from "@/lib/input";
import { loadTeam } from "@/lib/state";

export const maxDuration = 120;

/** 분석 결과만 돌려준다. 저장은 팀장이 확인하고 고친 뒤 /api/notice에서 한다. */
export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    if (me.role !== "leader") throw new ApiError(403, "과제 공지는 팀장이 등록할 수 있어요.");
    const { text } = await body(req, noticeText);
    return analyzeNotice(await loadTeam(me.team_id), text);
  });
