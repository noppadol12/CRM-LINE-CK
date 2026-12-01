import type { Metadata } from "next";
import { Suspense } from "react";
import { LabelSheets } from "@/components/labels/label-sheets";
import { getCurrentUser } from "@/lib/auth";
import { loadLabels } from "@/lib/label-data";
import { getSender } from "@/lib/sender";
import { PrintToolbar } from "./print-toolbar";

export const metadata: Metadata = { title: "ใบปะหน้าพัสดุ · CK CRM" };

async function Sheets({ searchParams }: { searchParams: PageProps<"/print/labels">["searchParams"] }) {
  await getCurrentUser();
  const sp = await searchParams;
  const { layout, labels } = await loadLabels((k) => (typeof sp[k] === "string" ? (sp[k] as string) : ""));
  const sender = await getSender();
  const sheets = Math.ceil(labels.length / (layout === "4" ? 4 : 2));

  if (!labels.length) {
    return <p className="py-24 text-center text-sm text-muted-foreground">ไม่พบข้อมูลสำหรับพิมพ์ใบปะหน้า</p>;
  }
  return (
    <>
      <PrintToolbar layout={layout} count={labels.length} sheets={sheets} />
      <LabelSheets labels={labels} layout={layout} sender={sender} />
    </>
  );
}

export default function PrintLabelsPage(props: PageProps<"/print/labels">) {
  return (
    <main className="min-h-svh bg-muted pb-10 print:bg-white print:p-0">
      <Suspense fallback={<p className="py-24 text-center text-sm text-muted-foreground">กำลังเตรียมใบปะหน้า…</p>}>
        <Sheets searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
