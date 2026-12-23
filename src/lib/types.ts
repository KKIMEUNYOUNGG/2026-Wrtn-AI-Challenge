export type TaskStatus = "todo" | "doing" | "claimed" | "confirmed";
export type Progress = "planned" | "doing" | "done";
export type RecordState = "pending" | "confirmed" | "rejected";
export type Quoted = { text: string; quote: string };

export type Member = { id: string; name: string; role: "leader" | "member" };

export type Team = {
  id: string;
  name: string;
  invite_code: string;
  due_date: string | null;
  notice_text: string;
  notice_summary: string;
  requirements: Quoted[];
};

export type Task = {
  id: string;
  title: string;
  detail: string;
  quote: string;
  source: "notice" | "meeting" | "manual";
  /** 담당자. 여러 명이면 함께 맡은 것이다. */
  assignee_ids: string[];
  claimed_by: string | null;
  start_date: string | null;
  due_date: string | null;
  status: TaskStatus;
  /** 담당자가 직접 적은 진행도. null은 아직 안 적음, undefined는 표에 칸이 없음(03_task_progress.sql 실행 전). */
  percent?: number | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
};

export type Meeting = {
  id: string;
  kind: "kakao" | "memo";
  title: string;
  held_on: string;
  summary: string;
  decisions: Quoted[];
  created_at: string;
};

export type ActivityRecord = {
  id: string;
  meeting_id: string;
  member_id: string | null;
  speaker: string;
  activity: string;
  happened_on: string | null;
  progress: Progress;
  quote: string;
  state: RecordState;
  confirmed_by: string | null;
  confirmed_at: string | null;
  edited: boolean;
  task_id: string | null;
};

export type TeamEvent = {
  id: string;
  title: string;
  on_date: string;
  start_time: string;
  end_time: string;
};

/** 매주 반복되는 바쁜 시간. day는 월=0 ... 일=6 */
/** date가 있으면 그날 하루만, 없으면 매주 그 요일에 있는 일정 */
export type Block = { day: number; start: string; end: string; label: string; date?: string };
export type Schedule = { member_id: string; blocks: Block[] };

/** 보고서 문장에 붙는 근거. 보고서를 만든 시점의 내용을 그대로 보관한다. */
export type Evidence = {
  ref: string;
  memberId: string;
  date: string | null;
  activity: string;
  progress: Progress;
  quote: string;
  source: string;
  confirmedBy: string;
};

export type Sentence = { text: string; refs: string[] };

export type ReportContent = {
  teamName: string;
  summary: string;
  /** 과제 내용이 교수님의 원문이 아니라 팀원이 직접 적은 것인지 */
  typedNotice?: boolean;
  dueDate: string | null;
  createdOn: string;
  overview: Sentence[];
  members: {
    id: string;
    name: string;
    role: Sentence | null;
    highlights: Sentence[];
    script: Sentence[];
  }[];
  evidence: Evidence[];
  droppedSentences: number;
  pendingRecords: number;
};

export type Report = { id: string; content: ReportContent; created_at: string };

export type TeamState = {
  me: Member;
  team: Team;
  members: Member[];
  tasks: Task[];
  meetings: Meeting[];
  records: ActivityRecord[];
  events: TeamEvent[];
  schedules: Schedule[];
  report: Report | null;
};

export type NoticeDraft = {
  summary: string;
  dueDate: string;
  requirements: Quoted[];
  tasks: {
    title: string;
    detail: string;
    quote: string;
    startDate: string;
    dueDate: string;
  }[];
  dropped: number;
};
