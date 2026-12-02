import "server-only";
import type { messagingApi } from "@line/bot-sdk";
import { bankMessages, bankSummary, DEFAULT_BANK_ACCOUNT, type BankAccount } from "@/lib/bank-account";
import { contactMessages, contactSummary, DEFAULT_CONTACT_CARD, type ContactCard } from "@/lib/contact-card";
import { getLineClient } from "@/lib/line";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";

export async function getBankAccount(): Promise<BankAccount> {
  const s = await getSetting<Partial<BankAccount>>("bankAccount");
  const pick = (k: Exclude<keyof BankAccount, "enabled">) => s?.[k]?.toString().trim() || DEFAULT_BANK_ACCOUNT[k];
  return {
    enabled: s?.enabled ?? DEFAULT_BANK_ACCOUNT.enabled,
    bank: pick("bank"),
    accountName: pick("accountName"),
    number: pick("number"),
    branch: pick("branch"),
    branchCode: s?.branchCode !== undefined ? s.branchCode.trim() : DEFAULT_BANK_ACCOUNT.branchCode,
  };
}

export async function getContactCard(): Promise<ContactCard> {
  const s = await getSetting<Partial<ContactCard>>("contactCard");
  return {
    enabled: s?.enabled ?? DEFAULT_CONTACT_CARD.enabled,
    title: s?.title?.trim() || DEFAULT_CONTACT_CARD.title,
    company: s?.company !== undefined ? s.company.trim() : DEFAULT_CONTACT_CARD.company,
    phone: s?.phone?.trim() || DEFAULT_CONTACT_CARD.phone,
    note: s?.note !== undefined ? s.note.trim() : DEFAULT_CONTACT_CARD.note,
  };
}

const COOLDOWN_MS = 60_000; // กดเมนูรัว ๆ ไม่ต้องส่งซ้ำ

export type AutoReplyKind = "bank" | "contact";

async function build(kind: AutoReplyKind) {
  if (kind === "bank") {
    const a = await getBankAccount();
    const messages = bankMessages(a);
    return { enabled: a.enabled, messages, texts: [bankSummary(a), (messages[1] as { text: string }).text], preview: "ส่งเลขบัญชีโอนเงินอัตโนมัติ" };
  }
  const c = await getContactCard();
  return { enabled: c.enabled, messages: contactMessages(c), texts: [contactSummary(c)], preview: "ส่งปุ่มโทรติดต่ออัตโนมัติ" };
}

/**
 * ตอบอัตโนมัติด้วย reply token (ฟรี ไม่นับโควตา) แล้วบันทึกลงประวัติแชท
 * คืน true ถ้าใช้ reply token ไปแล้ว (ห้ามเก็บ token นี้ไว้ใช้ต่อ)
 */
export async function autoReply(kind: AutoReplyKind, customerId: string, replyToken: string, at: Date): Promise<boolean> {
  const { enabled, messages, texts, preview } = await build(kind);
  if (!enabled) return false;
  const client = getLineClient();
  if (!client) return false;

  const firstLine = texts[0].split("\n")[0];
  const recent = await prisma.chatMessage.findFirst({
    where: {
      customerId,
      direction: "OUTBOUND",
      sentVia: "auto",
      text: { startsWith: firstLine },
      sentAt: { gte: new Date(at.getTime() - COOLDOWN_MS) },
    },
    select: { id: true },
  });
  if (recent) return false;

  let ids: (string | null)[] = [];
  try {
    const res = await client.replyMessage({ replyToken, messages });
    ids = (res.sentMessages ?? []).map((m) => m.id ?? null);
  } catch (e) {
    console.error(`[auto-reply:${kind}] reply failed`, e);
    return true; // token ถูกใช้/หมดอายุแล้ว
  }

  const sentAt = new Date(Math.max(Date.now(), at.getTime() + 1));
  await prisma.$transaction([
    ...messages.map((m: messagingApi.Message, i) =>
      prisma.chatMessage.create({
        data: {
          customerId,
          direction: "OUTBOUND",
          type: "TEXT",
          text: texts[i],
          payload: m as object,
          lineMessageId: ids[i] ?? null,
          sentVia: "auto",
          sentAt: new Date(sentAt.getTime() + i),
        },
      }),
    ),
    prisma.customer.updateMany({
      where: { id: customerId, OR: [{ lastMessageAt: null }, { lastMessageAt: { lt: sentAt } }] },
      data: { lastMessageAt: new Date(sentAt.getTime() + messages.length), lastMessagePreview: preview },
    }),
  ]);
  return true;
}
