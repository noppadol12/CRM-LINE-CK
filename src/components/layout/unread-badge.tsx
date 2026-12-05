import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { dueTaskCount } from "@/lib/tasks";
import { LiveUnreadBadge } from "./live-unread-badge";

/** จำนวนลูกค้าที่มีข้อความรอตอบ — แสดงข้างเมนูแชท */
export async function UnreadBadge() {
  await getCurrentUser();
  const count = await prisma.customer.count({ where: { unreadCount: { gt: 0 }, deletedAt: null } });
  // ตัวเลขอัปเดตเองทุก ~20 วินาที (UnreadWatcher) ไม่ต้องรีเฟรชหน้า
  return <LiveUnreadBadge initial={count} />;
}

/** จำนวนงานของฉันที่ถึงกำหนดวันนี้/เลยกำหนด — แสดงข้างเมนูงานติดตาม */
export async function TasksBadge() {
  const user = await getCurrentUser();
  const count = await dueTaskCount(user.id);
  if (count === 0) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-semibold text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}
