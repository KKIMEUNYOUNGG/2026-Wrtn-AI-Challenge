import type { Evidence, Sentence } from "./types";

/** 띄어쓰기, 줄바꿈, 따옴표 모양 차이는 무시하고 비교한다. */
export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[“”„‟"'‘’`]/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

/** AI가 제시한 근거가 실제 원문에 그대로 있는지 프로그램이 확인한다. */
export function quoteExists(source: string, quote: string): boolean {
  const q = normalize(quote);
  return q.length >= 2 && normalize(source).includes(q);
}

/** 원문에 근거가 있는 항목만 남기고, 걸러 낸 개수를 돌려준다. */
export function keepQuoted<T extends { quote: string }>(source: string, items: T[]) {
  const kept = items.filter((i) => quoteExists(source, i.quote));
  return { kept, dropped: items.length - kept.length };
}

/**
 * 보고서 문장 검증: 근거 번호가 없거나, 존재하지 않는 번호를 쓰거나,
 * 다른 사람의 근거를 가져다 쓴 문장은 버린다.
 */
export function keepGrounded(sentences: Sentence[], evidence: Evidence[], memberId?: string) {
  const byRef = new Map(evidence.map((e) => [e.ref, e]));
  const kept = sentences.filter(
    (s) =>
      s.text.trim() !== "" &&
      s.refs.length > 0 &&
      s.refs.every((r) => {
        const e = byRef.get(r);
        return !!e && (memberId === undefined || e.memberId === memberId);
      }),
  );
  return { kept, dropped: sentences.length - kept.length };
}
