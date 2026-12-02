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
