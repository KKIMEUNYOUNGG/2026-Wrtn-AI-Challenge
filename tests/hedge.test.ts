import { describe, expect, it } from "vitest";
import { firstSuccess } from "@/lib/hedge";

const after = <T>(ms: number, value: T) => () => new Promise<T>((r) => setTimeout(() => r(value), ms));
const fail = (message: string) => async () => {
  throw new Error(message);
};

describe("AI 응답이 늦을 때", () => {
  it("첫 모델이 멈추면 다음 모델의 답을 쓰고 첫 요청은 끊는다", async () => {
    let aborted = false;
    const hang = (signal: AbortSignal) =>
      new Promise<string>(() => signal.addEventListener("abort", () => (aborted = true)));
    expect(await firstSuccess([hang, after(5, "둘째")], { waitMs: 10 })).toBe("둘째");
    expect(aborted).toBe(true);
  });
  it("늦더라도 첫 모델이 먼저 답하면 그 답을 쓴다", async () => {
    expect(await firstSuccess([after(20, "첫째"), after(100, "둘째")], { waitMs: 10 })).toBe("첫째");
  });
  it("실패하면 기다리지 않고 넘어가고, 모두 실패하면 오류를 낸다", async () => {
    expect(await firstSuccess([fail("x"), after(1, "둘째")], { waitMs: 5000 })).toBe("둘째");
    await expect(firstSuccess([fail("x"), fail("y")], { waitMs: 5000 })).rejects.toThrow("y");
  });
  it("키 오류면 더 시도하지 않는다", async () => {
    let called = false;
    const second = async () => ((called = true), "둘째");
    await expect(firstSuccess([fail("키"), second], { waitMs: 5000, fatal: () => true })).rejects.toThrow("키");
    expect(called).toBe(false);
  });
});
