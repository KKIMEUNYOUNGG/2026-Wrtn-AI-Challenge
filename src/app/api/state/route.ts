import { requireMe } from "@/lib/auth";
import { handle } from "@/lib/http";
import { loadState } from "@/lib/state";

export const GET = () => handle(async () => loadState(await requireMe()));
