import "server-only";

/**
 * ค้นข้อมูลบริษัท/ร้านจาก
 *  1) ข้อมูลที่มีในระบบอยู่แล้ว (ลูกค้ารายอื่นที่บริษัท/เลขภาษีเดียวกัน)
 *  2) เว็บเซอร์วิสกรมสรรพากร — ผู้ประกอบการจดทะเบียน VAT (ใช้ฟรี user/pass = anonymous)
 *     https://www.rd.go.th/42535.html · ค้นได้ด้วยเลขประจำตัวผู้เสียภาษี 13 หลักเท่านั้น
 */

export type CompanyHit = {
  source: "system" | "rd";
  company: string;
  taxId: string | null;
  branch: string | null; // "00000" = สำนักงานใหญ่
  address: string | null;
  /** ลูกค้าในระบบที่ใช้ข้อมูลนี้ (source = system) */
  usedBy?: string;
};

/** ตรวจหลักสุดท้ายของเลขประจำตัวผู้เสียภาษี/บัตรประชาชน 13 หลัก */
export function isValidTaxId(id: string) {
  if (!/^\d{13}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(id[12]);
}

export function branchLabel(branch: string | null | undefined) {
  if (!branch) return null;
  const n = Number(branch);
  if (!Number.isFinite(n) || n === 0) return "สำนักงานใหญ่";
  return `สาขา ${branch.padStart(5, "0")}`;
}

/* ---------------- กรมสรรพากร (SOAP) ---------------- */

const RD_URL = process.env.RD_VAT_URL || "https://rdws.rd.go.th/serviceRD3/vatserviceRD3.asmx";
const RD_FALLBACK_NS = "https://rdws.rd.go.th/serviceRD3/vatserviceRD3";
let rdNamespace: string | null = null;

/** อ่าน targetNamespace จาก WSDL ครั้งเดียวต่อ instance — ไม่ต้องเดา SOAPAction */
async function namespace() {
  if (rdNamespace) return rdNamespace;
  try {
    const res = await fetch(`${RD_URL}?WSDL`, { signal: AbortSignal.timeout(6000), cache: "force-cache" });
    const wsdl = await res.text();
    rdNamespace = wsdl.match(/targetNamespace="([^"]+)"/)?.[1] ?? RD_FALLBACK_NS;
  } catch {
    rdNamespace = RD_FALLBACK_NS;
  }
  return rdNamespace;
}

const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
const xmlDecode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

/** ผลตอบกลับเป็น <vName><anyType>…</anyType>…</vName> — หนึ่ง anyType ต่อหนึ่งสาขา */
export function parseRdResponse(xml: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const body = xml.match(/<ServiceResult[^>]*>([\s\S]*)<\/ServiceResult>/)?.[1] ?? xml;
  for (const m of body.matchAll(/<(?:\w+:)?(v\w+)\b[^>]*>([\s\S]*?)<\/(?:\w+:)?\1>/g)) {
    const values = [...m[2].matchAll(/<(?:\w+:)?(?:anyType|string)\b[^>]*>([\s\S]*?)<\/(?:\w+:)?(?:anyType|string)>/g)].map((v) =>
      xmlDecode(v[1]).trim(),
    );
    out[m[1].toLowerCase()] = values.length ? values : [xmlDecode(m[2]).trim()];
  }
  return out;
}

const val = (v: string | undefined) => (v && v.trim() !== "-" ? v.trim() : "");

function withPrefix(prefix: string, v: string, already: RegExp) {
  if (!v) return "";
  return already.test(v) ? v : `${prefix}${v}`;
}

/** ประกอบที่อยู่ตามรูปแบบไทยจากช่องย่อยของสรรพากร */
export function rdAddress(f: Record<string, string>) {
  const bkk = /กรุงเทพ/.test(f.province ?? "");
  const parts = [
    val(f.housenumber) && val(f.housenumber),
    val(f.buildingname) && withPrefix("อาคาร", val(f.buildingname), /^อาคาร/),
    val(f.roomnumber) && `ห้อง ${val(f.roomnumber)}`,
    val(f.floornumber) && `ชั้น ${val(f.floornumber)}`,
    val(f.villagename) && withPrefix("หมู่บ้าน", val(f.villagename), /^(หมู่บ้าน|ม\.บ\.)/),
    val(f.moonumber) && `ม.${val(f.moonumber)}`,
    val(f.soiname) && withPrefix("ซ.", val(f.soiname), /^(ซ\.|ซอย)/),
    val(f.streetname) && withPrefix("ถ.", val(f.streetname), /^(ถ\.|ถนน)/),
    val(f.thambol) && withPrefix(bkk ? "แขวง" : "ต.", val(f.thambol), /^(ต\.|ตำบล|แขวง)/),
    val(f.amphur) && withPrefix(bkk ? "เขต" : "อ.", val(f.amphur), /^(อ\.|อำเภอ|เขต)/),
    val(f.province) && (bkk ? "กรุงเทพฯ" : withPrefix("จ.", val(f.province), /^(จ\.|จังหวัด)/)),
    val(f.postcode),
  ];
  return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

function companyName(title: string, name: string, surname: string) {
  const t = val(title);
  const n = val(name);
  const s = val(surname);
  const full = [n, s].filter(Boolean).join(" ");
  if (!t || full.startsWith(t)) return full;
  // คำนำหน้าบุคคลติดชื่อ (นายสมชาย) · คำนำหน้านิติบุคคลเว้นวรรค (บริษัท เอบีซี จำกัด)
  return /^(นาย|นาง|นางสาว|น\.ส\.|ด\.ช\.|ด\.ญ\.)$/.test(t) ? `${t}${full}` : `${t} ${full}`;
}

export class RdLookupError extends Error {}

export async function lookupRevenueDept(taxId: string): Promise<CompanyHit[]> {
  const ns = await namespace();
  const envelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
<soap:Body><Service xmlns="${xmlEscape(ns)}"><username>anonymous</username><password>anonymous</password><TIN>${xmlEscape(taxId)}</TIN><ProvinceCode>0</ProvinceCode><BranchNumber>0</BranchNumber><AmphurCode>0</AmphurCode></Service></soap:Body>
</soap:Envelope>`;

  let xml: string;
  try {
    const res = await fetch(RD_URL, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${ns.replace(/\/$/, "")}/Service"` },
      body: envelope,
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    xml = await res.text();
    if (!res.ok && !/ServiceResult/.test(xml)) throw new RdLookupError(`กรมสรรพากรตอบกลับ ${res.status}`);
  } catch (e) {
    if (e instanceof RdLookupError) throw e;
    const msg = e instanceof Error && e.name === "TimeoutError" ? "กรมสรรพากรตอบช้าเกินไป ลองใหม่อีกครั้ง" : "เชื่อมต่อกรมสรรพากรไม่ได้ในขณะนี้";
    console.error("[rd-lookup]", e);
    throw new RdLookupError(msg);
  }

  const f = parseRdResponse(xml);
  const err = val(f.vmsgerr?.[0]);
  const names = f.vname ?? [];
  if (!names.some((n) => val(n))) {
    if (err && !/ไม่พบ|not found/i.test(err)) throw new RdLookupError(err);
    return [];
  }
  const at = (k: string, i: number) => f[k]?.[i] ?? f[k]?.[0] ?? "";
  const hits: CompanyHit[] = names.map((_, i) => {
    const pick = (k: string) => at(`v${k}`, i);
    return {
      source: "rd" as const,
      company: companyName(pick("titlename"), pick("name"), pick("surname")),
      taxId: val(pick("nid")) || taxId,
      branch: (val(pick("branchnumber")) || "0").padStart(5, "0"),
      address:
        rdAddress({
          housenumber: pick("housenumber"),
          buildingname: pick("buildingname"),
          roomnumber: pick("roomnumber"),
          floornumber: pick("floornumber"),
          villagename: pick("villagename"),
          moonumber: pick("moonumber"),
          soiname: pick("soiname"),
          streetname: pick("streetname"),
          thambol: pick("thambol"),
          amphur: pick("amphur"),
          province: pick("province"),
          postcode: pick("postcode"),
        }) || null,
    };
  });
  // สำนักงานใหญ่ขึ้นก่อน
  return hits.filter((h) => h.company).sort((a, b) => Number(a.branch) - Number(b.branch)).slice(0, 20);
}
