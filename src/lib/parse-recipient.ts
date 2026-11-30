/** แยกข้อความที่คัดลอกมาวาง (จาก LINE, Shopee, Excel ฯลฯ) → ชื่อ / บริษัท / เบอร์ / ที่อยู่ / หมายเหตุ */

export type ParsedRecipient = { name: string; company: string; phone: string; address: string; note: string };

// เบอร์ไทย: 0X-XXX-XXXX, 0XXXXXXXXX, +66 X XXXX XXXX, 02-XXX-XXXX (คั่นด้วย - . หรือเว้นวรรคได้)
const PHONE_RE = /(?:(?:โทร(?:ศัพท์)?|เบอร์(?:โทร)?|มือถือ|tel\.?|phone)\s*[:：.]?\s*)?((?:\+?66[\s-]?|0)(?:\d[\s.-]?){8,9})(?!\d)/gi;
const LABEL_RE =
  /^\s*(?:ชื่อ(?:ผู้รับ|ลูกค้า)?|ผู้รับ|คุณ(?=\s*[:：])|name|recipient|เบอร์(?:โทร(?:ศัพท์)?)?|โทร(?:ศัพท์)?|มือถือ|tel\.?|phone|mobile|ที่อยู่(?:จัดส่ง|ในการจัดส่ง|ผู้รับ)?|ส่งที่|address|บริษัท\/ร้าน)\s*[:：-]?\s*/i;
const NOTE_RE = /^\s*(?:หมายเหตุ|note|remark)\s*[:：-]?\s*/i;
const COMPANY_RE = /(?:บริษัท|บจก\.?|หจก\.?|ห้างหุ้นส่วน|ร้าน|co\.,?\s*ltd|company|limited|จำกัด)/i;
// คำที่บอกว่าเป็นที่อยู่
const ADDR_RE =
  /(?:\d+\/\d+|เลขที่|หมู่(?:ที่|บ้าน)?|ม\.\s?\d|ซ\.|ซอย|ถ\.|ถนน|ต\.|ตำบล|แขวง|อ\.|อำเภอ|เขต|จ\.|จังหวัด|กรุงเทพ|กทม|อาคาร|ชั้น|ห้อง|นิคม|\b\d{5}\b)/;

function cleanPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("66") ? `0${digits.slice(2)}` : digits;
  if (local.length === 10) return `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
  if (local.length === 9) return `${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}`;
  return raw.trim();
}

const tidy = (s: string) =>
  s
    .replace(/[\t ]+/g, " ")
    .replace(/\s*,\s*/g, " ")
    .replace(/^[\s,;:|/-]+|[\s,;:|/-]+$/g, "")
    .trim();

export function parseRecipient(text: string): ParsedRecipient {
  const phones: string[] = [];
  let note = "";
  const lines: string[] = [];

  for (const raw of text.replace(/\r/g, "").split("\n")) {
    if (!raw.trim()) continue;
    if (NOTE_RE.test(raw)) {
      note = tidy(raw.replace(NOTE_RE, ""));
      continue;
    }
    let line = raw.replace(LABEL_RE, "");
    line = line.replace(PHONE_RE, (m, num: string) => {
      // ไม่จับรหัสไปรษณีย์/บ้านเลขที่ที่บังเอิญยาว — เบอร์ต้องมี 9–10 หลัก
      const d = num.replace(/\D/g, "");
      if (d.length < 9 || d.length > 11) return m;
      phones.push(cleanPhone(num));
      return " ";
    });
    line = tidy(line.replace(/\(\s*\)/g, ""));
    if (line) lines.push(line);
  }

  let name = "";
  let company = "";
  const addr: string[] = [];

  for (const line of lines) {
    if (!company && COMPANY_RE.test(line) && !ADDR_RE.test(line.replace(COMPANY_RE, ""))) {
      company = line;
      continue;
    }
    if (!name && addr.length === 0) {
      // บรรทัดแรก: ถ้ามีชื่อนำหน้าที่อยู่ในบรรทัดเดียว เช่น "สมชาย ใจดี 12/3 ม.4 ..."
      const m = line.match(ADDR_RE);
      if (!m || m.index === undefined) {
        name = line;
        continue;
      }
      if (m.index > 0) {
        // บ้านเลขที่ไม่มี / เช่น "นายเอ 12 ม.5" → ตัวเลขท้ายชื่อเป็นของที่อยู่
        let cut = m.index;
        const tail = line.slice(0, cut).match(/\s(\d[\d/-]*\s*)$/);
        if (tail?.index !== undefined) cut = tail.index;
        name = tidy(line.slice(0, cut));
        addr.push(tidy(line.slice(cut)));
        continue;
      }
    }
    addr.push(line);
  }

  // ไม่เจอชื่อ แต่มีบริษัท → ใช้บริษัทเป็นชื่อ
  if (!name && company) {
    name = company;
    company = "";
  }

  return {
    name: name.slice(0, 200),
    company: company.slice(0, 200),
    phone: [...new Set(phones)].join(", ").slice(0, 80),
    address: addr.join(" ").slice(0, 600),
    note: note.slice(0, 300),
  };
}

/** วางหลายคนพร้อมกัน: คั่นด้วยบรรทัดว่าง และแต่ละก้อนต้องดูเป็นผู้รับ (มีเบอร์หรือรหัสไปรษณีย์) */
export function splitRecipients(text: string): string[] {
  const blocks = text
    .replace(/\r/g, "")
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length < 2) return [text];
  const looksLikeRecipient = (b: string) => new RegExp(PHONE_RE.source).test(b) || /\b\d{5}\b/.test(b);
  return blocks.every(looksLikeRecipient) ? blocks : [text];
}
