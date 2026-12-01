"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { ArrowLeft, Download, Loader2, Printer, Share } from "lucide-react";
import { toast } from "sonner";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LABEL_LAYOUTS, type LabelLayout } from "@/lib/labels";
import { cn } from "@/lib/utils";

const COARSE = "(pointer: coarse)";
const subscribeTouch = (cb: () => void) => {
  const m = window.matchMedia(COARSE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const isTouch = () => window.matchMedia(COARSE).matches;

async function fetchPdf(query: string, signal?: AbortSignal) {
  const res = await fetch(`/api/labels/pdf?${query}`, { signal, cache: "no-store" });
  if (!res.ok || !res.headers.get("content-type")?.includes("pdf")) throw new Error(`pdf ${res.status}`);
  const name = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "labels.pdf";
  return new File([await res.blob()], name, { type: "application/pdf" });
}

export function PrintToolbar({ layout, count, sheets }: { layout: LabelLayout; count: number; sheets: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const query = params.toString();
  const touch = useSyncExternalStore(subscribeTouch, isTouch, () => false);
  const [pdf, setPdf] = useState<{ query: string; file: File } | null>(null);
  const [busy, setBusy] = useState(false);
  const loading = useRef<Promise<File> | null>(null);

  // เตรียมไฟล์ PDF ไว้ก่อน — iPhone ต้องเปิดเมนูแชร์ทันทีที่กด (ห้ามรอโหลด)
  useEffect(() => {
    const ctrl = new AbortController();
    const p = fetchPdf(query, ctrl.signal);
    loading.current = p;
    p.then((file) => setPdf({ query, file })).catch(() => {});
    return () => ctrl.abort();
  }, [query]);

  const file = pdf?.query === query ? pdf.file : null;

  const sharePdf = async () => {
    let f = file;
    if (!f) {
      setBusy(true);
      try {
        f = await (loading.current ?? fetchPdf(query));
      } catch {
        setBusy(false);
        toast.error("สร้างไฟล์ PDF ไม่สำเร็จ ลองใหม่อีกครั้ง");
        return;
      }
      setBusy(false);
    }
    if (touch && navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f], title: "ใบปะหน้าพัสดุ" });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // ผู้ใช้ปิดเมนูเอง
      }
    }
    // ไม่มีเมนูแชร์ → ดาวน์โหลดไฟล์ (มือถือจะเปิดตัวดู PDF ให้สั่งพิมพ์/บันทึกต่อได้)
    const url = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  // จอแคบ (มือถือ): ย่อแผ่นตัวอย่างให้พอดีจอ — ตอนพิมพ์กลับเป็นขนาดจริง
  useEffect(() => {
    const fit = () => document.documentElement.style.setProperty("--sheet-zoom", String(Math.min(1, (Math.min(window.innerWidth, window.screen.width) - 24) / 794)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const setLayout = (v: LabelLayout) => {
    const next = new URLSearchParams(params.toString());
    next.set("layout", v);
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  };

  return (
    <div className="no-print sticky top-0 z-10 mb-6 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center gap-3 px-4 py-3">
        <Button variant="ghost" size="sm" onClick={() => (history.length > 1 ? history.back() : window.close())}>
          <ArrowLeft /> กลับ
        </Button>
        <div className="min-w-0 flex-1 max-sm:order-first max-sm:basis-full">
          <p className="text-sm font-medium">
            ใบปะหน้าพัสดุ · {count} ใบ ({sheets} แผ่น A4)
          </p>
          <p className="text-xs text-muted-foreground">
            {touch ? "กด พิมพ์ / PDF แล้วเลือก พิมพ์ หรือ บันทึกไปยังไฟล์" : "ตั้งค่าเครื่องพิมพ์: กระดาษ A4 · ขนาด 100% (ไม่ย่อ) · ปิดหัว/ท้ายกระดาษ"}
          </p>
        </div>
        <div role="radiogroup" aria-label="รูปแบบ" className="grid flex-1 grid-cols-2 rounded-md bg-muted p-0.5 text-sm sm:flex-none">
          {LABEL_LAYOUTS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={layout === o.value}
              onClick={() => setLayout(o.value)}
              title={o.hint}
              className={cn(
                "rounded px-3 py-1.5 whitespace-nowrap transition-colors",
                layout === o.value ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="sm:hidden">{o.value === "4" ? "4 ช่อง" : "A5 · 2 ใบ"}</span>
              <span className="hidden sm:inline">{o.label}</span>
            </button>
          ))}
        </div>
        {touch ? (
          <Button onClick={sharePdf} disabled={pending || busy} className="max-sm:flex-1">
            {pending || busy ? <Loader2 className="animate-spin" /> : <Share />} พิมพ์ / PDF
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={sharePdf} disabled={pending || busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Download />} PDF
            </Button>
            <Button onClick={() => window.print()} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Printer />} พิมพ์
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
