import { describe, expect, it } from "vitest";
import { decodeText, looksBroken, tidyText } from "@/lib/document";

describe("파일에서 글 꺼내기", () => {
  it("UTF-8과 EUC-KR을 모두 읽는다", () => {
    expect(decodeText(new TextEncoder().encode("회의").buffer as ArrayBuffer)).toBe("회의");
    expect(decodeText(new Uint8Array([0xc8, 0xb8, 0xc0, 0xc7]).buffer)).toBe("회의");
  });
  it("나뉜 한글을 합치고 빈 줄을 줄인다", () => {
    expect(tidyText("회의".normalize("NFD") + "  \n\n\n\n끝\n")).toBe("회의\n\n끝");
  });
  it("깨진 글을 알아본다", () => {
    expect(looksBroken("회의 메모 😀 ✅ → 30%")).toBe(false);
    expect(looksBroken("\uE001\uE002\uFFFD 회의")).toBe(true);
  });
});
