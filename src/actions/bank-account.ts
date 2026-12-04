"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { NO_PERMISSION, requireManager, type ActionResult } from "@/lib/permissions";
import { setSetting } from "@/lib/settings";

const Schema = z.object({
  enabled: z.boolean(),
  bank: z.string().trim().min(1, "กรอกชื่อธนาคาร").max(80),
  accountName: z.string().trim().min(1, "กรอกชื่อบัญชี").max(120),
  number: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 10 && v.length <= 15, "เลขบัญชีต้องมี 10–15 หลัก"),
  branch: z.string().trim().max(80),
  branchCode: z.string().trim().max(10),
});

export async function saveBankAccount(input: z.input<typeof Schema>): Promise<ActionResult> {
  if (!(await requireManager())) return NO_PERMISSION;
  const parsed = Schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  await setSetting("bankAccount", parsed.data);
  refresh();
  return { ok: true, message: "บันทึกบัญชีรับโอนแล้ว" };
}

const ContactSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1, "กรอกหัวข้อ").max(60),
  company: z.string().trim().max(80),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 9 && v.length <= 10, "เบอร์โทรต้องมี 9–10 หลัก"),
  note: z.string().trim().max(300),
});

export async function saveContactCard(input: z.input<typeof ContactSchema>): Promise<ActionResult> {
  if (!(await requireManager())) return NO_PERMISSION;
  const parsed = ContactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  await setSetting("contactCard", parsed.data);
  refresh();
  return { ok: true, message: "บันทึกปุ่มโทรติดต่อแล้ว" };
}

const QuoteSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1, "กรอกหัวข้อ").max(60),
  intro: z.string().trim().max(120),
  items: z
    .string()
    .trim()
    .min(1, "ใส่รายการอย่างน้อย 1 ข้อ")
    .max(1000)
    .refine((v) => v.split("\n").filter((l) => l.trim()).length <= 8, "ใส่ได้ไม่เกิน 8 ข้อ"),
  noteTitle: z.string().trim().max(80),
  noteText: z.string().trim().max(200),
});

export async function saveQuoteCard(input: z.input<typeof QuoteSchema>): Promise<ActionResult> {
  if (!(await requireManager())) return NO_PERMISSION;
  const parsed = QuoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  await setSetting("quoteCard", parsed.data);
  refresh();
  return { ok: true, message: "บันทึกการ์ดขอใบเสนอราคาแล้ว" };
}

const GreetingSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1, "กรอกหัวข้อ").max(160),
  body: z.string().trim().max(400),
  showQuote: z.boolean(),
  showContact: z.boolean(),
});

export async function saveGreetingCard(input: z.input<typeof GreetingSchema>): Promise<ActionResult> {
  if (!(await requireManager())) return NO_PERMISSION;
  const parsed = GreetingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  await setSetting("greetingCard", parsed.data);
  refresh();
  return { ok: true, message: "บันทึกข้อความต้อนรับแล้ว" };
}
