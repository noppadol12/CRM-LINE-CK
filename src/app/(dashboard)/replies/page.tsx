import type { Metadata } from "next";
import { Suspense } from "react";
import { FileText, Hand, Landmark, Phone } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionCard, UsageView } from "./usage-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth";
import { getBankAccount, getContactCard, getGreetingCard, getQuoteCard } from "@/lib/bank-reply";
import { getMessageQuota } from "@/lib/line-send";
import { canManage } from "@/lib/permissions";
import { listQuickReplies } from "@/lib/quick-replies";
import { replyQuotaStarted, replyUsage } from "@/lib/reply-usage";
import { BankSettings } from "./bank-settings";
import { ContactSettings } from "./contact-settings";
import { GreetingSettings } from "./greeting-settings";
import { QuickRepliesManager } from "./quick-replies-manager";
import { QuoteSettings } from "./quote-settings";

export const metadata: Metadata = { title: "ข้อความตอบกลับ · CK CRM" };

export default function RepliesPage() {
  return (
    <>
      <PageHeader title="ข้อความตอบกลับ" description="จำนวนข้อความที่ใช้ · ตอบอัตโนมัติใน LINE · ข้อความสำเร็จรูปสำหรับทีม" />
      <div className="space-y-6">
        <Suspense fallback={<Skeleton className="h-56 rounded-xl" />}>
          <UsageSection />
        </Suspense>

        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">ตอบอัตโนมัติใน LINE</h2>
            <p className="text-sm text-muted-foreground">ระบบส่งการ์ดให้ทันทีเมื่อลูกค้ากด Rich Menu หรือพิมพ์ถาม — ทั้งแชทส่วนตัวและกลุ่ม</p>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
              <GreetingSection />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
              <BankSection />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
              <ContactSection />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
              <QuoteSection />
            </Suspense>
          </div>
        </section>

        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
          <QuickRepliesSection />
        </Suspense>
      </div>
    </>
  );
}

async function UsageSection() {
  // ข้อมูลสด (เวลาปัจจุบัน + โควตาจาก LINE) — ต้องรันตอนมีคนเปิดหน้า ไม่ใช่ตอน build
  await getCurrentUser();
  const [months, quota] = await Promise.all([replyUsage(6), getMessageQuota()]);
  return <UsageView months={months} quota={quota} started={replyQuotaStarted()} />;
}

async function GreetingSection() {
  const [user, card] = await Promise.all([getCurrentUser(), getGreetingCard()]);
  return (
    <SectionCard id="greeting" icon={Hand} tone="#0E9F6E" title="ข้อความต้อนรับ" description="ตอบเมื่อลูกค้าทักทาย + ปุ่มเลือกเรื่อง" enabled={card.enabled}>
      <GreetingSettings key={JSON.stringify(card)} card={card} canEdit={canManage(user)} />
    </SectionCard>
  );
}

async function BankSection() {
  const [user, account] = await Promise.all([getCurrentUser(), getBankAccount()]);
  return (
    <SectionCard id="bank" icon={Landmark} tone="#4E2A84" title="เลขบัญชีโอนเงิน" description="ส่งการ์ดบัญชี + ปุ่มคัดลอกเลขบัญชี" enabled={account.enabled}>
      <BankSettings key={JSON.stringify(account)} account={account} canEdit={canManage(user)} />
    </SectionCard>
  );
}

async function ContactSection() {
  const [user, card] = await Promise.all([getCurrentUser(), getContactCard()]);
  return (
    <SectionCard id="contact" icon={Phone} tone="#00A24F" title="ติดต่อฝ่ายขาย / วิศวกร" description="ส่งการ์ดเบอร์โทร + ปุ่มโทรเลย" enabled={card.enabled}>
      <ContactSettings key={JSON.stringify(card)} card={card} canEdit={canManage(user)} />
    </SectionCard>
  );
}

async function QuoteSection() {
  const [user, card] = await Promise.all([getCurrentUser(), getQuoteCard()]);
  return (
    <SectionCard id="quote" icon={FileText} tone="#1F5FAD" title="ขอใบเสนอราคา" description="ส่งรายการข้อมูลที่ต้องแจ้ง + ปุ่มส่งรูป" enabled={card.enabled}>
      <QuoteSettings key={JSON.stringify(card)} card={card} canEdit={canManage(user)} />
    </SectionCard>
  );
}

async function QuickRepliesSection() {
  const user = await getCurrentUser();
  const replies = await listQuickReplies();
  return (
    <Card id="quick-replies" className="scroll-mt-24 gap-0 pb-0">
      <CardHeader className="border-b pb-5">
        <CardTitle>ข้อความสำเร็จรูป</CardTitle>
        <CardDescription>กดปุ่ม ⚡ ในห้องแชทเพื่อแทรกข้อความที่ตอบบ่อย เช่น ค่าส่ง เวลาเปิดร้าน</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <QuickRepliesManager replies={replies} canEdit={canManage(user)} />
      </CardContent>
    </Card>
  );
}
