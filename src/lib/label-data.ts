import "server-only";
import { z } from "zod";
import { bangkokDayKey } from "@/lib/deal-stages";
import { expandLabels, labelCarrierOf, MAX_BOXES, type LabelInput, type LabelLayout } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

/** อ่านพารามิเตอร์หน้าพิมพ์ใบปะหน้า (?layout=4|2 & d=ข้อมูล | s=รหัสการส่ง) — ใช้ร่วมกับหน้า HTML และ PDF */

const ItemSchema = z.object({
  name: z.string().max(200),
  company: z.string().max(200).optional(),
  phone: z.string().max(80).optional(),
  address: z.string().max(600),
  note: z.string().max(300).optional(),
  ref: z.string().max(80).optional(),
  carrier: z.enum(["flash", "ems", "kex", ""]),
  boxes: z.number().int().min(1).max(MAX_BOXES),
  date: z.string().max(20),
});

function decode(d: string): LabelInput[] {
  try {
    const json = Buffer.from(d.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const parsed = z.array(ItemSchema).max(100).safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

async function fromShipments(ids: string[]): Promise<LabelInput[]> {
  if (!ids.length) return [];
  const rows = await prisma.shipment.findMany({
    where: { id: { in: ids.slice(0, 100) } },
    orderBy: { shippedAt: "asc" },
    select: {
      boxes: true,
      shippedAt: true,
      carrier: { select: { id: true, name: true } },
      deal: { select: { quoteNo: true } },
      customer: { select: { fullName: true, lineName: true, company: true, phone: true, address: true, shippingNote: true } },
    },
  });
  return rows.map((r) => ({
    name: r.customer.fullName || r.customer.lineName || "",
    company: r.customer.company ?? "",
    phone: r.customer.phone ?? "",
    address: r.customer.address ?? "",
    note: r.customer.shippingNote ?? "",
    ref: r.deal?.quoteNo ?? "",
    carrier: labelCarrierOf(r.carrier),
    boxes: r.boxes ?? 1,
    date: bangkokDayKey(r.shippedAt),
  }));
}

export async function loadLabels(get: (k: string) => string | null | undefined) {
  const layout: LabelLayout = get("layout") === "2" ? "2" : "4";
  const d = get("d") ?? "";
  const items = d ? decode(d) : await fromShipments((get("s") ?? "").split(",").map((x) => x.trim()).filter(Boolean));
  return { layout, labels: expandLabels(items) };
}
