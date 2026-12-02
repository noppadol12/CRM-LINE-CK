import type { messagingApi } from "@line/bot-sdk";

/** การ์ดโทรติดต่อ — ตอบอัตโนมัติเมื่อลูกค้ากด Rich Menu "ติดต่อฝ่ายขาย/วิศวกร" (ตั้งค่า → ปุ่มโทรติดต่อ) */
export type ContactCard = {
  enabled: boolean;
  title: string;
  company: string;
  phone: string; // ตัวเลขล้วน
  note: string;
};

export const DEFAULT_CONTACT_CARD: ContactCard = {
  enabled: true,
  title: "ติดต่อฝ่ายขาย / วิศวกร",
  company: "หจก.ซี.เค แอร์คอนด์",
  phone: "0808265970",
  note: "สอบถามราคา สเปกสินค้า หรือปรึกษางานติดตั้ง โทรคุยกับฝ่ายขายและวิศวกรได้โดยตรงครับ",
};

export const CONTACT_MENU_TEXT = "ติดต่อฝ่ายขาย/วิศวกร";
export const CONTACT_POSTBACK = "contact";

const onlyDigits = (s: string) => s.replace(/\D/g, "");

/** 0808265970 → 080-826-5970 · 021234567 → 02-123-4567 */
export function formatPhoneNumber(n: string) {
  const d = onlyDigits(n);
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 9) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`;
  return n.trim();
}

/** ลูกค้าขอช่องทางโทร/ติดต่อฝ่ายขายหรือไม่ — เฉพาะข้อความสั้น ๆ */
export function isContactRequest(text: string | null | undefined) {
  if (!text) return false;
  const t = text.replace(/\s+/g, "").toLowerCase();
  if (t === CONTACT_MENU_TEXT || t === "ติดต่อฝ่ายขาย/วิศวกร" || t === "ติดต่อฝ่ายขายวิศวกร") return true;
  if (t.length > 24) return false;
  return /^(ขอ)?(ติดต่อ|คุยกับ|สอบถาม)(ฝ่าย)?(ขาย|วิศวกร|เซลล์|เซล|แอดมิน|เจ้าหน้าที่|พนักงาน)(\/?(วิศวกร|ฝ่ายขาย))?(หน่อย|ด้วย|ครับ|ค่ะ|คะ|ได้ไหม|ได้มั้ย)*\??$|^(ขอ)?เบอร์(โทร(ศัพท์)?|ติดต่อ|ร้าน|บริษัท|เซลล์|ฝ่ายขาย)?(หน่อย|ด้วย|ครับ|ค่ะ|คะ)*\??$|^(ขอ)?ช่องทางติดต่อ(หน่อย|ครับ|ค่ะ|คะ)*\??$|^(contact|call|phone)$/.test(t);
}

export function isContactPostback(data: string | null | undefined) {
  if (!data) return false;
  return data === CONTACT_POSTBACK || new URLSearchParams(data).get("action") === CONTACT_POSTBACK;
}

const GREEN = "#00A24F";

export function contactSummary(c: ContactCard) {
  return [
    c.title,
    c.company,
    `โทร ${formatPhoneNumber(c.phone)}`,
    c.note,
    "",
    "หรือพิมพ์ฝากข้อความไว้ในแชทนี้ได้เลย ทีมงานจะรีบติดต่อกลับครับ",
  ]
    .filter((l, i) => l || i === 4)
    .join("\n");
}

/** ไอคอนมือถือ (public/line/mobile.png) — LINE ต้องการลิงก์รูป https เต็ม */
export function mobileIconUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}/line/mobile.png` : null;
}

export function contactMessages(c: ContactCard, iconUrl: string | null = mobileIconUrl()): messagingApi.Message[] {
  const digits = onlyDigits(c.phone);
  const flex: messagingApi.FlexMessage = {
    type: "flex",
    altText: contactSummary(c).slice(0, 400),
    contents: {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "horizontal",
        backgroundColor: GREEN,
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
                : { type: "text", text: "📱", size: "lg", align: "center" },
            ],
          },
          {
            type: "box",
            layout: "vertical",
            contents: [
              { type: "text", text: c.title, size: "md", weight: "bold", color: "#FFFFFF", wrap: true },
              ...(c.company ? [{ type: "text" as const, text: c.company, size: "xs" as const, color: "#E3F6EC", wrap: true }] : []),
            ],
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "18px",
        contents: [
          {
            type: "box",
            layout: "vertical",
            contents: [
              { type: "text", text: "เบอร์โทร", size: "xs", color: "#8A8A8A" },
              { type: "text", text: formatPhoneNumber(c.phone), size: "xxl", weight: "bold", color: GREEN, action: { type: "uri", label: "โทร", uri: `tel:${digits}` } },
            ],
          },
          ...(c.note ? [{ type: "text" as const, text: c.note, size: "sm" as const, color: "#444444", wrap: true }] : []),
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        paddingAll: "14px",
        paddingTop: "0px",
        contents: [
          { type: "button", style: "primary", color: GREEN, height: "md", action: { type: "uri", label: "โทรเลย", uri: `tel:${digits}` } },
          { type: "button", style: "secondary", height: "md", action: { type: "clipboard", label: "คัดลอกเบอร์", clipboardText: digits } },
          { type: "separator", margin: "md" },
          {
            type: "text",
            text: "หรือพิมพ์ฝากข้อความไว้ในแชทนี้ได้เลย\nทีมงานจะรีบติดต่อกลับครับ",
            size: "sm",
            color: "#555555",
            wrap: true,
            margin: "md",
          },
        ],
      },
    },
  };
  return [flex];
}
