"use client";

import { useSyncExternalStore } from "react";

/** จำนวนแชทที่ยังไม่ได้อ่าน (ใช้ร่วมกันทุกจุดในหน้า: เมนู, แท็บล่าง, หัวรายการแชท) */
let count: number | null = null;
const listeners = new Set<() => void>();

export function setUnreadCount(n: number) {
  if (n === count) return;
  count = n;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** คืนค่าจาก store ถ้าเคยดึงแล้ว ไม่งั้นใช้ค่าเริ่มต้นจากเซิร์ฟเวอร์ */
export function useUnreadCount(initial: number) {
  const live = useSyncExternalStore(
    subscribe,
    () => count,
    () => null,
  );
  return live ?? initial;
}

const MUTE_KEY = "ck-chat-sound-off";
export function isSoundMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}
const muteListeners = new Set<() => void>();
export function setSoundMuted(muted: boolean) {
  try {
    if (muted) localStorage.setItem(MUTE_KEY, "1");
    else localStorage.removeItem(MUTE_KEY);
  } catch {}
  muteListeners.forEach((l) => l());
}

/** สถานะปิดเสียง (จำแยกแต่ละเครื่อง) */
export function useSoundMuted() {
  return useSyncExternalStore(
    (l) => {
      muteListeners.add(l);
      return () => muteListeners.delete(l);
    },
    isSoundMuted,
    () => false,
  );
}
