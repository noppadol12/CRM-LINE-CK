"use client";

import { useUnreadCount } from "./unread-store";

export function LiveUnreadBadge({ initial }: { initial: number }) {
  const count = useUnreadCount(initial);
  if (count === 0) return null;
  return (
    <span
      className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground"
      aria-label={`ยังไม่ได้อ่าน ${count} แชท`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
