"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { isSoundMuted, setUnreadCount } from "./unread-store";

type Summary = { count: number; latest: { id: string; name: string; preview: string; at: string } | null };

const POLL_MS = 20_000;
const BASE_TITLE_RE = /^\(\d+\+?\)\s*/;

/** เสียงแจ้งเตือนสั้น ๆ (สร้างเอง ไม่ต้องโหลดไฟล์) — เบราว์เซอร์อนุญาตหลังผู้ใช้แตะหน้าเว็บแล้วเท่านั้น */
let audio: AudioContext | null = null;
function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {}
}
function chime() {
  if (!audio || audio.state !== "running" || isSoundMuted()) return;
  const t = audio.currentTime;
  for (const [freq, at] of [
    [880, 0],
    [1320, 0.12],
  ] as const) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.18, t + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.35);
    o.connect(g).connect(audio.destination);
    o.start(t + at);
    o.stop(t + at + 0.4);
  }
}

function applyCount(n: number) {
  setUnreadCount(n);
  // ชื่อแท็บ: "(3) แชท · CK CRM"
  const base = document.title.replace(BASE_TITLE_RE, "");
  document.title = n > 0 ? `(${n > 99 ? "99+" : n}) ${base}` : base;
  // ตัวเลขบนไอคอนแอป (iPhone หน้าจอโฮม / Android / Chrome ที่ติดตั้งเป็นแอป)
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (n > 0) void nav.setAppBadge?.(n)?.catch(() => {});
    else void nav.clearAppBadge?.()?.catch(() => {});
  } catch {}
}

/**
 * คอยเช็กแชทที่ยังไม่ได้อ่านทุก ~20 วินาที (เฉพาะตอนเปิดหน้าอยู่):
 * อัปเดตตัวเลขทุกจุด · ชื่อแท็บ · ตัวเลขบนไอคอนแอป · แจ้งเตือน+เสียงเมื่อมีข้อความใหม่
 */
export function UnreadWatcher() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const openChat = pathname.startsWith("/chats") ? params.get("c") : null;
  const openRef = useRef(openChat);
  const seenAt = useRef<string | null>(null);

  useEffect(() => {
    openRef.current = openChat;
  }, [openChat]);

  // เปลี่ยนหน้า/เปิดห้องแชท (อ่านแล้ว) → อัปเดตตัวเลขและชื่อแท็บทันที
  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/unread", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((s: Summary | null) => s && applyCount(s.count))
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [pathname, openChat]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;

    const check = async () => {
      try {
        const res = await fetch("/api/unread", { cache: "no-store" });
        if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
        const s: Summary = await res.json();
        if (stopped) return;
        applyCount(s.count);

        const latest = s.latest;
        if (!latest) return;
        const first = seenAt.current === null;
        if (!first && latest.at > seenAt.current! && latest.id !== openRef.current && document.visibilityState === "visible") {
          chime();
          toast(latest.name, {
            id: `chat-${latest.id}`,
            description: latest.preview || "ข้อความใหม่",
            duration: 8000,
            action: { label: "เปิดแชท", onClick: () => router.push(`/chats?c=${latest.id}`) },
          });
        }
        if (first || latest.at > seenAt.current!) seenAt.current = latest.at;
      } catch {}
    };

    const start = () => {
      clearInterval(timer);
      void check();
      timer = setInterval(check, POLL_MS);
    };
    const onVisibility = () => (document.visibilityState === "visible" ? start() : clearInterval(timer));

    start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, [router]);

  return null;
}
