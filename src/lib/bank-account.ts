import type { messagingApi } from "@line/bot-sdk";

/** บัญชีรับโอน — ตอบอัตโนมัติเมื่อลูกค้ากด Rich Menu "เลขบัญชีโอนเงิน" (ตั้งค่า → บัญชีรับโอน) */
export type BankAccount = {
  enabled: boolean;
  bank: string;
  accountName: string;
  number: string; // ตัวเลขล้วน 10 หลัก
  branch: string;
  branchCode: string;
};

export const DEFAULT_BANK_ACCOUNT: BankAccount = {
  enabled: true,
  bank: "ธ.ไทยพาณิชย์",
  accountName: "ห้างหุ้นส่วนจำกัด ซี.เค.แอร์คอนด์",
  number: "3652712734",
  branch: "เซ็นทรัล นอร์ทวิลล์",
  branchCode: "0365",
};

/** ข้อความที่ปุ่ม Rich Menu ส่งมา / postback data */
export const BANK_MENU_TEXT = "เลขบัญชีโอนเงิน";
export const BANK_POSTBACK = "bank-account";

const onlyDigits = (s: string) => s.replace(/\D/g, "");

/** 3652712734 → 365-271273-4 (รูปแบบเลขบัญชีธนาคารไทย 10 หลัก) */
export function formatAccountNumber(n: string) {
  const d = onlyDigits(n);
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 9)}-${d[9]}` : n.trim();
}

export function branchText(a: Pick<BankAccount, "branch" | "branchCode">) {
  const code = a.branchCode.trim();
  return code ? `${a.branch.trim()} (เลขสาขา ${code})` : a.branch.trim();
}

/** ลูกค้าขอเลขบัญชีหรือไม่ — ข้อความสั้น ๆ ที่ถามหาบัญชีโอน (กันข้อความยาวที่แค่พูดถึงคำว่าบัญชี) */
export function isBankRequest(text: string | null | undefined) {
  if (!text) return false;
  const t = text.replace(/\s+/g, "").toLowerCase();
  if (t === BANK_MENU_TEXT) return true;
  if (t.length > 24) return false;
  return /(ขอ)?(เลข)?บัญชี(โอน(เงิน)?|ธนาคาร|บริษัท|ร้าน)?(หน่อย|ด้วย|ครับ|ค่ะ|คะ|นะ)*\??$|^(ขอ)?(ช่องทาง)?โอนเงิน(ที่ไหน|ยังไง)?(ครับ|ค่ะ|คะ)?\??$|^โอนที่ไหน|^(bank|account)(no)?$/.test(t);
}

export function isBankPostback(data: string | null | undefined) {
  if (!data) return false;
  return data === BANK_POSTBACK || new URLSearchParams(data).get("action") === BANK_POSTBACK;
}

const PURPLE = "#4E2A84";

/** สรุปเป็นข้อความ — ใช้เป็น altText (แจ้งเตือนบนมือถือ) และบันทึกในประวัติแชท */
export function bankSummary(a: BankAccount) {
  return [
    a.bank,
    `ชื่อบัญชี ${a.accountName}`,
    `เลขบัญชี ${formatAccountNumber(a.number)}`,
    `สาขา ${branchText(a)}`,
    "",
    "กดค้างที่เลขบัญชีด้านล่างเพื่อคัดลอก",
    "โอนแล้วส่งสลิปในแชทนี้ได้เลยครับ",
  ].join("\n");
}

/** 2 ข้อความ: การ์ดบัญชี (มีปุ่มคัดลอก) + เลขบัญชีล้วนให้กดค้างคัดลอก */
export function bankMessages(a: BankAccount): messagingApi.Message[] {
  const digits = onlyDigits(a.number);
  const field = (label: string, value: string, big = false): messagingApi.FlexComponent => ({
    type: "box",
    layout: "vertical",
    spacing: "none",
    contents: [
      { type: "text", text: label, size: "xs", color: "#8A8A8A" },
      big
        ? { type: "text", text: value, size: "xxl", weight: "bold", color: PURPLE, wrap: true }
        : { type: "text", text: value, size: "md", weight: "bold", color: "#111111", wrap: true },
    ],
  });

  const flex: messagingApi.FlexMessage = {
    type: "flex",
    altText: bankSummary(a).slice(0, 400),
    contents: {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "horizontal",
        backgroundColor: PURPLE,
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
            contents: [{ type: "text", text: /ไทยพาณิชย์|scb/i.test(a.bank) ? "SCB" : "฿", size: "xs", weight: "bold", color: PURPLE, align: "center" }],
          },
          {
            type: "box",
            layout: "vertical",
            contents: [
              { type: "text", text: a.bank, size: "md", weight: "bold", color: "#FFFFFF", wrap: true },
              { type: "text", text: "บัญชีสำหรับโอนชำระเงิน", size: "xs", color: "#E4DCF0" },
            ],
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "lg",
        paddingAll: "18px",
        contents: [
          field("ชื่อบัญชี", a.accountName),
          field("เลขบัญชี", formatAccountNumber(a.number), true),
          field("สาขา", branchText(a)),
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "14px",
        paddingTop: "0px",
        contents: [
          {
            type: "button",
            style: "primary",
            color: PURPLE,
            height: "md",
            action: { type: "clipboard", label: "คัดลอกเลขบัญชี", clipboardText: digits },
          },
          { type: "separator", margin: "md" },
          {
            type: "text",
            text: "กดค้างที่เลขบัญชีด้านล่างเพื่อคัดลอก\nโอนแล้วส่งสลิปในแชทนี้ได้เลยครับ",
            size: "sm",
            color: "#555555",
            wrap: true,
            margin: "md",
          },
        ],
      },
    },
  };

  return [flex, { type: "text", text: digits }];
}
