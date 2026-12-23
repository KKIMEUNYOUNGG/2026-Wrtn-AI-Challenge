@AGENTS.md

# 팀로그 작업 규칙

- 화면 문구는 쉬운 한국어로 쓴다.
- 키와 비밀번호는 환경변수로만 다룬다. 저장소는 공개다.
- DB 접근은 서버(`src/lib/db.ts`)에서만 하고, 모든 조회를 `team_id`로 제한한다.
- AI 결과는 `src/lib/evidence.ts`의 원문 대조를 거친 뒤에만 저장한다.
- 기여도 점수화 기능은 만들지 않는다.
- 고친 뒤 `npm test`, `npm run lint`, `npm run build`를 확인한다.
