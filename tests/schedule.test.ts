import { describe, expect, it } from "vitest";
import { almostFree, DAYS, suggestWithoutOne, commonFree, dayOf, isBlock, suggestMeetings, daySlots, toTime } from "@/lib/schedule";

const b = (day: number, start: string, end: string) => ({ day, start, end, label: "" });

describe("공통 가능 시간", () => {
  it("여러 명의 겹치는 수업을 모두 뺀다", () => {
    const a = [b(0, "09:00", "10:30"), b(0, "13:00", "15:00")];
    const c = [b(0, "10:00", "12:00"), b(0, "14:00", "16:30"), b(1, "09:00", "22:00")];
    expect(commonFree([a, c], 0, 60)).toEqual([
      { start: 720, end: 780 },
      { start: 990, end: 1320 },
    ]);
    expect(commonFree([a, c], 1, 60)).toEqual([]);
  });
  it("영업 시간 밖의 일정이 있어도 9시~22시만 계산한다", () => {
    expect(commonFree([[b(2, "07:00", "09:30"), b(2, "21:30", "23:00")]], 2, 60)).toEqual([{ start: 570, end: 1290 }]);
    expect(commonFree([[b(2, "22:30", "23:30")]], 2, 60)).toEqual([{ start: 540, end: 1320 }]);
  });
  it("요일은 월요일이 0이다", () => {
    expect([dayOf("2026-12-21"), dayOf("2026-12-23"), dayOf("2026-12-27")]).toEqual([0, 2, 6]);
  });
  it("잘못된 시간을 거른다", () => {
    expect(isBlock(b(0, "10:00", "09:00"))).toBe(false);
    expect(isBlock(b(0, "25:00", "26:00"))).toBe(false);
    expect(isBlock(b(7, "09:00", "10:00"))).toBe(false);
  });
});

describe("회의 추천", () => {
  // 2026-12-23은 수요일
  it("지난 시간과 이미 잡힌 회의를 피하고 평일을 먼저 고른다", () => {
    const got = suggestMeetings(
      [[b(3, "09:00", "11:00")]],
      [{ on_date: "2026-12-25", start_time: "09:00", end_time: "10:00" }],
      60,
      "2026-12-23",
      14 * 60 + 10,
    );
    expect(got).toEqual([
      { date: "2026-12-23", start: "15:00", end: "16:00" },
      { date: "2026-12-24", start: "11:00", end: "12:00" },
      { date: "2026-12-25", start: "10:00", end: "11:00" },
    ]);
  });
  it("비는 시간이 없으면 추천하지 않는다", () => {
    const full = Array.from({ length: 7 }, (_, d) => b(d, "09:00", "22:00"));
    expect(suggestMeetings([full], [], 60, "2026-12-23", 0)).toEqual([]);
  });
});

describe("하루만 있는 일정", () => {
  it("그날의 추천에서만 빼고 요일별 계산에는 넣지 않는다", () => {
    const once = [[{ day: 0, date: "2027-01-04", start: "09:00", end: "20:00", label: "" }]];
    expect(commonFree(once, 0, 60)).toEqual([{ start: 540, end: 1320 }]);
    expect(suggestMeetings(once, [], 60, "2027-01-04", 0)[0]).toEqual({ date: "2027-01-04", start: "20:00", end: "21:00" });
    expect(suggestMeetings(once, [], 60, "2027-01-11", 0)[0]).toEqual({ date: "2027-01-11", start: "09:00", end: "10:00" });
  });
});

describe("daySlots", () => {
  const b = (day: number, start: string, end: string, date?: string) => ({ day, start, end, label: "", ...(date ? { date } : {}) });
  const people = [
    { name: "하늘", blocks: [b(3, "10:00", "12:00"), b(3, "19:00", "23:00", "2026-12-24")] },
    { name: "도윤", blocks: [b(3, "11:00", "13:00"), b(3, "08:00", "09:30")] },
  ];
  it("비는 사람이 바뀔 때마다 나눈다", () => {
    expect(daySlots(people, "2026-12-24").map((s) => [toTime(s.start), toTime(s.end), s.free.join()])).toEqual([
      ["09:00", "09:30", "하늘"],
      ["09:30", "10:00", "하늘,도윤"],
      ["10:00", "11:00", "도윤"],
      ["11:00", "12:00", ""],
      ["12:00", "13:00", "하늘"],
      ["13:00", "19:00", "하늘,도윤"],
      ["19:00", "22:00", "도윤"],
    ]);
  });
  it("하루만 있는 일정은 다른 주에 넣지 않는다", () => {
    expect(daySlots(people, "2026-12-31").at(-1)).toMatchObject({ start: 13 * 60, end: 22 * 60 });
  });
});

describe("한 명만 안 되는 시간", () => {
  const all = (skip: string) => DAYS.map((_, day) => ({ day, start: "09:00", end: skip, label: "" }));
  const people = [
    { name: "하늘", blocks: [...all("15:00")] },
    { name: "도윤", blocks: DAYS.map((_, day) => ({ day, start: "15:00", end: "22:00", label: "" })) },
    { name: "서연", blocks: [] },
  ];
  it("모두 비는 시간이 없으면 빠지는 사람과 함께 알려 준다", () => {
    expect(suggestMeetings(people.map((p) => p.blocks), [], 60, "2026-12-23", 0)).toEqual([]);
    expect(suggestWithoutOne(people, [], 60, "2026-12-23", 0)[0]).toEqual({ date: "2026-12-23", start: "09:00", end: "10:00", missing: "하늘" });
  });
  it("두 명 팀에는 추천하지 않는다", () => {
    expect(suggestWithoutOne(people.slice(0, 2), [], 60, "2026-12-23", 0)).toEqual([]);
  });
  it("회의 길이보다 짧은 시간은 빼고, 이어지는 시간은 합친다", () => {
    const slots = [
      { start: 540, end: 570, free: ["하늘", "서연"] },
      { start: 570, end: 600, free: ["하늘", "도윤", "서연"] },
      { start: 600, end: 700, free: ["서연"] },
      { start: 700, end: 730, free: ["하늘", "도윤"] },
    ];
    expect(almostFree(slots, ["하늘", "도윤", "서연"], 60)).toEqual([{ start: 540, end: 600 }]);
  });
});
