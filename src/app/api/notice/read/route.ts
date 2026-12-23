import { readNoticeImage } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { ApiError, body, handle } from "@/lib/http";
import { captureImage } from "@/lib/input";

export const maxDuration = 120;

/** 캡처 속 글자만 읽어 돌려준다. 사진은 저장하지 않고, 팀장이 확인한 글이 원문이 된다. */
export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    if (me.role !== "leader") throw new ApiError(403, "과제 공지는 팀장이 등록할 수 있어요.");
    return readNoticeImage(me.team_id, await body(req, captureImage));
  });
