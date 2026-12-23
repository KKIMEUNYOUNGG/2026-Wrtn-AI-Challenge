export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T = { ok: true }>(path: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: data === undefined ? undefined : { "content-type": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data),
      cache: "no-store",
    });
  } catch {
    throw new RequestError(0, "인터넷 연결을 확인하고 다시 시도해 주세요.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(res.status, json?.error ?? "응답이 늦어지고 있어요. 다시 시도해 주세요.");
  return json as T;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "문제가 생겼어요. 다시 시도해 주세요.");
