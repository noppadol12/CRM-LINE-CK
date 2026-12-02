import type { ReactNode } from "react";
import type { Landmark } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MessageQuota } from "@/lib/line-send";
import { REPLY_FREE_QUOTA, type MonthUsage } from "@/lib/reply-usage";
import { cn } from "@/lib/utils";

const th = new Intl.NumberFormat("th-TH");

export function UsageView({ months, quota, started }: { months: MonthUsage[]; quota: MessageQuota | null; started: boolean }) {
  const now = months[months.length - 1];
  const max = Math.max(1, ...months.map((m) => m.total));
  const pct = Math.min(100, (now.total / REPLY_FREE_QUOTA) * 100);

  return (
    <Card id="usage" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>จำนวนข้อความที่ใช้</CardTitle>
        <CardDescription>
          {started
            ? `ข้อความตอบกลับ (Reply) ฟรี ${th.format(REPLY_FREE_QUOTA)} ข้อความต่อเดือน ส่วนที่เกินต้องซื้อแพ็กเกจเพิ่ม`
            : `ตอนนี้ข้อความตอบกลับ (Reply) ยังฟรีไม่จำกัด · ตั้งแต่ 1 ก.พ. 2570 LINE ให้ฟรี ${th.format(REPLY_FREE_QUOTA)} ข้อความต่อเดือน`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Stat label="ตอบกลับเดือนนี้ (Reply)" value={now.total} hint={`${pct < 0.1 && now.total > 0 ? "<0.1" : pct.toFixed(1)}% ของโควตาฟรี`} />
          <Stat label="ตอบอัตโนมัติ" value={now.auto} hint="การ์ดเลขบัญชี / โทร / ใบเสนอราคา" />
          <Stat
            label="ส่งแบบ Push (นับโควตา)"
            value={quota ? quota.used : now.push}
            hint={quota ? (quota.limit ? `จาก ${th.format(quota.limit)} ข้อความ (ตาม LINE)` : "ไม่จำกัด (ตาม LINE)") : "นับจากระบบนี้"}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs text-muted-foreground">
            <span>เทียบโควตาฟรี {th.format(REPLY_FREE_QUOTA)} ข้อความ/เดือน</span>
            <span className="tabular-nums">
              {th.format(now.total)} / {th.format(REPLY_FREE_QUOTA)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={REPLY_FREE_QUOTA} aria-valuenow={now.total}>
            <div className={cn("h-full rounded-full", pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-primary")} style={{ width: `${Math.max(pct, now.total ? 1 : 0)}%` }} />
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs text-muted-foreground">ย้อนหลัง 6 เดือน (ตอบกลับ Reply)</p>
          <div className="grid grid-cols-6 items-end gap-2">
            {months.map((m) => (
              <div key={m.key} className="flex flex-col items-center gap-1">
                <span className="text-[11px] tabular-nums text-muted-foreground">{th.format(m.total)}</span>
                <div className="flex h-20 w-full max-w-10 flex-col justify-end overflow-hidden rounded-md bg-muted">
                  <div className="w-full bg-primary/35" style={{ height: `${(m.staff / max) * 100}%` }} title={`แอดมินตอบ ${th.format(m.staff)}`} />
                  <div className="w-full bg-primary" style={{ height: `${(m.auto / max) * 100}%` }} title={`ตอบอัตโนมัติ ${th.format(m.auto)}`} />
                </div>
                <span className="text-[11px] text-muted-foreground">{m.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-primary" /> ตอบอัตโนมัติ
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-primary/35" /> แอดมินตอบจาก CRM
            </span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          นับทีละข้อความที่ส่งจากระบบนี้ (การ์ดเลขบัญชี = 2 ข้อความ) · ข้อความที่ตอบจากแอป LINE OA Manager โดยตรงไม่ถูกนับในตัวเลขนี้
        </p>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 p-2.5 sm:p-3">
      <p className="text-[11px] leading-tight text-muted-foreground sm:text-xs">{label}</p>
      <p className="text-xl font-semibold tabular-nums sm:text-2xl">{th.format(value)}</p>
      <p className="hidden text-xs text-muted-foreground sm:block">{hint}</p>
    </div>
  );
}

export function SectionCard({
  id,
  icon: Icon,
  tone,
  title,
  description,
  enabled,
  children,
}: {
  id: string;
  icon: typeof Landmark;
  tone: string;
  title: string;
  description: string;
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-24">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: tone }}>
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="flex flex-wrap items-center gap-2">
              {title}
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", enabled ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground")}>
                {enabled ? "เปิดอยู่" : "ปิด"}
              </span>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

