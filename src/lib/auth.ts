import "server-only";
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db, ok } from "./db";
import { ApiError } from "./http";
import type { Member } from "./types";

const COOKIE = "teamlog_session";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

export function checkPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(pin, salt, 32), Buffer.from(hash, "hex"));
}

// 헷갈리는 글자(0/O, 1/I/L)는 뺐다.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newInviteCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export async function startSession(memberId: string) {
  const token = randomBytes(32).toString("base64url");
  ok(await db().from("sessions").insert({ token_hash: sha(token), member_id: memberId }));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 120,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) ok(await db().from("sessions").delete().eq("token_hash", sha(token)));
  jar.delete(COOKIE);
}

export type Me = Member & { team_id: string };

/** 로그인한 팀원을 찾는다. 이후 모든 조회는 이 사람의 team_id로 제한한다. */
export async function requireMe(): Promise<Me> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) throw new ApiError(401, "팀에 먼저 입장해 주세요.");
  const rows = ok(
    await db().from("sessions").select("members(id, name, role, team_id)").eq("token_hash", sha(token)),
  ) as unknown as { members: Me }[];
  if (!rows[0]) throw new ApiError(401, "다시 입장해 주세요.");
  return rows[0].members;
}

export async function assertMembers(teamId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return;
  const rows = ok(await db().from("members").select("id").eq("team_id", teamId).in("id", unique));
  if (rows.length !== unique.length) throw new ApiError(400, "우리 팀에 없는 팀원이에요.");
}
