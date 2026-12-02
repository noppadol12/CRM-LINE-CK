"use client";

import { useState, useTransition } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveQuoteCard } from "@/actions/bank-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QUOTE_MENU_TEXT, QUOTE_POSTBACK, quoteItems, type QuoteCard } from "@/lib/quote-card";
import { cn } from "@/lib/utils";

export function QuoteSettings({ card, canEdit }: { card: QuoteCard; canEdit: boolean }) {
  const [c, setC] = useState(card);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(c) !== JSON.stringify(card);
  const set = (k: keyof QuoteCard) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setC((p) => ({ ...p, [k]: e.target.value }));
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("คัดลอกแล้ว"));
  const items = quoteItems(c);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveQuoteCard(c);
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
          <span className="font-medium">ส่งรายการขอใบเสนอราคาอัตโนมัติ</span>
          <span className="block text-muted-foreground">
            เมื่อลูกค้ากดเมนู &quot;{QUOTE_MENU_TEXT}&quot; หรือพิมพ์ขอใบเสนอราคา/ขอราคา ทั้งแชทส่วนตัวและกลุ่ม — มีปุ่มลัด ถ่ายรูป / เลือกรูป ให้ส่งได้ทันที
          </span>
        </span>
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="qt-title">หัวข้อการ์ด</Label>
          <Input id="qt-title" value={c.title} onChange={set("title")} disabled={!canEdit} maxLength={60} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qt-intro">ข้อความใต้หัวข้อ</Label>
          <Input id="qt-intro" value={c.intro} onChange={set("intro")} disabled={!canEdit} maxLength={120} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="qt-items">รายการที่ให้ลูกค้าแจ้ง</Label>
          <Textarea id="qt-items" rows={4} value={c.items} onChange={set("items")} disabled={!canEdit} maxLength={1000} className="font-mono text-[13px]" />
          <p className="text-xs text-muted-foreground">หนึ่งบรรทัดต่อหนึ่งข้อ (ไม่เกิน 8) · ใส่คำอธิบายย่อยหลังเครื่องหมาย | เช่น นามบัตร | สำหรับออกใบเสนอราคา</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qt-note-title">กล่องท้ายการ์ด (หัวข้อ)</Label>
          <Input id="qt-note-title" value={c.noteTitle} onChange={set("noteTitle")} disabled={!canEdit} maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qt-note-text">กล่องท้ายการ์ด (ข้อความ)</Label>
          <Input id="qt-note-text" value={c.noteText} onChange={set("noteText")} disabled={!canEdit} maxLength={200} />
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
        <p className="text-xs text-muted-foreground">ลูกค้าจะเห็น</p>
        <p className="font-medium">{c.title}</p>
        {c.intro && <p className="text-muted-foreground">{c.intro}</p>}
        <ol className="mt-1 space-y-0.5">
          {items.map((it, i) => (
            <li key={i}>
              {i + 1}. {it.title}
              {it.sub && <span className="text-muted-foreground"> — {it.sub}</span>}
            </li>
          ))}
        </ol>
        {(c.noteTitle || c.noteText) && (
          <p className="mt-1.5 text-muted-foreground">
            <span className="font-medium text-foreground">{c.noteTitle}</span> {c.noteText}
          </p>
        )}
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground">
        <p>ตั้งปุ่มใน Rich Menu (Apps Script) ให้เป็นแบบใดแบบหนึ่ง:</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(QUOTE_MENU_TEXT)} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 hover:bg-accent">
            <Copy className="size-3" /> ส่งข้อความ: {QUOTE_MENU_TEXT}
          </button>
          <button type="button" onClick={() => copy(`action=${QUOTE_POSTBACK}`)} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 hover:bg-accent">
            <Copy className="size-3" /> postback data: action={QUOTE_POSTBACK}
          </button>
        </div>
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
