import { describe, expect, it } from "vitest";
import { decodeText, looksBroken, repeatedEdges, tidyText } from "@/lib/document";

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
  it("쪽마다 되풀이되는 제목과 쪽 번호만 찾는다", () => {
    const page = (n: number) => ({
      height: 842,
      items: [
        { text: `${n}번째 본문`, y: 400 },
        { text: "가나다"[n % 3] + " 이야기로 끝", y: 40 },
        { text: "회의록 ", y: 31 },
        { text: `${n}`, y: 31 },
      ],
    });
    expect(repeatedEdges([page(1), page(2), page(12)]).map((s) => [...s])).toEqual([[2, 3], [2, 3], [2, 3]]);
    expect(repeatedEdges([page(1)])[0].size).toBe(0);
  });
});
