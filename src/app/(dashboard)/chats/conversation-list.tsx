"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Ban, Bell, BellOff, ChevronDown, Loader2, Search, Star, Tag, Users, X } from "lucide-react";
import { setSoundMuted, setUnreadCount, useSoundMuted, useUnreadCount } from "@/components/layout/unread-store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Conversation } from "@/lib/chats";
import { displayName, timeAgo } from "@/lib/format";
import { PaymentTermBadge } from "@/components/customers/payment-term";
import { tagColor } from "@/lib/tag-colors";
import { cn, initials } from "@/lib/utils";
import { TagPicker, type TagOption } from "./tag-picker";


export function ConversationList({
  conversations,
  selectedId,
  tags,
  initialUnread = 0,
}: {
  conversations: Conversation[];
  selectedId: string | null;
  tags: TagOption[];
  /** จำนวนแชทที่ยังไม่ได้อ่านทั้งหมด (จากเซิร์ฟเวอร์) — อัปเดตต่อเองทุก ~20 วินาที */
  initialUnread?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const filter = params.get("f") === "unread" ? "unread" : params.get("f") === "fav" ? "fav" : "all";
  const picked = (params.get("t") ?? "").split(",").filter(Boolean);
  const pickedTags = tags.filter((t) => picked.includes(t.id));
  const unreadTotal = useUnreadCount(initialUnread);
  // หน้าแชทรีเฟรชทุก 5 วินาที → ส่งตัวเลขล่าสุดให้เมนู/แท็บล่างด้วย
  useEffect(() => setUnreadCount(initialUnread), [initialUnread]);
  /** ตั้งแท็กที่กรอง (หลายแท็ก = ห้องที่มีแท็กใดแท็กหนึ่ง) */
  const setTags = (ids: string[]) => start(() => router.replace(hrefWith({ t: ids.join(",") || null, c: null, n: null }), { scroll: false }));

  const hrefWith = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  useEffect(() => {
    if ((params.get("q") ?? "") === q.trim()) return;
    const t = setTimeout(() => start(() => router.replace(hrefWith({ q: q.trim() || null }), { scroll: false })), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <>
      <div className="space-y-3 border-b p-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <h1 className="text-lg font-semibold">แชท</h1>
          <div className="flex items-center gap-1">
            {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
            <SoundToggle />
          </div>
        </div>
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหาชื่อ ข้อความ"
            aria-label="ค้นหาห้องแชท"
            className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
        </label>
        {unreadTotal > 0 && filter !== "unread" && (
          <Link
            href={hrefWith({ f: "unread", c: null })}
            replace
            scroll={false}
            className="flex items-center gap-2 rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary transition-colors hover:bg-primary/15"
          >
            <span className="relative flex size-2.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
            </span>
            <span className="min-w-0 flex-1">
              ยังไม่ได้อ่าน <b className="tabular-nums">{unreadTotal}</b> แชท
            </span>
            <span className="shrink-0 text-xs font-medium">ดูเฉพาะที่รอตอบ ›</span>
          </Link>
        )}
        <div className="grid grid-cols-3 rounded-md bg-muted p-0.5 text-sm" role="tablist">
          {(["all", "unread", "fav"] as const).map((f) => (
            <Link
              key={f}
              role="tab"
              aria-selected={filter === f}
              href={hrefWith({ f: f === "all" ? null : f })}
              replace
              scroll={false}
              className={cn(
                "rounded px-3 py-1.5 text-center transition-colors",
                filter === f ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f === "all" ? (
                "ทั้งหมด"
              ) : f === "unread" ? (
                <span className="inline-flex items-center justify-center gap-1">
                  รอตอบ
                  {unreadTotal > 0 && (
                    <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground tabular-nums">
                      {unreadTotal > 99 ? "99+" : unreadTotal}
                    </span>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center justify-center gap-1">
                  <Star className="size-3.5" fill={filter === "fav" ? "currentColor" : "none"} /> โปรด
                </span>
              )}
            </Link>
          ))}
        </div>
        {tags.length > 0 && (
          <div className="space-y-2">
            <TagPicker
              tags={tags}
              picked={picked}
              onApply={setTags}
              trigger={
                <button
                  type="button"
                  className={cn(
                    "flex h-9 w-full items-center gap-2 rounded-md border bg-card px-3 text-left text-sm transition-colors hover:bg-accent",
                    picked.length ? "border-primary/60" : "border-input text-muted-foreground",
                  )}
                >
                  <Tag className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">
                    {picked.length ? `กรองแท็ก: ${pickedTags.map((t) => t.name).join(", ")}` : `กรองตามแท็ก (${tags.length})`}
                  </span>
                  {picked.length > 0 && (
                    <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{picked.length}</span>
                  )}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                </button>
              }
            />
            {pickedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="แท็กที่เลือก">
                {pickedTags.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTags(picked.filter((x) => x !== t.id))}
                    aria-label={`เอาแท็ก ${t.name} ออก`}
                    className="flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary-soft-foreground"
                  >
                    <span className={cn("size-2 rounded-full", tagColor(t.color).dot)} />
                    {t.name}
                    <X className="size-3 opacity-70" />
                  </button>
                ))}
                {pickedTags.length > 1 && (
                  <button type="button" onClick={() => setTags([])} className="rounded-full px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
                    ล้างทั้งหมด
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {conversations.length === 0 && (
          <li className="px-4 py-12 text-center text-sm text-muted-foreground">
            {picked.length ? "ไม่มีห้องแชทที่ติดแท็กนี้" : filter === "fav" ? "ยังไม่มีแชทโปรด — กดดาว ☆ ที่หัวห้องแชทเพื่อเพิ่ม" : filter === "unread" ? "ตอบครบทุกห้องแล้ว 🎉" : q ? "ไม่พบห้องแชท" : "ยังไม่มีแชท"}
          </li>
        )}
        {conversations.map((c) => {
          const name = displayName(c);
          const active = c.id === selectedId;
          const rowTags = c.tags.map((x) => x.tag);
          return (
            <li key={c.id}>
              <Link
                href={hrefWith({ c: c.id, n: null })}
                scroll={false}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors",
                  active ? "bg-primary-soft" : "hover:bg-accent active:bg-accent",
                )}
              >
                <div className="relative">
                  <Avatar className="size-11">
                    {c.pictureUrl && <AvatarImage src={c.pictureUrl} alt="" />}
                    <AvatarFallback>{initials(name)}</AvatarFallback>
                  </Avatar>
                  {c.followStatus === "UNFOLLOWED" ? (
                    <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-card p-0.5" title={c.chatType === "user" ? "บล็อก OA แล้ว" : "OA ออกจากกลุ่มแล้ว"}>
                      <Ban className="size-3 text-rose-500" />
                    </span>
                  ) : (
                    c.chatType !== "user" && (
                      <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-card p-0.5" title="แชทกลุ่ม">
                        <Users className="size-3 text-sky-600" />
                      </span>
                    )
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("truncate text-sm", c.unreadCount > 0 ? "font-semibold" : "font-medium")}>{name}</span>
                    {c.favoritedBy.length > 0 && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-500" aria-label="แชทโปรด" />}
                    <PaymentTermBadge term={c.paymentTerm} days={c.creditDays} short />
                    <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
                      {c.lastMessageAt && timeAgo(c.lastMessageAt).replace("ที่ผ่านมา", "")}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p className={cn("min-w-0 flex-1 truncate text-xs", c.unreadCount > 0 ? "text-foreground" : "text-muted-foreground")}>
                      {c.lastMessagePreview}
                    </p>
                    {rowTags.map((t) => (
                      <span key={t.name} className={cn("hidden shrink-0 rounded px-1.5 py-px text-[10px] sm:inline", tagColor(t.color).chip)}>
                        {t.name}
                      </span>
                    ))}
                    {rowTags.map((t) => (
                      <span key={`d-${t.name}`} className={cn("size-1.5 shrink-0 rounded-full sm:hidden", tagColor(t.color).dot)} title={t.name} />
                    ))}
                    {c.unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                        {c.unreadCount > 99 ? "99+" : c.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** เปิด/ปิดเสียงแจ้งเตือนข้อความใหม่ (จำแยกแต่ละเครื่อง) */
function SoundToggle() {
  const muted = useSoundMuted();
  return (
    <button
      type="button"
      onClick={() => setSoundMuted(!muted)}
      aria-pressed={!muted}
      aria-label={muted ? "เปิดเสียงแจ้งเตือน" : "ปิดเสียงแจ้งเตือน"}
      title={muted ? "เสียงแจ้งเตือน: ปิด" : "เสียงแจ้งเตือน: เปิด"}
      className="hit-area flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      {muted ? <BellOff className="size-4" /> : <Bell className="size-4" />}
    </button>
  );
}
