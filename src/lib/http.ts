import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** 모든 API의 공통 오류 처리 */
export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json((await fn()) ?? { ok: true });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "알 수 없는 문제가 생겼어요. 다시 시도해 주세요." }, { status: 500 });
  }
}

export async function body<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  // JSON만 받아 다른 사이트의 양식 전송(CSRF)을 막는다.
  if (!req.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(415, "잘못된 요청이에요.");
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const custom = /[가-힣]/.test(issue?.message ?? "") ? issue.message : "입력한 내용을 다시 확인해 주세요.";
    throw new ApiError(400, custom);
  }
  return parsed.data;
}
