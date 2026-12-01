"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, Eraser, Minus, Plus, Printer, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { bangkokDayKey } from "@/lib/deal-stages";
import { encodeLabels, LABEL_CARRIERS, LABEL_LAYOUTS, MAX_BOXES, type LabelCarrierKey, type LabelLayout } from "@/lib/labels";
import { openPrintPage } from "@/lib/open-print";
import { parseRecipient, splitRecipients } from "@/lib/parse-recipient";
import { cn } from "@/lib/utils";

const LAYOUT_KEY = "ck-label-layout";
const MAX_RECIPIENTS = 20;

type Recipient = { key: number; text: string; carrier: LabelCarrierKey | ""; boxes: number };
let seq = 0;
const blank = (carrier: LabelCarrierKey | "" = "", text = ""): Recipient => ({ key: ++seq, text, carrier, boxes: 1 });

function readLayout(): LabelLayout {
  try {
    return localStorage.getItem(LAYOUT_KEY) === "2" ? "2" : "4";
  } catch {
    return "4";
  }
}

const EXAMPLE = "วางข้อมูลลูกค้าได้ทั้งก้อน เช่น\nสมชาย ใจดี 081-234-5678\n123/4 ถ.พหลโยธิน ต.คลองหนึ่ง อ.คลองหลวง จ.ปทุมธานี 12120";

function Preview({ text }: { text: string }) {
  const p = useMemo(() => parseRecipient(text), [text]);
  if (!text.trim()) return null;
  const rows: [string, string, boolean][] = [
    ["ชื่อ", p.name, true],
    ["บริษัท", p.company, false],
    ["โทร", p.phone, false],
    ["ที่อยู่", p.address, true],
    ["หมายเหตุ", p.note, false],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-card px-3 py-2 text-[13px] ring-1 ring-border" aria-label="ข้อมูลที่จะพิมพ์บนใบปะหน้า">
      {rows
        .filter(([, v, req]) => v || req)
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className={cn("min-w-0 break-words", !v && "text-destructive")}>{v || "ไม่พบ — เพิ่มในข้อความด้านบน"}</dd>
          </div>
        ))}
    </dl>
  );
}

function RecipientCard({
  r,
  index,
  canRemove,
  onChange,
  onRemove,
  onPasteMany,
}: {
  r: Recipient;
  index: number;
  canRemove: boolean;
  onChange: (patch: Partial<Recipient>) => void;
  onRemove: () => void;
  onPasteMany: (blocks: string[]) => void;
}) {
  const id = `ml-${r.key}-text`;
  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return toast.error("คลิปบอร์ดว่าง");
      const blocks = splitRecipients(t);
      if (blocks.length > 1 && !r.text.trim()) onPasteMany(blocks);
      else onChange({ text: r.text.trim() ? `${r.text.trim()}\n${t.trim()}` : t.trim() });
    } catch {
      toast.error("เบราว์เซอร์ไม่อนุญาตให้อ่านคลิปบอร์ด — กดค้างในช่องแล้วเลือก วาง แทน");
      document.getElementById(id)?.focus();
    }
  };
  return (
    <fieldset className="space-y-3 rounded-xl border bg-muted/20 p-3 sm:p-4">
      <legend className="sr-only">ผู้รับคนที่ {index + 1}</legend>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-medium">
          ผู้รับ {index + 1}
        </Label>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={pasteFromClipboard}>
            <ClipboardPaste /> วาง
          </Button>
          {r.text && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ text: "" })}>
              <Eraser /> ล้าง
            </Button>
          )}
          {canRemove && (
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`ลบผู้รับคนที่ ${index + 1}`} onClick={onRemove}>
              <Trash2 />
            </Button>
          )}
        </div>
      </div>
      <Textarea
        id={id}
        rows={4}
        value={r.text}
        maxLength={1200}
        autoFocus
        placeholder={EXAMPLE}
        className="text-[15px] leading-relaxed"
        onChange={(e) => onChange({ text: e.target.value })}
        onPaste={(e) => {
          if (r.text.trim()) return;
          const blocks = splitRecipients(e.clipboardData.getData("text"));
          if (blocks.length > 1) {
            e.preventDefault();
            onPasteMany(blocks);
          }
        }}
      />
      <Preview text={r.text} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-sm font-medium">ขนส่ง</p>
          <div role="radiogroup" aria-label={`ขนส่งของผู้รับคนที่ ${index + 1}`} className="flex flex-wrap gap-1.5">
            {[...LABEL_CARRIERS.map((c) => ({ key: c.key as LabelCarrierKey | "", name: c.name })), { key: "" as const, name: "ติ๊กมือ" }].map((c) => (
              <button
                key={c.key || "none"}
                type="button"
                role="radio"
                aria-checked={r.carrier === c.key}
                onClick={() => onChange({ carrier: c.key })}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  r.carrier === c.key ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card hover:bg-accent",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">กล่อง</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="icon-sm" aria-label="ลดจำนวนกล่อง" onClick={() => onChange({ boxes: Math.max(1, r.boxes - 1) })} disabled={r.boxes <= 1}>
              <Minus />
            </Button>
            <Input
              aria-label={`จำนวนกล่องของผู้รับคนที่ ${index + 1}`}
              inputMode="numeric"
              value={String(r.boxes)}
              onChange={(e) => onChange({ boxes: Math.max(1, Math.min(MAX_BOXES, Number(e.target.value.replace(/\D/g, "")) || 1)) })}
              className="h-8 w-14 text-center"
            />
            <Button type="button" variant="outline" size="icon-sm" aria-label="เพิ่มจำนวนกล่อง" onClick={() => onChange({ boxes: Math.min(MAX_BOXES, r.boxes + 1) })}>
              <Plus />
            </Button>
          </div>
        </div>
      </div>
    </fieldset>
  );
}

/** พิมพ์ใบปะหน้าแยก — กรอกผู้รับเอง ไม่ผูกกับลูกค้า/ดีล (ผู้ส่งใช้ข้อมูลจากตั้งค่า) */
export function ManualLabelDialog({ trigger }: { trigger: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Recipient[]>(() => [blank()]);
  const [layout, setLayout] = useState<LabelLayout>("4");
  const total = list.reduce((n, r) => n + r.boxes, 0);

  const patch = (key: number, p: Partial<Recipient>) => setList((l) => l.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const print = () => {
    const parsed = list.map((r) => parseRecipient(r.text));
    const missing = parsed.findIndex((p) => !p.name || !p.address);
    if (missing >= 0) {
      toast.error(`ผู้รับคนที่ ${missing + 1}: ต้องมีชื่อและที่อยู่`);
      document.getElementById(`ml-${list[missing].key}-text`)?.focus();
      return;
    }
    try {
      localStorage.setItem(LAYOUT_KEY, layout);
    } catch {}
    const date = bangkokDayKey(new Date());
    const data = encodeLabels(list.map((r, i) => ({ ...parsed[i], carrier: r.carrier, boxes: r.boxes, date })));
    const url = `/print/labels?layout=${layout}&d=${data}`;
    openPrintPage(url, router.push);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setLayout(readLayout());
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>พิมพ์ใบปะหน้าแยก</DialogTitle>
          <DialogDescription>คัดลอกข้อมูลลูกค้ามาวางทั้งก้อน ระบบแยกชื่อ เบอร์ ที่อยู่ให้เอง · วางหลายคนได้โดยเว้นบรรทัดว่างคั่น</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            print();
          }}
          className="space-y-4"
        >
          <div className="space-y-3">
            {list.map((r, i) => (
              <RecipientCard
                key={r.key}
                r={r}
                index={i}
                canRemove={list.length > 1}
                onChange={(p) => patch(r.key, p)}
                onRemove={() => setList((l) => l.filter((x) => x.key !== r.key))}
                onPasteMany={(blocks) => {
                  const added = blocks.slice(0, MAX_RECIPIENTS - list.length + 1).map((t) => blank(r.carrier, t));
                  setList((l) => l.flatMap((x) => (x.key === r.key ? added : [x])));
                  toast.success(`แยกเป็น ${added.length} ผู้รับให้แล้ว`);
                }}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full border-dashed"
            disabled={list.length >= MAX_RECIPIENTS}
            onClick={() => setList((l) => [...l, blank(l.at(-1)?.carrier ?? "")])}
          >
            <UserPlus /> เพิ่มผู้รับ
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div role="radiogroup" aria-label="รูปแบบกระดาษ" className="grid grid-cols-2 rounded-md bg-muted p-0.5 text-sm">
              {LABEL_LAYOUTS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={layout === o.value}
                  onClick={() => setLayout(o.value)}
                  className={cn("rounded px-3 py-1.5", layout === o.value ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground")}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <DialogFooter className="sm:justify-end">
              <Button type="submit">
                <Printer /> พิมพ์ {total} ใบ
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
