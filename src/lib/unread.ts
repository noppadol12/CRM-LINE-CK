import "server-only";
import { displayName } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export type UnreadSummary = {
  /** จำนวนห้องแชทที่มีข้อความยังไม่ได้อ่าน */
  count: number;
  /** ห้องล่าสุดที่มีข้อความใหม่ — ใช้แสดงแจ้งเตือนในแอป */
  latest: { id: string; name: string; preview: string; at: string } | null;
};

export async function unreadSummary(): Promise<UnreadSummary> {
  const where = { unreadCount: { gt: 0 }, deletedAt: null };
  const [count, latest] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findFirst({
      where,
      orderBy: { lastMessageAt: "desc" },
      select: { id: true, fullName: true, lineName: true, lastMessagePreview: true, lastMessageAt: true },
    }),
  ]);
  return {
    count,
    latest: latest?.lastMessageAt
      ? { id: latest.id, name: displayName(latest), preview: (latest.lastMessagePreview ?? "").slice(0, 120), at: latest.lastMessageAt.toISOString() }
      : null,
  };
}
