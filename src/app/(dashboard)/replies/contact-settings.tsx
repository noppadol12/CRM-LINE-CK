"use client";

import { useState, useTransition } from "react";
import { Copy, Loader2, Phone } from "lucide-react";
import { toast } from "sonner";
import { saveContactCard } from "@/actions/bank-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CONTACT_MENU_TEXT, CONTACT_POSTBACK, formatPhoneNumber, type ContactCard } from "@/lib/contact-card";
import { cn } from "@/lib/utils";

export function ContactSettings({ card, canEdit }: { card: ContactCard; canEdit: boolean }) {
  const [c, setC] = useState(card);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(c) !== JSON.stringify(card);
  const set = (k: keyof ContactCard) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setC((p) => ({ ...p, [k]: e.target.value }));
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("คัดลอกแล้ว"));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveContactCard(c);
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
          <span className="font-medium">ส่งปุ่มโทรติดต่ออัตโนมัติ</span>
          <span className="block text-muted-foreground">
            เมื่อลูกค้ากดเมนู &quot;{CONTACT_MENU_TEXT}&quot; หรือพิมพ์ขอเบอร์/ติดต่อฝ่ายขาย ทั้งแชทส่วนตัวและกลุ่ม — การ์ดมีปุ่ม โทรเลย และ คัดลอกเบอร์ (ฟรี ไม่นับโควตา)
          </span>
        </span>
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ct-title">หัวข้อการ์ด</Label>
          <Input id="ct-title" value={c.title} onChange={set("title")} disabled={!canEdit} maxLength={60} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ct-phone">เบอร์โทร</Label>
          <Input id="ct-phone" type="tel" inputMode="tel" value={c.phone} onChange={set("phone")} disabled={!canEdit} maxLength={20} className="tabular-nums" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ct-company">ชื่อร้าน/บริษัท (ใต้หัวข้อ)</Label>
          <Input id="ct-company" value={c.company} onChange={set("company")} disabled={!canEdit} maxLength={80} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ct-note">ข้อความใต้เบอร์</Label>
          <Textarea id="ct-note" rows={2} value={c.note} onChange={set("note")} disabled={!canEdit} maxLength={300} />
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
        <p className="text-xs text-muted-foreground">ลูกค้าจะเห็น</p>
        <p className="font-medium">{c.title}</p>
        <p className="flex items-center gap-1.5 font-semibold tabular-nums text-primary">
          <Phone className="size-3.5" /> {formatPhoneNumber(c.phone)}
        </p>
        {c.note && <p className="text-muted-foreground">{c.note}</p>}
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground">
        <p>ตั้งปุ่มใน Rich Menu (Apps Script) ให้เป็นแบบใดแบบหนึ่ง:</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(CONTACT_MENU_TEXT)} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 hover:bg-accent">
            <Copy className="size-3" /> ส่งข้อความ: {CONTACT_MENU_TEXT}
          </button>
          <button type="button" onClick={() => copy(`action=${CONTACT_POSTBACK}`)} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 hover:bg-accent">
            <Copy className="size-3" /> postback data: action={CONTACT_POSTBACK}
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
