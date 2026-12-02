import "server-only";
import { bankMessages, bankSummary, DEFAULT_BANK_ACCOUNT, type BankAccount } from "@/lib/bank-account";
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

const COOLDOWN_MS = 60_000; // กดเมนูรัว ๆ ไม่ต้องส่งซ้ำ

/**
 * ตอบเลขบัญชีอัตโนมัติด้วย reply token (ฟรี ไม่นับโควตา) แล้วบันทึกลงประวัติแชท
 * คืน true ถ้าใช้ reply token ไปแล้ว (ห้ามเก็บ token นี้ไว้ใช้ต่อ)
 */
export async function replyBankAccount(customerId: string, replyToken: string, at: Date): Promise<boolean> {
  const account = await getBankAccount();
  if (!account.enabled) return false;
  const client = getLineClient();
  if (!client) return false;

  const recent = await prisma.chatMessage.findFirst({
    where: { customerId, direction: "OUTBOUND", sentVia: "auto", sentAt: { gte: new Date(at.getTime() - COOLDOWN_MS) } },
    select: { id: true },
  });
  if (recent) return false;

  const messages = bankMessages(account);
  let ids: (string | null)[] = [];
  try {
    const res = await client.replyMessage({ replyToken, messages });
    ids = (res.sentMessages ?? []).map((m) => m.id ?? null);
  } catch (e) {
    console.error("[bank-reply] reply failed", e);
    return true; // token ถูกใช้/หมดอายุแล้ว
  }

  // บันทึกในแชท: การ์ด (เก็บเป็นข้อความสรุป + payload flex) และเลขบัญชี
  const sentAt = new Date(Math.max(Date.now(), at.getTime() + 1));
  const texts = [bankSummary(account), (messages[1] as { text: string }).text];
  await prisma.$transaction([
    ...messages.map((m, i) =>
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
      data: { lastMessageAt: new Date(sentAt.getTime() + 1), lastMessagePreview: "ส่งเลขบัญชีโอนเงินอัตโนมัติ" },
    }),
  ]);
  return true;
}
