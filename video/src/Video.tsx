import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import {
  AbsoluteFill,
  Easing,
  Img,
  Interactive,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import durations from "./durations.json";
import {
  type Id,
  INSTALL,
  INTRO,
  type Step,
  WARNING_AFTER,
  WARNING_BEFORE,
} from "./scenes";

for (const [set, unicodeRange] of [
  ["arabic", "U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F"],
  ["latin", "U+0000-00FF, U+2000-200B, U+2010-206F"],
])
  for (const weight of ["400", "700"])
    loadFont({
      family: "Alexandria",
      url: staticFile(`alexandria-${set}-${weight}-normal.woff2`),
      weight,
      unicodeRange,
    });

export const FPS = 30;
export const LEAD = 0.3;
const TAIL = 0.6;
const LAST = 1.5; // وقفة في آخر الفيديو
export type Part = { id: Id; el: React.ReactNode };
export const frames = (id: Id, last: boolean) =>
  Math.round((LEAD + durations[id] + TAIL + (last ? LAST : 0)) * FPS);
export const startOf = (parts: Part[], i: number) =>
  parts.slice(0, i).reduce((sum, p) => sum + frames(p.id, false), 0);
export const totalFrames = (parts: Part[]) =>
  startOf(parts, parts.length - 1) + frames(parts[parts.length - 1].id, true);

export const GOLD = "#efbb52";
export const DEEP = "#073a40";
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='white' stroke-opacity='.09'%3E%3Cpolygon points='32.0,7.0 39.3,14.3 49.7,14.3 49.7,24.7 57.0,32.0 49.7,39.3 49.7,49.7 39.3,49.7 32.0,57.0 24.7,49.7 14.3,49.7 14.3,39.3 7.0,32.0 14.3,24.7 14.3,14.3 24.7,14.3'/%3E%3Cpath d='M32 0v7M32 57v7M0 32h7M57 32h7M0 0l14.3 14.3M64 0L49.7 14.3M0 64l14.3-14.3M64 64L49.7 49.7'/%3E%3C/g%3E%3C/svg%3E")`;

export const Rise: React.FC<{
  at?: number;
  name: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ at = 0, name, style, children }) => {
  const frame = useCurrentFrame();
  return (
    <Interactive.Div
      name={name}
      style={{
        ...style,
        opacity: interpolate(frame, [at, at + 10], [0, 1], clamp),
        translate: interpolate(frame, [at, at + 16], ["0px 36px", "0px 0px"], {
          ...clamp,
          easing: OUT,
        }),
      }}
    >
      {children}
    </Interactive.Div>
  );
};

const Logo: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="23 23 62 62">
    <path
      fill={GOLD}
      d="M54 23 63.08 32.08H75.92V44.92L85 54 75.92 63.08V75.92H63.08L54 85 44.92 75.92H32.08V63.08L23 54 32.08 44.92V32.08H44.92Z"
    />
    <path
      fill="#0a4550"
      d="M54 44.2C49.35 41.1 44.7 41.1 40.05 42.65V64.35C44.7 62.8 49.35 62.8 54 65.9 58.65 62.8 63.3 62.8 67.95 64.35V42.65C63.3 41.1 58.65 41.1 54 44.2Z"
    />
    <path stroke={GOLD} strokeWidth="1.6" d="M54 44.2V65.9" />
  </svg>
);

export const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill
    style={{
      alignItems: "center",
      justifyContent: "center",
      padding: 90,
      textAlign: "center",
    }}
  >
    {children}
  </AbsoluteFill>
);

const Hook: React.FC<{
  title: React.ReactNode;
  sub: string;
  subAt: number;
}> = ({ title, sub, subAt }) => {
  const { fps } = useVideoConfig();
  return (
    <Card>
      <Rise name="Logo">
        <Logo size={340} />
      </Rise>
      <Rise
        name="Title"
        at={8}
        style={{
          fontSize: 104,
          fontWeight: 700,
          lineHeight: 1.4,
          marginTop: 50,
        }}
      >
        {title}
      </Rise>
      <Rise
        name="Subtitle"
        at={subAt * fps}
        style={{ fontSize: 52, marginTop: 30, color: GOLD }}
      >
        {sub}
      </Rise>
    </Card>
  );
};

const Points: React.FC<{ title: string; rows: [number, string][] }> = ({
  title,
  rows,
}) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: 90 }}>
      <Rise
        name="Heading"
        style={{
          fontSize: 96,
          fontWeight: 700,
          lineHeight: 1.4,
          marginBottom: 60,
        }}
      >
        {title}
      </Rise>
      {rows.map(([at, text], i) => (
        <Rise
          key={text}
          name={`Point ${i + 1}`}
          at={at * fps}
          style={{
            fontSize: 58,
            lineHeight: 1.55,
            padding: "44px 0",
            borderTop: "2px solid #ffffff33",
            ...(i === rows.length - 1
              ? { color: GOLD, fontWeight: 700 }
              : null),
          }}
        >
          {text}
        </Rise>
      ))}
    </AbsoluteFill>
  );
};

const PHONE_W = 880;
const K = PHONE_W / 1080;

const Phone: React.FC<{ step: Step }> = ({ step }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { tap, mark, next } = step;
  const tapAt = tap ? (LEAD + tap.at) * fps : 0;
  const markAt = mark ? (LEAD + mark.at) * fps : 0;
  const screen: React.CSSProperties = {
    position: "absolute",
    width: PHONE_W,
    left: 0,
    top: 0,
  };
  return (
    <div
      style={{
        position: "absolute",
        top: 500,
        left: (1080 - PHONE_W) / 2 - 14,
        width: PHONE_W + 28,
        height: 1900 * K + 200,
        border: "14px solid #04191d",
        borderRadius: 84,
        overflow: "hidden",
        backgroundColor: "#04191d",
        boxShadow: "0 30px 90px #0008",
      }}
    >
      <Interactive.Div
        name="Screen"
        style={{
          position: "absolute",
          inset: 0,
          translate: `0px ${-(step.offset ?? 0) * K}px`,
        }}
      >
        <Img src={staticFile(`shots/${step.shot}.png`)} style={screen} />
        {next ? (
          <Img
            src={staticFile(`shots/${next}.png`)}
            style={{
              ...screen,
              opacity: interpolate(
                frame,
                [tapAt + 8, tapAt + 14],
                [0, 1],
                clamp,
              ),
            }}
          />
        ) : null}
        {mark ? (
          <div
            style={{
              position: "absolute",
              left: mark.x * K,
              top: mark.y * K,
              width: mark.w * K,
              height: mark.h * K,
              border: "6px solid #a8650a",
              borderRadius: 16,
              opacity: interpolate(frame, [markAt, markAt + 8], [0, 1], clamp),
            }}
          />
        ) : null}
        {tap ? (
          <>
            <div
              style={{
                position: "absolute",
                left: tap.x * K - 75,
                top: tap.y * K - 75,
                width: 150,
                height: 150,
                borderRadius: "50%",
                border: `8px solid ${GOLD}`,
                opacity: interpolate(
                  frame,
                  [tapAt, tapAt + 4, tapAt + 22],
                  [0, 1, 0],
                  clamp,
                ),
                scale: interpolate(
                  frame,
                  [tapAt, tapAt + 22],
                  [0.5, 1.7],
                  clamp,
                ),
              }}
            />
            <div
              style={{
                position: "absolute",
                left: tap.x * K - 48,
                top: tap.y * K - 48,
                width: 96,
                height: 96,
                borderRadius: "50%",
                backgroundColor: "#efbb5240",
                border: "5px solid #a8650a",
                opacity: interpolate(
                  frame,
                  [tapAt - 18, tapAt - 10, tapAt + 10, tapAt + 18],
                  [0, 1, 1, 0],
                  clamp,
                ),
                scale: interpolate(
                  frame,
                  [tapAt - 18, tapAt - 4, tapAt, tapAt + 6],
                  [1.6, 1, 0.78, 1],
                  clamp,
                ),
              }}
            />
          </>
        ) : null}
      </Interactive.Div>
    </div>
  );
};

const StepScene: React.FC<{ step: Step; label?: string }> = ({
  step,
  label,
}) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 110,
          left: 60,
          right: 60,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 46, color: GOLD, fontWeight: 700 }}>
          {label ?? "ختمة الصحبة"}
        </div>
        <Rise
          name="Title"
          style={{ fontSize: 74, fontWeight: 700, lineHeight: 1.5 }}
        >
          {step.title}
        </Rise>
        {step.note ? (
          <Rise
            name="Note"
            at={(step.noteAt ?? 0.4) * fps}
            style={{ fontSize: 44, lineHeight: 1.5, marginTop: 12 }}
          >
            {step.note}
          </Rise>
        ) : null}
      </div>
      <Phone step={step} />
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ title: React.ReactNode; linkAt: number }> = ({
  title,
  linkAt,
}) => {
  const { fps } = useVideoConfig();
  return (
    <Card>
      <Rise name="Logo">
        <Logo size={280} />
      </Rise>
      <Rise
        name="Title"
        at={6}
        style={{
          fontSize: 96,
          fontWeight: 700,
          lineHeight: 1.4,
          marginTop: 40,
        }}
      >
        {title}
      </Rise>
      <Rise name="Official link" at={linkAt * fps} style={{ marginTop: 60 }}>
        <div style={{ fontSize: 56, color: GOLD, fontWeight: 700 }}>
          نزّل من اللينك الرسمي بس
        </div>
        <div dir="ltr" style={{ fontSize: 44, lineHeight: 1.6, marginTop: 24 }}>
          github.com/abdulrahman0000123
          <br />
          /khatmat-alsohba
        </div>
      </Rise>
    </Card>
  );
};

const steps = (list: Step[], numbered = false): Part[] =>
  list.map((step, i) => ({
    id: step.id,
    el: (
      <StepScene
        step={step}
        label={numbered ? `خطوة ${i + 1} من ${list.length}` : undefined}
      />
    ),
  }));

export const VIDEOS: Record<string, Part[]> = {
  Install: [
    {
      id: "hook",
      el: (
        <Hook
          title={
            <>
              إزاي تثبّت
              <br />
              ختمة الصحبة؟
            </>
          }
          sub="تطبيق أندرويد من ملف APK"
          subAt={1.2}
        />
      ),
    },
    {
      id: "why",
      el: (
        <Points
          title="ليه التحذير بيظهر؟"
          rows={[
            [2.6, "التطبيق ملف APK من لينك مباشر، مش من Google Play"],
            [5.6, "الموبايل بينبّهك مع أي تطبيق من بره المتجر"],
            [8.5, "معناه «مصدر غير معروف»، مش إنه لقى فيروس"],
          ]}
        />
      ),
    },
    ...steps(INSTALL, true),
    { id: "outro", el: <Outro title="ختمة الصحبة" linkAt={3.8} /> },
  ],
  Intro: [
    {
      id: "in-hook",
      el: <Hook title="ختمة الصحبة" sub="ورد يومي مع أصحابك" subAt={0.8} />,
    },
    ...steps(INTRO),
    { id: "in-outro", el: <Outro title="ابدأ وردك مع صحبتك" linkAt={0.6} /> },
  ],
  Warning: [
    {
      id: "w-hook",
      el: (
        <Hook
          title={
            <>
              «تطبيقات غير معروفة»
              <br />
              يعني إيه؟
            </>
          }
          sub="رسالة بتظهر وإنت بتثبّت ملف APK"
          subAt={1.5}
        />
      ),
    },
    ...steps(WARNING_BEFORE),
    {
      id: "w-mean",
      el: (
        <Points
          title="الرسالة معناها إيه؟"
          rows={[
            [0.6, "الموبايل مش عارف المصدر ده"],
            [2.5, "مش معناها إن فيه فيروس"],
            [4.6, "ماتسمحش غير لمصدر إنت واثق فيه"],
          ]}
        />
      ),
    },
    ...steps(WARNING_AFTER),
    {
      id: "w-outro",
      el: (
        <Outro
          title={
            <>
              سيب حماية
              <br />
              Google Play شغّالة
            </>
          }
          linkAt={2.4}
        />
      ),
    },
  ],
};

export const Video: React.FC<{ name: string }> = ({ name }) => {
  const parts = VIDEOS[name];
  return (
    <AbsoluteFill
      dir="rtl"
      lang="ar"
      style={{
        background: `${PATTERN}, linear-gradient(165deg, #0f7a68, #0a4550 60%, ${DEEP})`,
        color: "white",
        fontFamily: "Alexandria",
      }}
    >
      {parts.map(({ id, el }, i) => (
        <Sequence
          key={id}
          name={id}
          from={startOf(parts, i)}
          durationInFrames={frames(id, i === parts.length - 1)}
        >
          {el}
          <Audio
            from={Math.round(LEAD * FPS)}
            src={staticFile(`voice/${id}.wav`)}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
