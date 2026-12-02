"use client";

import { useState, useTransition } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveBankAccount } from "@/actions/bank-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BANK_MENU_TEXT, BANK_POSTBACK, branchText, formatAccountNumber, type BankAccount } from "@/lib/bank-account";
import { cn } from "@/lib/utils";

export function BankSettings({ account, canEdit }: { account: BankAccount; canEdit: boolean }) {
  const [a, setA] = useState(account);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(a) !== JSON.stringify(account);
  const set = (k: keyof BankAccount) => (e: React.ChangeEvent<HTMLInputElement>) => setA((p) => ({ ...p, [k]: e.target.value }));
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("คัดลอกแล้ว"));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveBankAccount(a);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        });
      }}
    >
      <label className={cn("flex items-start gap-3 rounded-lg border p-3", canEdit && "cursor-pointer")}>
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-[var(--primary)]"
          checked={a.enabled}
          disabled={!canEdit}
          onChange={(e) => setA((p) => ({ ...p, enabled: e.target.checked }))}
        />
        <span className="text-sm">
          <span className="font-medium">ตอบเลขบัญชีอัตโนมัติ</span>
          <span className="block text-muted-foreground">
            เมื่อลูกค้ากดเมนู &quot;{BANK_MENU_TEXT}&quot; หรือพิมพ์ถามเลขบัญชี ทั้งแชทส่วนตัวและกลุ่ม — ส่งการ์ดบัญชีพร้อมปุ่มคัดลอก (ฟรี ไม่นับโควตา)
          </span>
        </span>
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bk-bank">ธนาคาร</Label>
          <Input id="bk-bank" value={a.bank} onChange={set("bank")} disabled={!canEdit} maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bk-number">เลขบัญชี</Label>
          <Input id="bk-number" inputMode="numeric" value={a.number} onChange={set("number")} disabled={!canEdit} maxLength={20} className="tabular-nums" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="bk-name">ชื่อบัญชี</Label>
          <Input id="bk-name" value={a.accountName} onChange={set("accountName")} disabled={!canEdit} maxLength={120} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bk-branch">สาขา</Label>
          <Input id="bk-branch" value={a.branch} onChange={set("branch")} disabled={!canEdit} maxLength={80} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bk-code">เลขสาขา</Label>
          <Input id="bk-code" inputMode="numeric" value={a.branchCode} onChange={set("branchCode")} disabled={!canEdit} maxLength={10} />
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
        <p className="text-xs text-muted-foreground">ลูกค้าจะเห็น</p>
        <p className="font-medium">{a.bank}</p>
        <p>ชื่อบัญชี {a.accountName}</p>
        <p>
          เลขบัญชี <span className="font-semibold tabular-nums">{formatAccountNumber(a.number)}</span>
        </p>
        <p>สาขา {branchText(a)}</p>
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground">
        <p>ตั้งปุ่มใน Rich Menu (Apps Script) ให้เป็นแบบใดแบบหนึ่ง:</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(BANK_MENU_TEXT)} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 hover:bg-accent">
            <Copy className="size-3" /> ส่งข้อความ: {BANK_MENU_TEXT}
          </button>
          <button type="button" onClick={() => copy(`action=${BANK_POSTBACK}`)} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 hover:bg-accent">
            <Copy className="size-3" /> postback data: action={BANK_POSTBACK}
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
