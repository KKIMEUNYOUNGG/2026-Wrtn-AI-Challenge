"use client";

import { useState } from "react";
import { api } from "./api";
import { Button, ErrorText, Field, inputClass, useAction } from "./ui";

export default function Entry({ inviteCode, onDone }: { inviteCode: string; onDone: () => Promise<void> }) {
  const [mode, setMode] = useState<"join" | "create">(inviteCode ? "join" : "create");
  const [code, setCode] = useState(inviteCode);
  const [teamName, setTeamName] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const { busy, error, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (mode === "join") await api("join", "POST", { code, name, pin });
      else await api("teams", "POST", { teamName, name, pin });
      window.history.replaceState(null, "", "/");
      await onDone();
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-4xl font-extrabold tracking-tight text-brand">팀로그</h1>
      <p className="mt-3 text-xl font-semibold leading-snug">팀플은 함께, 기록은 자동으로.</p>
      <p className="mt-2 leading-relaxed text-sub">
        과제 공지와 카톡 대화를 넣으면 할 일과 활동 기록을 정리해 드려요.
      </p>

      <div className="mt-8 grid grid-cols-2 rounded-xl bg-soft p-1" role="group" aria-label="입장 방법">
        {(["create", "join"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-11 rounded-lg text-sm font-semibold ${mode === m ? "bg-white text-ink shadow-sm" : "text-sub"}`}
          >
            {m === "join" ? "초대코드로 입장" : "새 프로젝트"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === "join" ? (
          <Field label="초대코드">
            <input
              className={`${inputClass} font-bold uppercase tracking-[0.3em] placeholder:font-normal placeholder:tracking-normal`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="팀장에게 받은 6자리"
              required
            />
          </Field>
        ) : (
          <Field label="프로젝트 이름">
            <input
              className={inputClass}
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              maxLength={40}
              placeholder="예: 마케팅원론 3조"
              required
            />
          </Field>
        )}
        <Field label="이름">
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            autoComplete="name"
            placeholder="카톡에서 쓰는 이름이면 더 좋아요"
            required
          />
        </Field>
        <Field label="숫자 4자리 비밀번호" hint="다른 기기에서 다시 들어올 때 써요. 회원가입은 없어요.">
          <input
            className={inputClass}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            autoComplete="off"
            required
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" busy={busy} className="w-full">
          {mode === "join" ? "입장하기" : "프로젝트 만들기"}
        </Button>
      </form>
    </main>
  );
}
