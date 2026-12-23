import { readPicturePage } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { body, handle } from "@/lib/http";
import { captureImage } from "@/lib/input";

export const maxDuration = 120;

/** PDF 한 쪽의 그림 속 내용을 글로 옮겨 돌려준다. 사진은 저장하지 않는다. */
export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    return readPicturePage(me.team_id, await body(req, captureImage));
  });
