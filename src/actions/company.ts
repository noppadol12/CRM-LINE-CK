"use server";

import { getCurrentUser } from "@/lib/auth";
import { isValidTaxId, lookupRevenueDept, RdLookupError, type CompanyHit } from "@/lib/company-lookup";
import { prisma } from "@/lib/prisma";

export type CompanyLookupResult = {
  system: CompanyHit[];
  rd: CompanyHit[];
  /** ค้นสรรพากรแล้วหรือยัง (ต้องเป็นเลข 13 หลักที่ถูกต้อง) */
  rdSearched: boolean;
  rdError?: string;
  invalidTaxId?: boolean;
};

/** ค้นบริษัทจากชื่อหรือเลขผู้เสียภาษี — ในระบบก่อน แล้วค่อยถามกรมสรรพากร */
export async function lookupCompany(query: string, exceptCustomerId?: string): Promise<CompanyLookupResult> {
  await getCurrentUser();
  const q = query.trim().slice(0, 120);
  const digits = q.replace(/[\s-]/g, "");
  const isTaxQuery = /^\d+$/.test(digits);
  const empty: CompanyLookupResult = { system: [], rd: [], rdSearched: false };
  if (isTaxQuery ? digits.length < 5 : q.length < 2) return empty;

  const rows = await prisma.customer.findMany({
    where: {
      deletedAt: null,
      ...(exceptCustomerId ? { id: { not: exceptCustomerId } } : {}),
      ...(isTaxQuery ? { taxId: { startsWith: digits } } : { company: { contains: q, mode: "insensitive" } }),
    },
    select: { company: true, taxId: true, branch: true, address: true, fullName: true, lineName: true },
    orderBy: [{ taxId: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }],
    take: 30,
  });

  // รวมรายการซ้ำ (บริษัทเดียวกันหลายผู้ติดต่อ) — ยึดรายการที่มีเลขภาษี/ที่อยู่ครบที่สุด
  const seen = new Map<string, CompanyHit>();
  for (const r of rows) {
    if (!r.company) continue;
    const key = r.taxId ? `${r.taxId}:${r.branch ?? ""}` : r.company.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.set(key, {
      source: "system",
      company: r.company,
      taxId: r.taxId,
      branch: r.branch,
      address: r.address,
      usedBy: r.fullName || r.lineName || undefined,
    });
  }
  const system = [...seen.values()].slice(0, 6);

  if (!isTaxQuery || digits.length !== 13) return { ...empty, system };
  if (!isValidTaxId(digits)) return { ...empty, system, invalidTaxId: true };

  try {
    const rd = await lookupRevenueDept(digits);
    return { system, rd, rdSearched: true };
  } catch (e) {
    return { system, rd: [], rdSearched: true, rdError: e instanceof RdLookupError ? e.message : "ค้นจากกรมสรรพากรไม่สำเร็จ" };
  }
}
