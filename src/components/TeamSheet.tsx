"use client";

import { api } from "./api";
import { Button, ErrorText, Sheet, useAction, useTeam } from "./ui";

export default function TeamSheet({ onClose }: { onClose: () => void }) {
  const { state, refresh, toast } = useTeam();
  const { busy, error, run } = useAction();
  const { team, members, me } = state;

  const share = () =>
    run(async () => {
      const url = `${window.location.origin}/?code=${team.invite_code}`;
      const text = `[팀로그] ${team.name}에 초대합니다. 초대코드: ${team.invite_code}`;
      if (navigator.share) {
        try {
          await navigator.share({ text, url });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast("초대 문구를 복사했어요. 카톡에 붙여 넣으세요.");
      onClose();
    });

  return (
    <Sheet title="우리 팀" onClose={onClose}>
      <p className="text-sm text-sub">초대코드</p>
      <p className="mt-1 select-all text-4xl font-extrabold tracking-[0.18em] text-brand">{team.invite_code}</p>
      <Button onClick={share} busy={busy} className="mt-4 w-full">
        초대 링크 보내기
      </Button>
      <div className="mt-3">
        <ErrorText>{error}</ErrorText>
      </div>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {members.map((m) => (
          <li key={m.id} className="flex min-h-12 items-center justify-between">
            <span className="font-medium">
              {m.name}
              {m.id === me.id && <span className="text-sub"> (나)</span>}
            </span>
            {m.role === "leader" && <span className="text-sm text-sub">팀장</span>}
          </li>
        ))}
      </ul>
      <Button
        kind="ghost"
        small
        className="mt-3 w-full"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await api("logout", "POST");
            await refresh();
          })
        }
      >
        이 기기에서 나가기
      </Button>
    </Sheet>
  );
}
