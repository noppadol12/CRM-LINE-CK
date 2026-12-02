import "server-only";
import { prisma } from "@/lib/prisma";

/** โควตาฟรีของ Reply API ในไทย (เริ่ม 1 ก.พ. 2570) */
export const REPLY_FREE_QUOTA = 25_000;
export const REPLY_QUOTA_START = new Date("2027-02-01T00:00:00+07:00");

/** เริ่มนับโควตา Reply แล้วหรือยัง */
export function replyQuotaStarted(now = Date.now()) {
  return now >= REPLY_QUOTA_START.getTime();
}

export type MonthUsage = { key: string; label: string; auto: number; staff: number; push: number; total: number };

const monthLabel = new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", month: "short", year: "2-digit" });

/** ต้นเดือน (เวลาไทย) ย้อนหลัง n เดือน */
function bangkokMonthStart(offset: number, now = new Date()) {
  const bkk = new Date(now.getTime() + 7 * 3600_000);
  const y = bkk.getUTCFullYear();
  const m = bkk.getUTCMonth() - offset;
  return new Date(Date.UTC(y, m, 1) - 7 * 3600_000);
}

/**
 * จำนวนข้อความที่ระบบส่งออกต่อเดือน แยก ตอบอัตโนมัติ / แอดมินตอบ (Reply) / ส่งแบบ Push
 * นับทีละข้อความ (การ์ดเลขบัญชี = 2 ข้อความ) — ส่งจาก LINE OA Manager โดยตรงจะไม่ถูกนับที่นี่
 */
export async function replyUsage(months = 6): Promise<MonthUsage[]> {
  const from = bangkokMonthStart(months - 1);
  const rows = await prisma.$queryRaw<{ month: Date; via: string | null; n: bigint }[]>`
    SELECT date_trunc('month', ("sentAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Bangkok') AS month, "sentVia" AS via, count(*)::bigint AS n
    FROM chat_messages
    WHERE direction = 'OUTBOUND' AND "sentAt" >= ${from}
    GROUP BY 1, 2`;

  const out: MonthUsage[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const start = bangkokMonthStart(i);
    const bkk = new Date(start.getTime() + 7 * 3600_000);
    const key = `${bkk.getUTCFullYear()}-${String(bkk.getUTCMonth() + 1).padStart(2, "0")}`;
    out.push({ key, label: monthLabel.format(new Date(start.getTime() + 86400_000)), auto: 0, staff: 0, push: 0, total: 0 });
  }
  for (const r of rows) {
    const d = new Date(r.month);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const m = out.find((x) => x.key === key);
    if (!m) continue;
    const n = Number(r.n);
    if (r.via === "auto") m.auto += n;
    else if (r.via === "reply") m.staff += n;
    else if (r.via === "push") m.push += n;
  }
  for (const m of out) m.total = m.auto + m.staff;
  return out;
}
