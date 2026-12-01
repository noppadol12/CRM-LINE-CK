import "server-only";
import path from "node:path";
import {
  Document,
  Font,
  G,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import {
  LABEL_CARRIERS,
  type Label,
  type LabelLayout,
  type Sender,
} from "@/lib/labels";

/**
 * ใบปะหน้าเป็นไฟล์ PDF จริง (เวกเตอร์) — ใช้บนมือถือที่สั่งพิมพ์หน้าเว็บไม่ได้
 * หน้าตาเหมือนหน้าพิมพ์ HTML (label-sheets.tsx) · หน่วยเป็น pt (1 px CSS = 0.75 pt)
 */

const FONT_DIR = path.join(process.cwd(), "src/assets/fonts");
let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  Font.register({
    family: "Plex",
    fonts: [
      {
        src: path.join(FONT_DIR, "IBMPlexSansThai-Regular.ttf"),
        fontWeight: 400,
      },
      {
        src: path.join(FONT_DIR, "IBMPlexSansThai-Medium.ttf"),
        fontWeight: 500,
      },
      {
        src: path.join(FONT_DIR, "IBMPlexSansThai-SemiBold.ttf"),
        fontWeight: 600,
      },
      { src: path.join(FONT_DIR, "IBMPlexSansThai-Bold.ttf"), fontWeight: 700 },
    ],
  });
  // ภาษาไทยไม่มีเว้นวรรคระหว่างคำ — ตัดบรรทัดตามคำด้วย Intl.Segmenter (ไม่ใส่ขีด)
  const seg = new Intl.Segmenter("th", { granularity: "word" });
  Font.registerHyphenationCallback((word) => {
    if (!/\p{Script=Thai}/u.test(word)) return [{ string: word, hyphen: null }];
    return [...seg.segment(word)].map((p) => ({
      string: p.segment,
      hyphen: null,
    }));
  });
  fontsReady = true;
}

const MM = 72 / 25.4;
const px = (n: number) => n * 0.75;

const dateFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "2-digit",
});
const showDate = (d: string) => {
  const t = new Date(`${d}T12:00:00+07:00`);
  return Number.isNaN(t.getTime()) ? d : dateFmt.format(t);
};

const INK = "#111111";
const s = StyleSheet.create({
  page: { fontFamily: "Plex", color: INK },
  // ทุกอย่างวางแบบ absolute ในกรอบขนาด A4 พอดี — ไม่มีอะไรล้นจนขึ้นหน้าใหม่
  frame: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 210 * MM,
    height: 297 * MM,
  },
  head: {
    position: "absolute",
    top: 2 * MM,
    left: 6.5 * MM,
    right: 6.5 * MM,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: px(10.5),
    color: "#777777",
  },
  grid: {
    position: "absolute",
    top: 7 * MM,
    left: 6.5 * MM,
    right: 6.5 * MM,
    bottom: 6.5 * MM,
    borderWidth: px(1.5),
    borderColor: "#222222",
    borderStyle: "solid",
  },
  row: { flexDirection: "row", flexGrow: 1, flexBasis: 0 },
  slot: { flexGrow: 1, flexBasis: 0, overflow: "hidden" },
  lbl: { flexGrow: 1, flexDirection: "column" },
  sender: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderBottomWidth: px(1),
    borderBottomColor: "#d4d4d4",
    borderBottomStyle: "solid",
  },
  logo: {
    backgroundColor: "#00a24f",
    borderRadius: px(8),
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: "#ffffff", fontWeight: 700 },
  senderText: { flexShrink: 1, color: "#333333" },
  to: { flexGrow: 1, flexShrink: 1, overflow: "hidden" },
  toHead: { flexDirection: "row", alignItems: "center" },
  tag: { backgroundColor: INK, color: "#ffffff", fontWeight: 700 },
  table: {
    borderWidth: px(1.5),
    borderColor: INK,
    borderStyle: "solid",
    borderRadius: px(8),
  },
  k: { color: "#555555" },
  carriers: { flexDirection: "row", flexWrap: "wrap" },
  carrier: { flexDirection: "row", alignItems: "center" },
  check: {
    borderColor: INK,
    borderStyle: "solid",
    alignItems: "center",
    justifyContent: "center",
  },
});

function Check({ on, size }: { on: boolean; size: number }) {
  return (
    <View
      style={[
        s.check,
        {
          width: size,
          height: size,
          borderWidth: size > 14 ? 1.5 : 1.1,
          borderRadius: size > 14 ? 3 : 2.25,
        },
      ]}
    >
      {on && (
        <Svg width={size - 4} height={size - 4} viewBox="0 0 24 24">
          <Path
            d="M4 12.5 9.5 18 20 6"
            stroke={INK}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      )}
    </View>
  );
}

function Carriers({ value, big }: { value: string; big: boolean }) {
  const size = big ? px(20) : px(15);
  return (
    <View
      style={[
        s.carriers,
        big ? { flexDirection: "column", marginTop: px(6) } : {},
      ]}
    >
      {LABEL_CARRIERS.map((c) => (
        <View
          key={c.key}
          style={[
            s.carrier,
            big ? { marginBottom: px(7) } : { marginRight: px(14) },
          ]}
        >
          <Check on={value === c.key} size={size} />
          <Text
            style={{
              marginLeft: big ? px(9) : px(6),
              fontSize: big ? px(17) : px(13.5),
              fontWeight: value === c.key ? 700 : 500,
            }}
          >
            {c.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

function SenderRow({ sender, big }: { sender: Sender; big: boolean }) {
  const logo = big ? px(40) : px(34);
  return (
    <View
      style={[
        s.sender,
        {
          paddingBottom: big ? px(12) : px(10),
          alignItems: big ? "center" : "flex-start",
        },
      ]}
    >
      <View style={[s.logo, { width: logo, height: logo }]}>
        <Text style={[s.logoText, { fontSize: logo * 0.38 }]}>CK</Text>
      </View>
      <View
        style={[
          s.senderText,
          {
            marginLeft: big ? px(12) : px(10),
            fontSize: big ? px(13) : px(11.5),
            lineHeight: 1.45,
          },
        ]}
      >
        <Text>
          <Text style={{ fontWeight: 600, color: "#555555" }}>ผู้ส่ง </Text>
          <Text
            style={{
              fontWeight: 700,
              color: INK,
              fontSize: big ? px(15) : px(13),
            }}
          >
            {sender.name}
            {sender.phone ? ` · ${sender.phone}` : ""}
          </Text>
        </Text>
        <Text>{sender.address}</Text>
      </View>
    </View>
  );
}

function Recipient({ l, big }: { l: Label; big: boolean }) {
  const z = (sm: number, lg: number) => px(big ? lg : sm);
  return (
    // A5: คอลัมน์ผู้รับกว้างตามที่เหลือ (flexBasis 0) — ไม่งั้นข้อความถูกวัดกว้างเกินแล้วโดนตัด
    <View style={[s.to, big ? { flexBasis: 0, minWidth: 0 } : {}]}>
      <View
        style={[
          s.toHead,
          { justifyContent: big ? "flex-start" : "space-between" },
        ]}
      >
        <Text
          style={[
            s.tag,
            {
              fontSize: z(12, 14),
              paddingHorizontal: z(10, 12),
              paddingVertical: px(2),
              borderRadius: z(4, 5),
            },
          ]}
        >
          ผู้รับ
        </Text>
        {l.ref ? (
          <Text
            style={{
              fontSize: z(11, 12.5),
              color: "#555555",
              marginLeft: big ? px(10) : 0,
            }}
          >
            อ้างอิง {l.ref}
          </Text>
        ) : null}
      </View>
      <Text
        style={{
          fontSize: z(21, 28),
          fontWeight: 700,
          lineHeight: 1.3,
          marginTop: z(8, 10),
        }}
      >
        {l.name}
      </Text>
      {l.company ? (
        <Text
          style={{
            fontSize: z(14, 17),
            fontWeight: 500,
            lineHeight: 1.35,
            color: "#333333",
            marginTop: px(4),
          }}
        >
          {l.company}
        </Text>
      ) : null}
      {l.phone ? (
        <Text
          style={{
            fontSize: z(19, 24),
            fontWeight: 700,
            lineHeight: 1.3,
            marginTop: px(6),
          }}
        >
          โทร {l.phone}
        </Text>
      ) : null}
      <Text
        style={{
          fontSize: z(15.5, 20),
          lineHeight: big ? 1.55 : 1.5,
          marginTop: z(8, 10),
        }}
      >
        {l.address}
      </Text>
      {l.note ? (
        <View
          style={{
            marginTop: z(10, 14),
            alignSelf: "flex-start",
            borderWidth: big ? px(1.5) : px(1),
            borderColor: INK,
            borderStyle: "solid",
            borderRadius: z(6, 8),
            paddingVertical: z(5, 6),
            paddingHorizontal: z(9, 12),
          }}
        >
          <Text style={{ fontSize: z(12.5, 14.5), lineHeight: 1.4 }}>
            หมายเหตุ: {l.note}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function SmallLabel({ l, sender }: { l: Label; sender: Sender }) {
  const line = { borderColor: INK, borderStyle: "solid" as const };
  return (
    <View
      style={[
        s.lbl,
        {
          paddingTop: px(20),
          paddingHorizontal: px(20),
          paddingBottom: px(18),
        },
      ]}
    >
      <SenderRow sender={sender} big={false} />
      <View style={{ height: px(12) }} />
      <Recipient l={l} big={false} />
      <View style={{ height: px(12) }} />
      <View style={s.table}>
        <View
          style={[
            {
              paddingVertical: px(7),
              paddingHorizontal: px(10),
              borderBottomWidth: px(1),
            },
            line,
          ]}
        >
          <Text style={[s.k, { fontSize: px(10.5), marginBottom: px(4) }]}>
            ขนส่ง
          </Text>
          <Carriers value={l.carrier} big={false} />
        </View>
        <View style={{ flexDirection: "row" }}>
          <View
            style={[
              {
                flex: 1,
                paddingVertical: px(6),
                paddingHorizontal: px(10),
                borderRightWidth: px(1),
              },
              line,
            ]}
          >
            <Text style={[s.k, { fontSize: px(10.5) }]}>วันที่ส่ง</Text>
            <Text
              style={{ fontSize: px(14), fontWeight: 700, lineHeight: 1.3 }}
            >
              {showDate(l.date)}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              paddingVertical: px(6),
              paddingHorizontal: px(10),
              flexDirection: "row",
              alignItems: "flex-end",
              justifyContent: "space-between",
            }}
          >
            <Text style={[s.k, { fontSize: px(10.5), marginBottom: px(3) }]}>
              กล่อง
            </Text>
            <Text
              style={{ fontSize: px(22), fontWeight: 700, lineHeight: 1.1 }}
            >
              {l.box}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function LargeLabel({ l, sender }: { l: Label; sender: Sender }) {
  const line = { borderColor: INK, borderStyle: "solid" as const };
  return (
    <View
      style={[
        s.lbl,
        {
          paddingTop: px(26),
          paddingHorizontal: px(30),
          paddingBottom: px(24),
        },
      ]}
    >
      <SenderRow sender={sender} big />
      <View style={{ height: px(16) }} />
      <View style={{ flexGrow: 1, flexShrink: 1, flexDirection: "row" }}>
        <Recipient l={l} big />
        <View
          style={[
            {
              width: px(200),
              marginLeft: px(22),
              alignSelf: "flex-start",
              borderWidth: px(2),
              borderRadius: px(10),
            },
            line,
          ]}
        >
          <View
            style={[
              {
                paddingVertical: px(9),
                paddingHorizontal: px(12),
                borderBottomWidth: px(1.5),
              },
              line,
            ]}
          >
            <Text style={[s.k, { fontSize: px(12) }]}>ขนส่ง</Text>
            <Carriers value={l.carrier} big />
          </View>
          <View
            style={[
              {
                paddingVertical: px(9),
                paddingHorizontal: px(12),
                borderBottomWidth: px(1.5),
              },
              line,
            ]}
          >
            <Text style={[s.k, { fontSize: px(12) }]}>วันที่ส่ง</Text>
            <Text
              style={{ fontSize: px(16), fontWeight: 700, lineHeight: 1.3 }}
            >
              {showDate(l.date)}
            </Text>
          </View>
          <View style={{ paddingVertical: px(9), paddingHorizontal: px(12) }}>
            <Text style={[s.k, { fontSize: px(12) }]}>กล่อง</Text>
            <Text
              style={{ fontSize: px(34), fontWeight: 700, lineHeight: 1.1 }}
            >
              {l.box}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Scissors({
  x,
  y,
  rotate,
}: {
  x: number;
  y: number;
  rotate?: boolean;
}) {
  return (
    <Svg
      width={10.5}
      height={10.5}
      viewBox="0 0 24 24"
      style={{ position: "absolute", left: x, top: y }}
    >
      <G transform={rotate ? "rotate(90 12 12)" : undefined}>
        <Path
          d="M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"
          stroke="#777777"
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}

function LabelsDoc({
  labels,
  layout,
  sender,
}: {
  labels: Label[];
  layout: LabelLayout;
  sender: Sender;
}) {
  const per = layout === "4" ? 4 : 2;
  const pages: Label[][] = [];
  for (let i = 0; i < labels.length; i += per)
    pages.push(labels.slice(i, i + per));
  const rule = { borderColor: "#222222", borderStyle: "solid" as const };
  const H = 297 * MM;
  const W = 210 * MM;

  return (
    <Document
      title="ใบปะหน้าพัสดุ"
      author={sender.name}
      creator="CK CRM"
      producer="CK CRM"
    >
      {pages.map((page, p) => (
        <Page key={p} size="A4" style={s.page}>
          <View style={s.frame} wrap={false}>
            <View style={s.head}>
              <Text>ตัดตามเส้นกรอบ</Text>
              <Text>
                {sender.name} · ใบปะหน้า{" "}
                {layout === "4" ? "A4 / 4 ช่อง" : "A5 / 2 ใบ"} · แผ่น {p + 1}/
                {pages.length}
              </Text>
            </View>
            <View style={s.grid}>
              {(layout === "4" ? [0, 2] : [0, 1]).map((start) => (
                <View key={start} style={s.row}>
                  {(layout === "4" ? [start, start + 1] : [start]).map((i) => (
                    <View key={i} style={s.slot}>
                      {page[i] ? (
                        layout === "4" ? (
                          <SmallLabel l={page[i]} sender={sender} />
                        ) : (
                          <LargeLabel l={page[i]} sender={sender} />
                        )
                      ) : null}
                    </View>
                  ))}
                </View>
              ))}
              {/* เส้นตัด — วาดทับทั้งแผ่น ช่องที่ว่างก็ยังมีเส้น */}
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: "50%",
                  borderTopWidth: px(1.5),
                  ...rule,
                }}
              />
              {layout === "4" && (
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: "50%",
                    borderLeftWidth: px(1.5),
                    ...rule,
                  }}
                />
              )}
            </View>
            <Scissors x={1.2 * MM} y={7 * MM + (H - 13.5 * MM) / 2 - 5.25} />
            {layout === "4" && (
              <Scissors x={W / 2 - 5.25} y={H - 1.2 * MM - 10.5} rotate />
            )}
          </View>
        </Page>
      ))}
      {/* เส้นตัด — วาดทับทั้งแผ่น ช่องว่างก็ยังมีเส้น */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "50%",
          borderTopWidth: px(1.5),
          ...rule,
        }}
      />
      {layout === "4" && (
        <View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: "50%",
            borderLeftWidth: px(1.5),
            ...rule,
          }}
        />
      )}
    </Document>
  );
}

export async function renderLabelsPdf(
  labels: Label[],
  layout: LabelLayout,
  sender: Sender,
) {
  registerFonts();
  return renderToBuffer(
    <LabelsDoc labels={labels} layout={layout} sender={sender} />,
  );
}
