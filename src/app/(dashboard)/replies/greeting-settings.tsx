"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveGreetingCard } from "@/actions/bank-account";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { GreetingCard } from "@/lib/greeting-card";
import { cn } from "@/lib/utils";

export function GreetingSettings({ card, canEdit }: { card: GreetingCard; canEdit: boolean }) {
  const [c, setC] = useState(card);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(c) !== JSON.stringify(card);
  const [greet, ...rest] = c.title.split("\n").map((l) => l.trim()).filter(Boolean);

  const toggle = (k: "showQuote" | "showContact", label: string) => (
    <label className={cn("flex items-center gap-2 text-sm", canEdit && "cursor-pointer")}>
      <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={c[k]} disabled={!canEdit} onChange={(e) => setC((p) => ({ ...p, [k]: e.target.checked }))} />
      {label}
    </label>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveGreetingCard(c);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        });
      }}
    >
      <label className={cn("flex items-start gap-3 rounded-lg border p-3", canEdit && "cursor-pointer")}>
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-[var(--primary)]"
          checked={c.enabled}
          disabled={!canEdit}
          onChange={(e) => setC((p) => ({ ...p, enabled: e.target.checked }))}
        />
        <span className="text-sm">
          <span className="font-medium">ส่งข้อความต้อนรับอัตโนมัติ</span>
          <span className="block text-muted-foreground">
            เมื่อลูกค้าพิมพ์ทักทายล้วน ๆ เช่น &quot;สวัสดีครับ&quot; &quot;หวัดดีค่ะ&quot; — เฉพาะแชทส่วนตัว · ลูกค้าคนเดิมไม่เกินวันละครั้ง · ไม่ส่งถ้าแอดมินเพิ่งคุยภายใน 30 นาที
          </span>
        </span>
      </label>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="gt-title">หัวการ์ด</Label>
          <Textarea id="gt-title" rows={2} value={c.title} onChange={(e) => setC((p) => ({ ...p, title: e.target.value }))} disabled={!canEdit} maxLength={160} />
          <p className="text-xs text-muted-foreground">บรรทัดแรก = คำทักทาย (ตัวเขียวใหญ่) · บรรทัดถัดไป = ชื่อร้าน (ตัวหนา)</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gt-body">ข้อความ</Label>
          <Textarea id="gt-body" rows={3} value={c.body} onChange={(e) => setC((p) => ({ ...p, body: e.target.value }))} disabled={!canEdit} maxLength={400} />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">ปุ่มในการ์ด</p>
          {toggle("showQuote", "ขอใบเสนอราคา → ส่งการ์ดขอใบเสนอราคา")}
          {toggle("showContact", "ติดต่อฝ่ายขาย / วิศวกร → ส่งการ์ดเบอร์โทร")}
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
        <p className="text-xs text-muted-foreground">ลูกค้าจะเห็น</p>
        {greet && <p className="text-base font-bold text-primary">{greet}</p>}
        {rest.length > 0 && <p className="font-semibold">{rest.join(" ")}</p>}
        {c.body && <p className="mt-1 text-muted-foreground">{c.body}</p>}
        {(c.showQuote || c.showContact) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {c.showQuote && <span className="rounded-md bg-[#1F5FAD] px-2.5 py-1 text-xs font-medium text-white">ขอใบเสนอราคา</span>}
            {c.showContact && <span className="rounded-md border border-primary px-2.5 py-1 text-xs font-medium text-primary">ติดต่อฝ่ายขาย / วิศวกร</span>}
          </div>
        )}
      </div>

      {canEdit ? (
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!dirty || pending}>
            {pending && <Loader2 className="animate-spin" />}
            บันทึก
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">แก้ไขได้เฉพาะเจ้าของหรือแอดมิน</p>
      )}
    </form>
  );
}
