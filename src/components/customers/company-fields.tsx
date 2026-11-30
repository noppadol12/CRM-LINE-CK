"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Building2, Check, Database, Landmark, Loader2, Search } from "lucide-react";
import { lookupCompany, type CompanyLookupResult } from "@/actions/company";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CompanyHit } from "@/lib/company-lookup";
import { cn } from "@/lib/utils";

const onlyDigits = (s: string) => s.replace(/\D/g, "");

function branchText(b: string | null | undefined) {
  if (!b) return null;
  return Number(b) === 0 ? "สำนักงานใหญ่" : `สาขา ${b.padStart(5, "0")}`;
}

function formatTaxId(id: string | null | undefined) {
  if (!id || id.length !== 13) return id ?? "";
  return `${id[0]}-${id.slice(1, 5)}-${id.slice(5, 10)}-${id.slice(10, 12)}-${id[12]}`;
}

/**
 * บริษัท / เลขผู้เสียภาษี / สาขา — พิมพ์ชื่อเพื่อดึงจากลูกค้าในระบบ
 * หรือวางเลข 13 หลักเพื่อดึงจากกรมสรรพากร แล้วกรอกที่อยู่ให้อัตโนมัติ
 */
export function CompanyFields({
  customerId,
  initial,
  address,
  onAddress,
  error,
}: {
  customerId?: string;
  initial: { company?: string | null; taxId?: string | null; branch?: string | null };
  address: string;
  onAddress: (v: string) => void;
  error?: { company?: string; taxId?: string };
}) {
  const [company, setCompany] = useState(initial.company ?? "");
  const [taxId, setTaxId] = useState(initial.taxId ?? "");
  const [branch, setBranch] = useState(initial.branch && Number(initial.branch) !== 0 ? initial.branch : "");
  const [result, setResult] = useState<CompanyLookupResult | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<CompanyHit | null>(null);
  const [pending, start] = useTransition();
  const req = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // ปิดรายการเมื่อคลิกข้างนอก
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const search = (q: string, delay = 350) => {
    clearTimeout(timer.current);
    const id = ++req.current;
    const digits = onlyDigits(q);
    const isTax = /^[\d\s-]+$/.test(q.trim());
    if (isTax ? digits.length < 5 : q.trim().length < 2) {
      setResult(null);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(() => {
      start(async () => {
        const r = await lookupCompany(isTax ? digits : q, customerId);
        if (id !== req.current) return;
        setResult(r);
        const hits = [...r.system, ...r.rd];
        // เลข 13 หลักเจอรายการเดียว → กรอกให้เลย ไม่ต้องกดเลือก
        if (isTax && digits.length === 13 && hits.length === 1) {
          apply(hits[0]);
          return;
        }
        setOpen(hits.length > 0 || Boolean(r.rdError) || Boolean(r.invalidTaxId) || r.rdSearched);
      });
    }, delay);
  };

  const apply = (hit: CompanyHit) => {
    setCompany(hit.company);
    setTaxId(hit.taxId ?? "");
    setBranch(hit.branch && Number(hit.branch) !== 0 ? hit.branch : "");
    setOpen(false);
    if (hit.address && !address.trim()) {
      onAddress(hit.address);
      setPicked(null);
    } else {
      setPicked(hit.address && hit.address.trim() !== address.trim() ? hit : null);
    }
  };

  const hits = result ? [...result.system, ...result.rd] : [];

  return (
    <div ref={wrap} className="relative grid grid-cols-[1fr_7.5rem] gap-x-3 gap-y-4 sm:col-span-2 sm:grid-cols-[1fr_9.5rem] sm:gap-x-4">
      <div className="col-span-2 space-y-1.5">
        <Label htmlFor="company">บริษัท / ร้าน</Label>
        <div className="relative">
          <Input
            id="company"
            name="company"
            value={company}
            autoComplete="off"
            aria-invalid={!!error?.company}
            aria-expanded={open}
            aria-controls="company-results"
            placeholder="พิมพ์ชื่อ หรือวางเลขผู้เสียภาษี 13 หลัก"
            className="pr-9"
            onChange={(e) => {
              const v = e.target.value;
              // วางเลข 13 หลักในช่องชื่อ → ย้ายไปช่องเลขภาษีแล้วค้นสรรพากร
              if (/^[\d\s-]{13,17}$/.test(v.trim()) && onlyDigits(v).length === 13) {
                setTaxId(onlyDigits(v));
                setCompany("");
                search(v, 0);
                return;
              }
              setCompany(v);
              search(v);
            }}
            onFocus={() => hits.length > 0 && setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && open) {
                e.stopPropagation();
                setOpen(false);
              }
              if (e.key === "ArrowDown" && open) {
                e.preventDefault();
                document.querySelector<HTMLButtonElement>("#company-results button")?.focus();
              }
            }}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          </span>
        </div>
        {error?.company ? (
          <p className="text-xs text-destructive">{error.company}</p>
        ) : (
          <p className="text-xs text-muted-foreground">ดึงจากลูกค้าในระบบ หรือจากกรมสรรพากร (บริษัทที่จด VAT) — ไม่ต้องพิมพ์ที่อยู่เอง</p>
        )}
      </div>

      {open && (
        <div
          id="company-results"
          role="listbox"
          aria-label="ผลการค้นหาบริษัท"
          style={{ animation: "ck-fade-in 160ms var(--ease-out)" }}
          className="absolute inset-x-0 top-[4.6rem] z-50 max-h-80 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg"
          onKeyDown={(e) => {
            const items = [...(e.currentTarget.querySelectorAll("button") as NodeListOf<HTMLButtonElement>)];
            const i = items.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === "ArrowDown") {
              e.preventDefault();
              items[Math.min(items.length - 1, i + 1)]?.focus();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              if (i <= 0) document.getElementById("company")?.focus();
              else items[i - 1]?.focus();
            } else if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
              document.getElementById("company")?.focus();
            }
          }}
        >
          {result?.system.length ? <p className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">มีในระบบแล้ว</p> : null}
          {result?.system.map((h, i) => <HitRow key={`s${i}`} hit={h} onPick={() => apply(h)} />)}
          {result?.rd.length ? <p className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground">กรมสรรพากร</p> : null}
          {result?.rd.map((h, i) => <HitRow key={`r${i}`} hit={h} onPick={() => apply(h)} />)}
          {result?.invalidTaxId && <p className="px-2.5 py-2 text-sm text-destructive">เลขผู้เสียภาษีไม่ถูกต้อง — ตรวจสอบตัวเลขอีกครั้ง</p>}
          {result?.rdError && <p className="px-2.5 py-2 text-sm text-destructive">{result.rdError}</p>}
          {result?.rdSearched && !result.rdError && result.rd.length === 0 && (
            <p className="px-2.5 py-2 text-sm text-muted-foreground">ไม่พบในรายชื่อผู้จดทะเบียน VAT — กรอกชื่อและที่อยู่เองได้เลย</p>
          )}
          {!hits.length && !result?.rdSearched && !result?.invalidTaxId && (
            <p className="px-2.5 py-2 text-sm text-muted-foreground">ยังไม่มีในระบบ — วางเลขผู้เสียภาษี 13 หลักเพื่อค้นจากกรมสรรพากร</p>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="taxId">เลขผู้เสียภาษี</Label>
        <Input
          id="taxId"
          name="taxId"
          inputMode="numeric"
          autoComplete="off"
          maxLength={17}
          value={taxId}
          placeholder="13 หลัก"
          aria-invalid={!!error?.taxId}
          className="tabular-nums"
          onChange={(e) => {
            const d = onlyDigits(e.target.value).slice(0, 13);
            setTaxId(d);
            if (d.length === 13) search(d, 0);
          }}
        />
        {error?.taxId && <p className="text-xs text-destructive">{error.taxId}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="branch">สาขา</Label>
        <Input
          id="branch"
          name="branch"
          inputMode="numeric"
          maxLength={5}
          value={branch}
          placeholder={taxId ? "สำนักงานใหญ่" : "—"}
          disabled={!taxId}
          className="tabular-nums"
          onChange={(e) => setBranch(onlyDigits(e.target.value).slice(0, 5))}
        />
      </div>

      {picked && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 col-span-2 rounded-lg bg-primary-soft px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">
            <span className="text-muted-foreground">ที่อยู่ตามทะเบียน: </span>
            {picked.address}
          </span>
          <button
            type="button"
            className="shrink-0 font-medium text-primary hover:underline"
            onClick={() => {
              onAddress(picked.address ?? "");
              setPicked(null);
            }}
          >
            ใช้ที่อยู่นี้
          </button>
          <button type="button" className="shrink-0 text-muted-foreground hover:text-foreground" onClick={() => setPicked(null)}>
            ไม่ใช้
          </button>
        </div>
      )}
    </div>
  );
}

function HitRow({ hit, onPick }: { hit: CompanyHit; onPick: () => void }) {
  const Icon = hit.source === "rd" ? Landmark : hit.taxId ? Building2 : Database;
  const meta = [hit.taxId && formatTaxId(hit.taxId), branchText(hit.branch), hit.usedBy && `ใช้กับ ${hit.usedBy}`].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      role="option"
      aria-selected={false}
      onClick={onPick}
      className={cn("group flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent")}
    >
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{hit.company}</span>
        {meta && <span className="block text-xs text-muted-foreground tabular-nums">{meta}</span>}
        {hit.address && <span className="mt-0.5 block text-xs text-muted-foreground line-clamp-2">{hit.address}</span>}
      </span>
      <Check className="mt-0.5 size-4 shrink-0 text-primary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
    </button>
  );
}
