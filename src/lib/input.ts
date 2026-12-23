import { z } from "zod";
import { isDate } from "./dates";
import { MAX_TEXT } from "./limits";
import { isBlock } from "./schedule";

const date = z.string().refine(isDate, "날짜를 다시 확인해 주세요.");
const time = z.string().regex(/^(\d{2}:\d{2})?$/, "시간을 다시 확인해 주세요.");
const quoted = z.object({ text: z.string().max(200), quote: z.string().max(500) });

export const pinField = z.string().regex(/^\d{4}$/, "비밀번호는 숫자 4자리로 적어 주세요.");
export const nameField = z.string().trim().min(1, "이름을 적어 주세요.").max(20, "이름은 20자까지 쓸 수 있어요.");

const longText = z
  .string()
  .trim()
  .min(10, "내용이 너무 짧아요. 원문을 붙여 넣어 주세요.")
  .max(MAX_TEXT, "내용이 너무 길어요. 20,000자까지 나눠서 넣어 주세요.");

export const createTeam = z.object({
  teamName: z.string().trim().min(1, "프로젝트 이름을 적어 주세요.").max(40, "프로젝트 이름은 40자까지 쓸 수 있어요."),
  name: nameField,
  pin: pinField,
});

export const joinTeam = z.object({
  code: z
    .string()
    .transform((s) => s.trim().toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{6}$/, "초대코드는 6자리예요.")),
  name: nameField,
  pin: pinField,
});

export const noticeText = z.object({ text: longText });

const people = z.array(z.uuid()).max(12).transform((ids) => [...new Set(ids)]);

const newTask = z.object({
  title: z.string().trim().min(1, "할 일 이름을 적어 주세요.").max(80, "할 일 이름은 80자까지 쓸 수 있어요."),
  detail: z.string().trim().max(300).default(""),
  quote: z.string().max(500).default(""),
  startDate: date.nullable().default(null),
  dueDate: date.nullable().default(null),
  assigneeIds: people.default([]),
});

export const saveNotice = z.object({
  text: longText,
  summary: z.string().max(500),
  dueDate: date.nullable(),
  requirements: z.array(quoted).max(20),
  tasks: z.array(newTask).max(20),
  removeIds: z.array(z.uuid()).max(100).default([]),
});

export const createTask = newTask.extend({ recordId: z.uuid().optional() });

export const patchTask = z.object({
  title: newTask.shape.title.optional(),
  detail: z.string().trim().max(300).optional(),
  startDate: date.nullable().optional(),
  dueDate: date.nullable().optional(),
  assigneeIds: people.optional(),
  status: z.enum(["todo", "doing", "claimed", "confirmed"]).optional(),
  percent: z.union([z.literal(0), z.literal(25), z.literal(50), z.literal(75), z.literal(100)]).optional(),
});

export const createMeeting = z.object({
  kind: z.enum(["kakao", "memo"]),
  title: z.string().trim().max(60).default(""),
  heldOn: date,
  text: longText,
});

export const patchRecord = z.object({
  memberId: z.uuid().nullable().optional(),
  activity: z.string().trim().min(1, "활동 내용을 적어 주세요.").max(200, "활동 내용은 200자까지 쓸 수 있어요.").optional(),
  happenedOn: date.nullable().optional(),
  progress: z.enum(["planned", "doing", "done"]).optional(),
  state: z.enum(["pending", "confirmed", "rejected"]).optional(),
});

export const captureImage = z.object({
  mime: z.enum(["image/jpeg", "image/png", "image/webp"], "사진 파일만 넣을 수 있어요."),
  // Vercel이 받을 수 있는 크기(4.5MB) 안쪽으로 제한
  data: z.string().max(4_000_000, "사진이 너무 커요.").regex(/^[A-Za-z0-9+/]+=*$/, "사진을 읽지 못했어요."),
});

export const saveSchedule = z.object({
  blocks: z
    .array(
      z
        .object({ day: z.number(), start: z.string(), end: z.string(), label: z.string().trim().max(40), date: date.optional() })
        .refine(isBlock, "끝나는 시간이 시작 시간보다 늦어야 해요."),
    )
    .max(80),
});

export const createEvent = z.object({
  title: z.string().trim().min(1, "일정 이름을 적어 주세요.").max(60),
  onDate: date,
  startTime: time.default(""),
  endTime: time.default(""),
});

export const reportForm = z.object({ form: z.string().trim().min(2, "양식의 항목을 적어 주세요.").max(3000, "양식은 3,000자까지 넣을 수 있어요.") });
