import { getCurrentUser } from "@/lib/auth";
import { bangkokDayKey } from "@/lib/deal-stages";
import { loadLabels } from "@/lib/label-data";
import { renderLabelsPdf } from "@/lib/label-pdf";
import { getSender } from "@/lib/sender";

/** ใบปะหน้าเป็นไฟล์ PDF — พารามิเตอร์เดียวกับ /print/labels */
export async function GET(req: Request) {
  await getCurrentUser();
  const sp = new URL(req.url).searchParams;
  const { layout, labels } = await loadLabels((k) => sp.get(k));
  if (!labels.length) return new Response("ไม่พบข้อมูลสำหรับพิมพ์ใบปะหน้า", { status: 404 });

  const pdf = await renderLabelsPdf(labels, layout, await getSender());
  const name = `labels-${bangkokDayKey(new Date())}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${sp.get("download") ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
