import type { messagingApi } from "@line/bot-sdk";

/** การ์ดขอใบเสนอราคา — บอกลูกค้าว่าต้องส่งข้อมูลอะไรบ้าง (ตั้งค่า → การ์ดขอใบเสนอราคา) */
export type QuoteCard = {
  enabled: boolean;
  title: string;
  intro: string;
  /** หนึ่งบรรทัดต่อหนึ่งข้อ — "หัวข้อ | คำอธิบายย่อย" */
  items: string;
  noteTitle: string;
  noteText: string;
};

export const DEFAULT_QUOTE_CARD: QuoteCard = {
  enabled: true,
  title: "ขอใบเสนอราคา",
  intro: "รบกวนลูกค้าแจ้งข้อมูลดังนี้ครับ",
  items: ["ชื่อรุ่นสินค้า หรือภาพสินค้า | ถ่ายป้ายรุ่น / หน้าเว็บ / Shopee ก็ได้", "จำนวนที่ต้องการ", "นามบัตร | สำหรับออกใบเสนอราคาในนามบริษัท"].join("\n"),
  noteTitle: "เคยมีประวัติกับเราแล้ว?",
  noteText: "โปรดรอแอดมินตอบกลับสักครู่ครับ",
};

export const QUOTE_MENU_TEXT = "ขอใบเสนอราคา";
export const QUOTE_POSTBACK = "quote";

export function quoteItems(c: Pick<QuoteCard, "items">) {
  return c.items
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((l) => {
      const [title, ...rest] = l.split("|");
      return { title: title.trim(), sub: rest.join("|").trim() };
    });
}

/** ลูกค้าขอใบเสนอราคา/ขอราคาหรือไม่ — เฉพาะข้อความสั้น ๆ ที่ขึ้นต้นด้วยคำขอ */
export function isQuoteRequest(text: string | null | undefined) {
  if (!text) return false;
  const t = text.replace(/\s+/g, "").toLowerCase();
  if (t === QUOTE_MENU_TEXT) return true;
  if (t.length > 28) return false;
  return /^(ขอ|อยากได้|ต้องการ|รบกวนขอ|รบกวนทำ)?(ใบ)?(เสนอราคา|quotation|quote)(หน่อย|ด้วย|ครับ|ค่ะ|คะ|นะ|ได้ไหม|ได้มั้ย)*\??$|^(ขอ|สอบถาม)ราคา(หน่อย|ด้วย|ครับ|ค่ะ|คะ)*\??$/.test(t);
}

export function isQuotePostback(data: string | null | undefined) {
  if (!data) return false;
  return data === QUOTE_POSTBACK || new URLSearchParams(data).get("action") === QUOTE_POSTBACK;
}

const BLUE = "#1F5FAD";

export function quoteSummary(c: QuoteCard) {
  const items = quoteItems(c).map((it, i) => `${i + 1}. ${it.title}${it.sub ? ` (${it.sub})` : ""}`);
  return [c.title, c.intro, ...items, "", [c.noteTitle, c.noteText].filter(Boolean).join(" ")].join("\n").trim();
}

export function quoteIconUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}/line/quote.png` : null;
}

export function quoteMessages(c: QuoteCard, iconUrl: string | null = quoteIconUrl()): messagingApi.Message[] {
  const items = quoteItems(c);
  const rows: messagingApi.FlexComponent[] = items.flatMap((it, i) => {
    const row: messagingApi.FlexComponent = {
      type: "box",
      layout: "horizontal",
      spacing: "md",
      paddingTop: "8px",
      paddingBottom: "8px",
      contents: [
        {
          type: "box",
          layout: "vertical",
          width: "24px",
          height: "24px",
          cornerRadius: "12px",
          backgroundColor: "#E6F0FB",
          justifyContent: "center",
          flex: 0,
          contents: [{ type: "text", text: String(i + 1), size: "xs", weight: "bold", color: BLUE, align: "center" }],
        },
        {
          type: "box",
          layout: "vertical",
          contents: [
            { type: "text", text: it.title, size: "md", color: "#111111", wrap: true },
            ...(it.sub ? [{ type: "text" as const, text: it.sub, size: "xs" as const, color: "#777777", wrap: true }] : []),
          ],
        },
      ],
    };
    return i < items.length - 1 ? [row, { type: "separator", color: "#F0F0F0" }] : [row];
  });

  const flex: messagingApi.FlexMessage = {
    type: "flex",
    altText: quoteSummary(c).slice(0, 400),
    contents: {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "horizontal",
        backgroundColor: BLUE,
        paddingAll: "16px",
        spacing: "md",
        alignItems: "center",
        contents: [
          {
            type: "box",
            layout: "vertical",
            width: "38px",
            height: "38px",
            cornerRadius: "19px",
            backgroundColor: "#FFFFFF",
            justifyContent: "center",
            alignItems: "center",
            flex: 0,
            contents: [
              iconUrl
                ? { type: "image", url: iconUrl, size: "24px", aspectRatio: "1:1", aspectMode: "fit" }
                : { type: "text", text: "📄", size: "lg", align: "center" },
            ],
          },
          {
            type: "box",
            layout: "vertical",
            contents: [
              { type: "text", text: c.title, size: "md", weight: "bold", color: "#FFFFFF", wrap: true },
              ...(c.intro ? [{ type: "text" as const, text: c.intro, size: "xs" as const, color: "#DCE8F7", wrap: true }] : []),
            ],
          },
        ],
      },
      body: { type: "box", layout: "vertical", paddingAll: "18px", paddingBottom: "8px", contents: rows },
      ...(c.noteTitle || c.noteText
        ? {
            footer: {
              type: "box",
              layout: "vertical",
              paddingAll: "14px",
              paddingTop: "4px",
              contents: [
                {
                  type: "box",
                  layout: "vertical",
                  backgroundColor: "#F3F7FC",
                  cornerRadius: "10px",
                  paddingAll: "12px",
                  contents: [
                    ...(c.noteTitle ? [{ type: "text" as const, text: c.noteTitle, size: "sm" as const, weight: "bold" as const, color: "#33475F", wrap: true }] : []),
                    ...(c.noteText ? [{ type: "text" as const, text: c.noteText, size: "sm" as const, color: "#33475F", wrap: true }] : []),
                  ],
                },
              ],
            } satisfies messagingApi.FlexBox,
          }
        : {}),
    },
    // ปุ่มลัดใต้แชท: เปิดกล้อง / คลังรูป ส่งรูปสินค้าหรือนามบัตรได้ทันที
    quickReply: {
      items: [
        { type: "action", action: { type: "camera", label: "ถ่ายรูปสินค้า" } },
        { type: "action", action: { type: "cameraRoll", label: "เลือกรูป / นามบัตร" } },
      ],
    },
  };
  return [flex];
}
