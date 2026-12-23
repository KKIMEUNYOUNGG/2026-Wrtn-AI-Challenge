import { readTimetable } from "@/lib/analyze";
import { requireMe } from "@/lib/auth";
import { body, handle } from "@/lib/http";
import { timetableImage } from "@/lib/input";

export const maxDuration = 120;

export const POST = (req: Request) =>
  handle(async () => {
    const me = await requireMe();
    return readTimetable(me.team_id, await body(req, timetableImage));
  });
