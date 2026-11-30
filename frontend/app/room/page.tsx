"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GameApi } from "@/components/GameCanvas";
import { MAX_CHAT_LEN } from "@/lib/protocol";
import type { SocketStatus } from "@/lib/roomSocket";
import { useSession, useSessionHydrated } from "@/store/session";
import { fredoka } from "../fonts";

const GameCanvas = dynamic(() => import("@/components/GameCanvas"), { ssr: false });

const SLOW_START_MS = 4000;

export default function RoomPage() {
  const router = useRouter();
  const { name, color } = useSession();
  const mounted = useSessionHydrated();
  const [status, setStatus] = useState<{ s: SocketStatus; detail?: string }>({ s: "connecting" });
  const [count, setCount] = useState(0);
  const [slow, setSlow] = useState(false);
  const game = useRef<GameApi | null>(null);

  useEffect(() => {
    if (mounted && !name.trim()) router.replace("/");
  }, [mounted, name, router]);

  // A free Render instance takes ~1 min to wake. Say so instead of looking broken.
  // Only the first attempt reports "connecting", so this shows only on a cold start.
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_START_MS);
    return () => clearTimeout(t);
  }, []);

  // Stable identity: a new object would restart the game.
  const profile = useMemo(() => ({ name: name.trim(), avatar: { color } }), [name, color]);
  // next/font's generated family name, so canvas text uses the same font.
  const font = fredoka.style.fontFamily;

  if (!mounted || !name.trim()) return null;

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <GameCanvas
        profile={profile}
        font={font}
        onStatus={(s, detail) => setStatus({ s, detail })}
        onPlayerCount={setCount}
        onReady={(api) => (game.current = api)}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <div className="sketch pointer-events-auto rounded-2xl bg-paper px-4 py-2">
          <Link href="/" className="font-semibold">
            EchoRoom
          </Link>
          <span className="text-ink/60"> · lobby · {count} online</span>
        </div>
        <StatusPill status={status.s} />
      </div>

      <p className="pointer-events-none absolute inset-x-0 bottom-16 text-center text-xs text-ink/50">
        WASD / arrow keys, or tap to walk · press Enter to chat
      </p>
      <ChatBar onSend={(t) => game.current?.sendChat(t)} disabled={status.s !== "open"} />

      {status.s === "connecting" && slow && (
        <Overlay>
          Waking up the room server…
          <br />
          <span className="text-sm text-ink/60">Free hosting naps when idle. This can take up to a minute.</span>
        </Overlay>
      )}
      {status.s === "replaced" && (
        <Overlay>
          You opened EchoRoom in another tab.
          <br />
          <button className="mt-3 underline" onClick={() => location.reload()}>
            Use this tab instead
          </button>
        </Overlay>
      )}
      {status.s === "failed" && (
        <Overlay>
          Couldn&apos;t join: {status.detail}
          <br />
          <Link className="mt-3 inline-block underline" href="/">
            Back to the start
          </Link>
        </Overlay>
      )}
    </main>
  );
}

function ChatBar({ onSend, disabled }: { onSend: (text: string) => void; disabled: boolean }) {
  const [text, setText] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText("");
  };

  return (
    <form
      onSubmit={submit}
      className="pointer-events-auto absolute inset-x-0 bottom-3 mx-auto flex w-full max-w-md gap-2 px-3"
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        maxLength={MAX_CHAT_LEN}
        disabled={disabled}
        placeholder={disabled ? "connecting…" : "Say something…"}
        aria-label="Chat message"
        className="sketch min-w-0 flex-1 rounded-full bg-paper px-4 py-2 outline-none disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={disabled}
        className="sketch rounded-full bg-paper px-4 py-2 font-semibold disabled:opacity-60"
      >
        Send
      </button>
    </form>
  );
}

function StatusPill({ status }: { status: SocketStatus }) {
  const map: Record<SocketStatus, [string, string]> = {
    connecting: ["connecting", "bg-yellow-200"],
    open: ["connected", "bg-green-200"],
    reconnecting: ["reconnecting…", "bg-orange-200"],
    replaced: ["paused", "bg-zinc-200"],
    failed: ["error", "bg-red-200"],
    closed: ["closed", "bg-zinc-200"],
  };
  const [label, bg] = map[status];
  return <span className={`sketch rounded-full px-3 py-1 text-sm ${bg}`}>{label}</span>;
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background/70 p-4">
      <div className="sketch max-w-sm rounded-2xl bg-paper p-6 text-center">{children}</div>
    </div>
  );
}
