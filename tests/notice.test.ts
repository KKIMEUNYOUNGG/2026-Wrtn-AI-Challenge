import { describe, expect, it } from "vitest";
import { quoteExists } from "@/lib/evidence";
import { EMPTY_FORM, formToText, isTypedNotice, noticeBody, textToForm } from "@/lib/notice";

const form = { ...EMPTY_FORM, name: "기말 과제", due: "2027-01-08", what: "가게 조사하기\n발표 자료 만들기", etc: "모두 발표: 필수" };

describe("직접 적은 공지", () => {
  it("채운 칸만 글로 만들고 다시 칸으로 되돌린다", () => {
    const text = formToText(form);
    expect(text).not.toContain("평가 기준");
    expect(textToForm(text)).toEqual(form);
  });
  it("붙여 넣은 공지와 구분하고, 적은 내용으로 근거를 대조한다", () => {
    const text = formToText(form);
    expect(isTypedNotice(text)).toBe(true);
    expect(isTypedNotice("기말 과제 안내")).toBe(false);
    expect(noticeBody(text).startsWith("과제 이름: 기말 과제")).toBe(true);
    expect(quoteExists(text, "발표 자료 만들기")).toBe(true);
    expect(textToForm("기말 과제 안내")).toEqual(EMPTY_FORM);
  });
});
