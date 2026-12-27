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
import { type Id, type Step, STEPS } from "./scenes";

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
const LEAD = 0.3;
const TAIL = 0.6;
const ORDER: Id[] = ["hook", "why", ...STEPS.map((s) => s.id), "outro"];
const frames = (id: Id) =>
  Math.round((LEAD + durations[id] + TAIL + (id === "outro" ? 1.5 : 0)) * FPS);
const startOf = (id: Id) =>
  ORDER.slice(0, ORDER.indexOf(id)).reduce((sum, x) => sum + frames(x), 0);
export const totalFrames = ORDER.reduce((sum, x) => sum + frames(x), 0);

const GOLD = "#efbb52";
const DEEP = "#073a40";
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='white' stroke-opacity='.09'%3E%3Cpolygon points='32.0,7.0 39.3,14.3 49.7,14.3 49.7,24.7 57.0,32.0 49.7,39.3 49.7,49.7 39.3,49.7 32.0,57.0 24.7,49.7 14.3,49.7 14.3,39.3 7.0,32.0 14.3,24.7 14.3,14.3 24.7,14.3'/%3E%3Cpath d='M32 0v7M32 57v7M0 32h7M57 32h7M0 0l14.3 14.3M64 0L49.7 14.3M0 64l14.3-14.3M64 64L49.7 49.7'/%3E%3C/g%3E%3C/svg%3E")`;

const Rise: React.FC<{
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

const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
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

const Hook: React.FC = () => (
  <Card>
    <Rise name="Logo">
      <Logo size={340} />
    </Rise>
    <Rise
      name="Title"
      at={8}
      style={{ fontSize: 104, fontWeight: 700, lineHeight: 1.4, marginTop: 50 }}
    >
      إزاي تثبّت
      <br />
      ختمة الصحبة؟
    </Rise>
    <Rise name="Subtitle" at={110} style={{ fontSize: 52, marginTop: 30, color: GOLD }}>
      الموبايل طلّع تحذير؟ ماتقلقش
    </Rise>
  </Card>
);

const Why: React.FC = () => {
  const { fps } = useVideoConfig();
  const row: React.CSSProperties = {
    fontSize: 58,
    lineHeight: 1.55,
    padding: "44px 0",
    borderTop: "2px solid #ffffff33",
  };
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: 90 }}>
      <Rise
        name="Heading"
        style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.4, marginBottom: 60 }}
      >
        ليه التحذير بيظهر؟
      </Rise>
      <Rise name="Reason 1" at={2.6 * fps} style={row}>
        التطبيق نازل من لينك مباشر، مش من Google Play
      </Rise>
      <Rise name="Reason 2" at={5.6 * fps} style={row}>
        الموبايل بينبّهك مع أي تطبيق من بره المتجر
      </Rise>
      <Rise name="Reason 3" at={8.5 * fps} style={{ ...row, color: GOLD, fontWeight: 700 }}>
        معناه «مصدر غير معروف»، مش إنه لقى فيروس
      </Rise>
    </AbsoluteFill>
  );
};

const PHONE_W = 880;
const K = PHONE_W / 1080;

const Phone: React.FC<{ step: Step }> = ({ step }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { tap, mark, next, panTo } = step;
  const tapAt = tap ? (LEAD + tap.at) * fps : 0;
  const markAt = mark ? (LEAD + mark.at) * fps : 0;
  const screen: React.CSSProperties = { position: "absolute", width: PHONE_W, left: 0, top: 0 };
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
          translate: interpolate(
            frame,
            [1.2 * fps, 2.6 * fps],
            ["0px 0px", `0px ${-(panTo ?? 0) * K}px`],
            { ...clamp, easing: Easing.inOut(Easing.cubic) },
          ),
        }}
      >
        <Img src={staticFile(`shots/${step.shot}.png`)} style={screen} />
        {next ? (
          <Img
            src={staticFile(`shots/${next}.png`)}
            style={{
              ...screen,
              opacity: interpolate(frame, [tapAt + 8, tapAt + 14], [0, 1], clamp),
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
                opacity: interpolate(frame, [tapAt, tapAt + 4, tapAt + 22], [0, 1, 0], clamp),
                scale: interpolate(frame, [tapAt, tapAt + 22], [0.5, 1.7], clamp),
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
                scale: interpolate(frame, [tapAt - 18, tapAt - 4, tapAt, tapAt + 6], [1.6, 1, 0.78, 1], clamp),
              }}
            />
          </>
        ) : null}
      </Interactive.Div>
    </div>
  );
};

const StepScene: React.FC<{ step: Step; n: number }> = ({ step, n }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 110, left: 60, right: 60, textAlign: "center" }}>
        <div style={{ fontSize: 46, color: GOLD, fontWeight: 700 }}>
          خطوة {n} من {STEPS.length}
        </div>
        <Rise name="Title" style={{ fontSize: 74, fontWeight: 700, lineHeight: 1.5 }}>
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

const Outro: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <Card>
      <Rise name="Logo">
        <Logo size={280} />
      </Rise>
      <Rise
        name="Title"
        at={6}
        style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.4, marginTop: 40 }}
      >
        ختمة الصحبة
      </Rise>
      <Rise name="Official link" at={3.8 * fps} style={{ marginTop: 60 }}>
        <div style={{ fontSize: 56, color: GOLD, fontWeight: 700 }}>نزّل من اللينك الرسمي بس</div>
        <div dir="ltr" style={{ fontSize: 44, lineHeight: 1.6, marginTop: 24 }}>
          github.com/abdulrahman0000123
          <br />
          /khatmat-alsohba
        </div>
      </Rise>
    </Card>
  );
};

const Scene: React.FC<{ id: Id; children: React.ReactNode }> = ({ id, children }) => (
  <Sequence name={id} from={startOf(id)} durationInFrames={frames(id)}>
    {children}
    <Audio from={Math.round(LEAD * FPS)} src={staticFile(`voice/${id}.wav`)} />
  </Sequence>
);

export const Install: React.FC = () => (
  <AbsoluteFill
    dir="rtl"
    lang="ar"
    style={{
      background: `${PATTERN}, linear-gradient(165deg, #0f7a68, #0a4550 60%, ${DEEP})`,
      color: "white",
      fontFamily: "Alexandria",
    }}
  >
    <Scene id="hook">
      <Hook />
    </Scene>
    <Scene id="why">
      <Why />
    </Scene>
    {STEPS.map((step, i) => (
      <Scene key={step.id} id={step.id}>
        <StepScene step={step} n={i + 1} />
      </Scene>
    ))}
    <Scene id="outro">
      <Outro />
    </Scene>
  </AbsoluteFill>
);
