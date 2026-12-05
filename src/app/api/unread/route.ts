import { getCurrentUser } from "@/lib/auth";
import { unreadSummary } from "@/lib/unread";

/** จำนวนแชทที่ยังไม่ได้อ่าน — หน้าเว็บถามทุก ~20 วินาทีเพื่ออัปเดตตัวเลข/แจ้งเตือน */
export async function GET() {
  await getCurrentUser();
  return Response.json(await unreadSummary(), { headers: { "Cache-Control": "private, no-store" } });
}
