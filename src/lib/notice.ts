import { isDate } from "./dates";

/** 직접 적은 공지의 첫 줄. 교수님의 원문이 아님을 나중에도 알 수 있게 글과 함께 저장한다. */
const TYPED = "[팀원이 직접 적은 과제 내용]";

export type NoticeForm = {
  name: string;
  due: string;
  what: string;
  format: string;
  grading: string;
  etc: string;
};

export const EMPTY_FORM: NoticeForm = { name: "", due: "", what: "", format: "", grading: "", etc: "" };

const LABELS: [keyof NoticeForm, string][] = [
  ["name", "과제 이름"],
  ["due", "제출일"],
  ["what", "해야 할 것"],
  ["format", "분량과 형식"],
  ["grading", "평가 기준"],
  ["etc", "그 밖에 들은 말"],
];

export const isTypedNotice = (text: string) => text.startsWith(TYPED);

/** 화면에 보여 줄 때는 첫 줄 표시를 뺀다. */
export const noticeBody = (text: string) => (isTypedNotice(text) ? text.slice(TYPED.length).trimStart() : text);

/** 채운 칸만 글로 만든다. 이 글이 근거를 대조하는 원문이 된다. */
export function formToText(form: NoticeForm): string {
  const lines = LABELS.filter(([key]) => form[key].trim()).map(([key, label]) => `${label}: ${form[key].trim()}`);
  return [TYPED, ...lines].join("\n");
}

/** 저장한 글을 다시 고칠 수 있게 칸으로 되돌린다. */
export function textToForm(text: string): NoticeForm {
  const form = { ...EMPTY_FORM };
  if (!isTypedNotice(text)) return form;
  let key: keyof NoticeForm | null = null;
  for (const line of noticeBody(text).split("\n")) {
    const hit = LABELS.find(([k, label]) => line.startsWith(`${label}: `) && !form[k]);
    if (hit) {
      key = hit[0];
      form[key] = line.slice(hit[1].length + 2);
    } else if (key) form[key] += `\n${line}`;
  }
  if (!isDate(form.due)) form.due = "";
  return form;
}
