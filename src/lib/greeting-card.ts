import type { messagingApi } from "@line/bot-sdk";
import { CONTACT_MENU_TEXT } from "@/lib/contact-card";
import { QUOTE_MENU_TEXT } from "@/lib/quote-card";

/** การ์ดทักทาย — ตอบเมื่อลูกค้าพิมพ์ทักทายล้วน ๆ (ตั้งค่าในหน้า ข้อความตอบกลับ) */
export type GreetingCard = {
  enabled: boolean;
  /** บรรทัดแรก = คำทักทาย (ตัวเขียวใหญ่) บรรทัดถัดไป = ชื่อร้าน (ตัวหนา) */
  title: string;
  body: string;
  showQuote: boolean;
  showContact: boolean;
};

export const DEFAULT_GREETING_CARD: GreetingCard = {
  enabled: true,
  title: "สวัสดีครับ\nยินดีต้อนรับสู่ ร้าน CKAIRCOND วาล์วระบบชิลเลอร์",
  body: "ลูกค้าสนใจสินค้ารายการไหน พิมพ์ชื่อรุ่น หรือส่งรูปสินค้าแจ้งไว้ได้เลยครับ แอดมินจะรีบตอบกลับโดยเร็วที่สุด",
  showQuote: true,
  showContact: true,
};

/** ส่งให้ลูกค้าคนเดิมไม่เกินวันละครั้ง */
export const GREETING_COOLDOWN_MS = 24 * 3600_000;
/** แอดมินเพิ่งคุยกับลูกค้าภายในช่วงนี้ → ไม่ส่ง (กำลังคุยกันอยู่) */
export const GREETING_ACTIVE_CHAT_MS = 30 * 60_000;

/**
 * ข้อความเป็นคำทักทายล้วน ๆ หรือไม่ — "สวัสดีครับ", "หวัดดีค่ะ", "ดีครับ", "hello"
 * ทักพร้อมคำถาม ("สวัสดีครับ สนใจวาล์ว…") = ไม่ใช่ ให้แอดมินตอบเอง
 */
export function isGreeting(text: string | null | undefined) {
  if (!text) return false;
  const t = text
    .toLowerCase()
    .replace(/[\s.,!?~^*_\-()[\]"'“”…ๆ]+/g, "")
    .replace(/\p{Extended_Pictographic}|️|‍/gu, "");
  if (!t || t.length > 30) return false;
  const polite = "(ครับผม|ครับ|คับ|ครัช|คร้าบ|ค่ะ|คะ|ค่า|คร่า|จ้า|จ้ะ|จ๊ะ|ฮะ|ค้าบ|นะครับ|นะคะ|นะค่ะ)";
  const who = "(แอดมิน|admin|แอด|ร้าน|ทางร้าน|คุณ|พี่|น้อง|เจ้าหน้าที่)?";
  return new RegExp(
    `^((สวัสดี|สวัส|หวัดดี|หวัดดีจ้า|ซาหวัดดี|ดีจ้า|ฮัลโหล|ฮาโหล|สวัสดีตอน(เช้า|บ่าย|เย็น))${polite}?${who}${polite}?|ดี${polite}${who}|(hello|hi|hey|helo|hallo|sawasdee)${who})+$`,
  ).test(t);
}

function lines(title: string) {
  const [first, ...rest] = title.split("\n").map((l) => l.trim()).filter(Boolean);
  return { greet: first ?? "", rest: rest.join(" ") };
}

export function greetingSummary(c: GreetingCard) {
  const { greet, rest } = lines(c.title);
  const choices = [c.showQuote && "ขอใบเสนอราคา", c.showContact && "ติดต่อฝ่ายขาย / วิศวกร"].filter(Boolean).join(" · ");
  return [greet, rest, c.body, choices && `หรือเลือก: ${choices}`].filter(Boolean).join("\n");
}

const GREEN = "#00A24F";
const BLUE = "#1F5FAD";

export function greetingMessages(c: GreetingCard): messagingApi.Message[] {
  const { greet, rest } = lines(c.title);
  const buttons: messagingApi.FlexComponent[] = [];
  if (c.showQuote) {
    buttons.push({
      type: "button",
      style: "primary",
      color: BLUE,
      height: "md",
      action: { type: "message", label: "ขอใบเสนอราคา", text: QUOTE_MENU_TEXT },
    });
  }
  if (c.showContact) {
    // ปุ่มขอบเขียว (ปุ่มของ LINE ทำขอบไม่ได้ จึงใช้กล่องที่กดได้)
    buttons.push({
      type: "box",
      layout: "vertical",
      borderWidth: "medium",
      borderColor: GREEN,
      cornerRadius: "8px",
      paddingAll: "11px",
      justifyContent: "center",
      action: { type: "message", label: "ติดต่อฝ่ายขาย / วิศวกร", text: CONTACT_MENU_TEXT },
      contents: [{ type: "text", text: "ติดต่อฝ่ายขาย / วิศวกร", size: "md", weight: "bold", color: GREEN, align: "center" }],
    });
  }

  const flex: messagingApi.FlexMessage = {
    type: "flex",
    altText: greetingSummary(c).slice(0, 400),
    contents: {
      type: "bubble",
      size: "kilo",
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "18px",
        spacing: "sm",
        contents: [
          ...(greet ? [{ type: "text" as const, text: greet, size: "xl" as const, weight: "bold" as const, color: GREEN, wrap: true }] : []),
          ...(rest ? [{ type: "text" as const, text: rest, size: "md" as const, weight: "bold" as const, color: "#111111", wrap: true }] : []),
          ...(c.body ? [{ type: "text" as const, text: c.body, size: "sm" as const, color: "#333333", wrap: true, margin: "md" as const }] : []),
        ],
      },
      ...(buttons.length
        ? {
            footer: {
              type: "box",
              layout: "vertical",
              spacing: "sm",
              paddingAll: "14px",
              paddingTop: "0px",
              contents: [
                { type: "separator", color: "#EEEEEE" },
                { type: "text", text: "หรือเลือกเรื่องที่ต้องการ", size: "xs", color: "#8A8A8A", margin: "md" },
                ...buttons,
              ],
            } satisfies messagingApi.FlexBox,
          }
        : {}),
    },
  };
  return [flex];
}
