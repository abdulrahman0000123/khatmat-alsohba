// فيديو "مداومة" الكامل: شرح التطبيق، وتثبيته، ودعوة للاقتراحات
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import {
  AbsoluteFill,
  Easing,
  Freeze,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  Card,
  DEEP,
  FPS,
  frames,
  GOLD,
  LEAD,
  type Part,
  PATTERN,
  Rise,
  startOf,
} from "./Video";
import type { Id } from "./scenes";

loadFont({
  family: "Reem Kufi",
  url: staticFile("reem-kufi-arabic-600-normal.woff2"),
  weight: "600",
});

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const LINK = "is.gd/mudawama";

// نفس رسمة بريلودر التطبيق (src/intro.js)
const LINES: [number, number[][]][] = [
  // مداومة
  [
    0,
    [
      [-2, 2],
      [-2, 1],
      [-3, 1],
      [-3, 2],
    ],
  ],
  [
    0,
    [
      [-2, 2],
      [-4, 2],
    ],
  ],
  [
    0,
    [
      [-4, 2],
      [-4, 1],
      [-6, 1],
    ],
  ],
  [
    0,
    [
      [-4, 2],
      [-6, 2],
    ],
  ],
  [
    0,
    [
      [-8, 0],
      [-8, 2],
    ],
  ],
  [
    0,
    [
      [-9, 2],
      [-10, 2],
      [-10, 1],
      [-9, 1],
      [-9, 3],
      [-14, 3],
    ],
  ],
  [
    0,
    [
      [-11, 2],
      [-11, 1],
      [-12, 1],
      [-12, 2],
    ],
  ],
  [
    0,
    [
      [-11, 2],
      [-14, 2],
      [-14, 1],
      [-13, 1],
      [-13, 2],
    ],
  ],
  // على
  [
    1,
    [
      [-2, 4],
      [-5, 4],
      [-5, 5],
    ],
  ],
  [
    1,
    [
      [-2, 5],
      [-7, 5],
      [-7, 0],
    ],
  ],
  [
    1,
    [
      [-7, 5],
      [-11, 5],
      [-11, 4],
      [-14, 4],
      [-14, 6],
      [-2, 6],
    ],
  ],
  // الذكر
  [
    1,
    [
      [0, 0],
      [0, 10],
    ],
  ],
  [
    1,
    [
      [-1, 0],
      [-1, 10],
      [-3, 10],
    ],
  ],
  [
    1,
    [
      [-3, 10],
      [-3, 9],
      [-5, 9],
    ],
  ],
  [
    1,
    [
      [-3, 10],
      [-5, 10],
    ],
  ],
  [
    1,
    [
      [-14, 7],
      [-14, 8],
      [-6, 8],
      [-6, 10],
    ],
  ],
  [
    1,
    [
      [-6, 10],
      [-10, 10],
      [-10, 11],
      [-14, 11],
    ],
  ],
];
const DOTS = [
  [-13, 0, 7],
  [-14, 0, 7],
  [-4, 8, 13],
];
const size = LINES.map(([, p]) =>
  p
    .slice(1)
    .reduce(
      (s, [x, y], i) => s + Math.abs(x - p[i][0]) + Math.abs(y - p[i][1]),
      0,
    ),
);
const when: number[][] = [];
size.reduce((at, l) => {
  const d = 0.26 + l * 0.034;
  when.push([at, at + d]);
  return at + d * 0.36;
}, 0.15);
const KUFI_END = Math.max(...when.map((w) => w[1]));

const Kufi: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const s =
    interpolate(t, [KUFI_END - 0.1, KUFI_END + 0.6], [0, 1], {
      ...clamp,
      easing: Easing.inOut(Easing.cubic),
    }) * 125;
  return (
    <Card>
      <svg viewBox="-14.5 -.5 15 12" width={860} fill={GOLD}>
        {LINES.map(([gold, p], i) => {
          const v = interpolate(t, when[i], [0, 1], {
            ...clamp,
            easing: Easing.inOut(Easing.cubic),
          });
          return (
            <polyline
              key={i}
              points={p.join(" ")}
              fill="none"
              stroke={gold ? GOLD : "#fdfefc"}
              strokeWidth={0.5}
              strokeLinecap="square"
              strokeLinejoin="miter"
              strokeDasharray={`${size[i] * v} 99`}
              opacity={v ? 1 : 0}
            />
          );
        })}
        {DOTS.map(([x, y, after], i) => (
          <rect
            key={i}
            x={x - 0.25}
            y={y - 0.25}
            width={0.5}
            height={0.5}
            style={{
              transformOrigin: `${x}px ${y}px`,
              scale: interpolate(
                t,
                [when[after][1] - 0.1, when[after][1] + 0.2],
                [0, 1],
                clamp,
              ),
            }}
          />
        ))}
      </svg>
      <div
        style={{
          fontFamily: "Reem Kufi",
          fontSize: 88,
          color: GOLD,
          marginTop: 90,
          padding: "0 20px",
          maskImage: `linear-gradient(to left, #000 ${s - 25}%, transparent ${s}%)`,
        }}
      >
        أدومها وإن قل
      </div>
    </Card>
  );
};

const Mark: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="20 20 68 68" width={size} height={size}>
    <g fill="none" strokeWidth="3.53" strokeLinecap="round">
      <path
        stroke="#fff"
        d="M54.00,31.46L54.00,23.62M58.69,31.95L60.32,24.28M63.17,33.41L66.36,26.25M67.25,35.76L71.86,29.42M70.75,38.92L76.58,33.67M73.52,42.73L80.31,38.81M75.44,47.03L82.89,44.61M76.42,51.64L84.21,50.82M76.42,56.36L84.21,57.18M75.44,60.97L82.89,63.39M73.52,65.27L80.31,69.19M70.75,69.08L76.58,74.33M67.25,72.24L71.86,78.58M63.17,74.59L66.36,81.75M58.69,76.05L60.32,83.72M54.00,76.54L54.00,84.38M49.31,76.05L47.68,83.72M44.83,74.59L41.64,81.75M40.75,72.24L36.14,78.58M37.25,69.08L31.42,74.33M34.48,65.27L27.69,69.19"
      />
      <path stroke={GOLD} d="M32.56,60.97L25.11,63.39" />
      <path
        stroke="#ffffff4d"
        d="M31.58,56.36L23.79,57.18M31.58,51.64L23.79,50.82M32.56,47.03L25.11,44.61M34.48,42.73L27.69,38.81M37.25,38.92L31.42,33.67M40.75,35.76L36.14,29.42M44.83,33.41L41.64,26.25M49.31,31.95L47.68,24.28"
      />
    </g>
    <path
      fill={GOLD}
      d="M54.00,41.26C49.10,37.83 42.24,37.34 37.83,38.81V63.31C42.24,61.84 49.10,62.33 54.00,66.25C58.90,62.33 65.76,61.84 70.17,63.31V38.81C65.76,37.34 58.90,37.83 54.00,41.26Z"
    />
    <path stroke="#0a4550" strokeWidth="1.7" d="M54 41.26V66.25" />
  </svg>
);

const PHONE_W = 680;
const K = PHONE_W / 1080;

// الإحداثيات ببكسل الشاشة (1080×2400)، والأوقات بالثواني من بداية الكلام
type Point = { x: number; y: number; at: number; toX?: number };
// تسجيل حي: بيقف على أول كادر (trim) لحد begin، وبعدها يشتغل لحد end ويقف
type Clip = {
  src: string;
  begin: number;
  trim: number;
  end: number;
  rate?: number;
  hold?: { src: string; at: number };
  events: { x: number; y: number; at: number; toX?: number }[]; // at بوقت التسجيل نفسه
};
type Scene = {
  title: string;
  clip?: Clip;
  shots?: { src: string; at?: number }[];
  taps?: Point[];
  mark?: {
    x: number;
    y: number;
    w: number;
    h: number;
    at: number;
    until?: number;
  };
  enter?: boolean;
};

const Tap: React.FC<{ tap: Point }> = ({ tap }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (LEAD + tap.at) * fps;
  const swipe = tap.toX !== undefined;
  const base: React.CSSProperties = {
    position: "absolute",
    borderRadius: "50%",
    translate: "-50% -50%",
    left:
      interpolate(frame, [at, at + 9], [tap.x, tap.toX ?? tap.x], clamp) * K,
    top: tap.y * K,
  };
  return (
    <>
      {swipe ? null : (
        <div
          style={{
            ...base,
            width: 140,
            height: 140,
            border: `8px solid ${GOLD}`,
            opacity: interpolate(
              frame,
              [at, at + 3, at + 14],
              [0, 1, 0],
              clamp,
            ),
            scale: interpolate(frame, [at, at + 14], [0.5, 1.6], clamp),
          }}
        />
      )}
      <div
        style={{
          ...base,
          width: 88,
          height: 88,
          backgroundColor: "#efbb5259",
          border: "5px solid #a8650a",
          opacity: interpolate(
            frame,
            [at - 14, at - 7, at + 9, at + 14],
            [0, 1, 1, 0],
            clamp,
          ),
          scale: interpolate(
            frame,
            [at - 14, at - 3, at, at + 6],
            [1.5, 1, 0.8, 1],
            clamp,
          ),
        }}
      />
    </>
  );
};

const FULL_SIZE: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  width: PHONE_W,
};

const Recording: React.FC<{ clip: Clip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rate = clip.rate ?? 1;
  const from = Math.round((LEAD + clip.begin) * fps);
  const waiting = frame < from && clip.hold;
  const seconds = waiting
    ? clip.hold!.at
    : Math.min(clip.end, clip.trim + (Math.max(0, frame - from) / fps) * rate);
  return (
    <Freeze frame={Math.round(seconds * fps)}>
      <OffthreadVideo
        muted
        src={staticFile(`clips/${waiting ? clip.hold!.src : clip.src}.mp4`)}
        style={FULL_SIZE}
      />
    </Freeze>
  );
};

const PhoneScene: React.FC<{ scene: Scene; label: string }> = ({
  scene: { title, clip, shots = [], taps = [], mark, enter },
  label,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = (s: number) => (LEAD + s) * fps;
  const touches: Point[] = clip
    ? clip.events.map((e) => ({
        ...e,
        at: clip.begin + (e.at - clip.trim) / (clip.rate ?? 1),
      }))
    : taps;
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 90,
          left: 40,
          right: 40,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 42, color: GOLD, fontWeight: 700 }}>
          {label}
        </div>
        <Rise
          name="Title"
          style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.5 }}
        >
          {title}
        </Rise>
      </div>
      <div
        style={{
          position: "absolute",
          top: 335,
          left: (1080 - PHONE_W) / 2 - 14,
          width: PHONE_W + 28,
          height: Math.round(2400 * K) + 28,
          boxSizing: "border-box",
          border: "14px solid #04191d",
          borderRadius: 42,
          overflow: "hidden",
          backgroundColor: "#04191d",
          boxShadow: "0 30px 90px #0008",
          translate: enter
            ? interpolate(frame, [0, 24], ["0px 1600px", "0px 0px"], {
                ...clamp,
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              })
            : undefined,
        }}
      >
        {clip ? <Recording clip={clip} /> : null}
        {shots.map(({ src, at }) => (
          <Img
            key={src}
            src={staticFile(`shots/m/${src}.png`)}
            style={{
              ...FULL_SIZE,
              opacity: at
                ? interpolate(frame, [time(at), time(at) + 6], [0, 1], clamp)
                : 1,
            }}
          />
        ))}
        {mark ? (
          <div
            style={{
              position: "absolute",
              left: mark.x * K,
              top: mark.y * K,
              width: mark.w * K,
              height: mark.h * K,
              border: "6px solid #c27a12",
              borderRadius: 18,
              opacity: interpolate(
                frame,
                [
                  time(mark.at),
                  time(mark.at) + 8,
                  time(mark.until ?? 99),
                  time(mark.until ?? 99) + 6,
                ],
                [0, 1, 1, 0],
                clamp,
              ),
            }}
          />
        ) : null}
        {touches.map((tap) => (
          <Tap key={tap.at} tap={tap} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Ideas: React.FC = () => (
  <Card>
    <Rise name="Bubble">
      <svg width={260} height={240} viewBox="0 0 26 24" fill="none">
        <path
          d="M4 2h18a2.500 2.500 0 0 1 2.500 2.500v11a2.500 2.500 0 0 1-2.500 2.500H12l-6 5v-5H4a2.500 2.500 0 0 1-2.500-2.500v-11A2.500 2.500 0 0 1 4 2z"
          stroke={GOLD}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M13 6v8M9 10h8"
          stroke="#fff"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </Rise>
    <Rise
      name="Title"
      at={8}
      style={{ fontSize: 108, fontWeight: 700, lineHeight: 1.4, marginTop: 50 }}
    >
      عندك اقتراح؟
    </Rise>
    <Rise name="Sub" at={34} style={{ fontSize: 58, lineHeight: 1.6 }}>
      أو ميزة نفسك تشوفها في التطبيق
    </Rise>
    <Rise
      name="Contact"
      at={108}
      style={{ fontSize: 76, fontWeight: 700, color: GOLD, marginTop: 60 }}
    >
      تواصل معانا
    </Rise>
  </Card>
);

const Outro: React.FC = () => (
  <>
    <Card>
      <Rise name="Mark">
        <Mark size={360} />
      </Rise>
      <Rise
        name="Name"
        at={6}
        style={{
          fontSize: 140,
          fontWeight: 700,
          lineHeight: 1.4,
          marginTop: 30,
        }}
      >
        مداومة
      </Rise>
      <Rise
        name="Slogan"
        at={14}
        style={{ fontFamily: "Reem Kufi", fontSize: 72, color: GOLD }}
      >
        أدومها وإن قل
      </Rise>
      <Rise name="Link" at={26} style={{ marginTop: 90 }}>
        <div style={{ fontSize: 48, marginBottom: 24 }}>
          حمّل التطبيق لأندرويد
        </div>
        <div
          dir="ltr"
          style={{
            fontSize: 72,
            fontWeight: 700,
            color: "#0b3b40",
            background: GOLD,
            borderRadius: 28,
            padding: "26px 56px",
          }}
        >
          {LINK}
        </div>
      </Rise>
    </Card>
    <Rise
      name="Copyright"
      at={36}
      style={{
        position: "absolute",
        bottom: 80,
        left: 0,
        right: 0,
        textAlign: "center",
        fontSize: 38,
      }}
    >
      <span dir="ltr">© EngBudzila</span>
    </Rise>
  </>
);

const USE: [Id, Scene][] = [
  [
    "m-read",
    {
      title: "وردك جاهز كل يوم",
      enter: true,
      clip: {
        src: "read",
        begin: 2.8,
        trim: 1,
        end: 4.9,
        events: [{ x: 795, y: 857, at: 1.41 }],
      },
    },
  ],
  [
    "m-start-aya",
    {
      title: "بداية الورد بالأخضر",
      clip: {
        src: "flip",
        begin: 3.35,
        trim: 1.3,
        end: 5.3,
        hold: { src: "read", at: 4.6 },
        events: [
          { x: 250, toX: 900, y: 1250, at: 1.35 },
          { x: 250, toX: 900, y: 1250, at: 2.54 },
          { x: 250, toX: 900, y: 1250, at: 3.74 },
        ],
      },
      mark: { x: 180, y: 445, w: 890, h: 150, at: 0.9, until: 3.1 },
    },
  ],
  [
    "m-end-aya",
    {
      title: "ونهايته بالدهبي",
      clip: {
        src: "end",
        begin: 0.3,
        trim: 1.2,
        end: 8,
        events: [
          { x: 250, toX: 900, y: 1250, at: 1.35 },
          { x: 133, y: 2278, at: 5.25 },
        ],
      },
      mark: { x: 12, y: 2048, w: 1056, h: 162, at: 1.7, until: 3.8 },
    },
  ],
  [
    "m-cheer",
    {
      title: "شجّع أصحابك بدوسة",
      clip: {
        src: "cheer",
        begin: 1.95,
        trim: 1,
        end: 5.7,
        events: [{ x: 200, y: 1902, at: 1.35 }],
      },
      mark: { x: 250, y: 1975, w: 800, h: 195, at: 0.4, until: 1.8 },
    },
  ],
  [
    "m-send",
    {
      title: "ابعت ورد اليوم للجروب",
      clip: {
        src: "send",
        begin: 2.1,
        trim: 1.2,
        end: 5.4,
        events: [{ x: 137, y: 1734, at: 1.68 }],
      },
      mark: { x: 24, y: 1898, w: 1032, h: 164, at: 4 },
    },
  ],
  [
    "m-azkar",
    {
      title: "أذكار الصباح والمساء",
      clip: {
        src: "azkar",
        begin: 0.5,
        trim: 1.2,
        end: 7.9,
        events: [
          { x: 795, y: 1556, at: 1.38 },
          { x: 540, y: 1000, at: 3.11 },
          { x: 540, y: 1050, at: 4.54 },
          { x: 540, y: 1050, at: 5.28 },
          { x: 540, y: 1050, at: 6.01 },
        ],
      },
    },
  ],
  [
    "m-groups",
    {
      title: "أكتر من جروب",
      clip: {
        src: "groups",
        begin: 1.1,
        trim: 1,
        end: 6.8,
        events: [
          { x: 660, y: 137, at: 1.35 },
          { x: 918, y: 137, at: 2.98 },
          { x: 660, y: 137, at: 4.4 },
        ],
      },
    },
  ],
  [
    "m-dark",
    {
      title: "ليلي ونهاري",
      clip: {
        src: "dark",
        begin: 1.1,
        trim: 1,
        end: 9,
        rate: 1.65,
        events: [
          { x: 146, y: 1668, at: 1.35 },
          { x: 964, y: 2268, at: 2.48 },
          { x: 752, y: 2268, at: 3.71 },
          { x: 117, y: 2268, at: 6.48 },
          { x: 343, y: 1668, at: 7.31 },
        ],
      },
    },
  ],
];

const SETUP: [Id, Scene][] = [
  [
    "m-dl",
    {
      title: "افتح اللينك ونزّل",
      shots: [{ src: "harmful" }],
      taps: [{ x: 218, y: 1436, at: 5 }],
    },
  ],
  [
    "m-allow",
    {
      title: "افتح الملف واسمح",
      shots: [
        { src: "downloaded" },
        { src: "blocked", at: 0.9 },
        { src: "switch-off", at: 2.7 },
      ],
      taps: [
        { x: 156, y: 308, at: 0.6 },
        { x: 260, y: 1524, at: 2.3 },
        { x: 152, y: 768, at: 3.5 },
      ],
    },
  ],
  [
    "m-install",
    {
      title: "دوس «تثبيت»",
      shots: [{ src: "install" }],
      taps: [{ x: 260, y: 1398, at: 1.1 }],
    },
  ],
  [
    "m-scan",
    {
      title: "سيب Google يفحصه",
      shots: [{ src: "scanning" }, { src: "safe", at: 2.9 }],
      taps: [{ x: 540, y: 1568, at: 4.4 }],
    },
  ],
  [
    "m-open",
    {
      title: "افتحه وابدأ",
      shots: [{ src: "done" }, { src: "app", at: 1 }],
      taps: [{ x: 260, y: 1398, at: 0.7 }],
      mark: { x: 28, y: 495, w: 1024, h: 225, at: 1.5 },
    },
  ],
];

export const FULL: Part[] = [
  { id: "m-hook", el: <Kufi /> },
  ...USE.map(([id, scene]) => ({
    id,
    el: <PhoneScene scene={scene} label="مداومة" />,
  })),
  ...SETUP.map(([id, scene], i) => ({
    id,
    el: (
      <PhoneScene
        scene={scene}
        label={`التثبيت: خطوة ${i + 1} من ${SETUP.length}`}
      />
    ),
  })),
  { id: "m-ideas", el: <Ideas /> },
  { id: "m-outro", el: <Outro /> },
];

export const Full: React.FC = () => (
  <AbsoluteFill
    dir="rtl"
    lang="ar"
    style={{
      background: `${PATTERN}, linear-gradient(165deg, #0f7a68, #0a4550 60%, ${DEEP})`,
      color: "white",
      fontFamily: "Alexandria",
    }}
  >
    {FULL.map(({ id, el }, i) => (
      <Sequence
        key={id}
        name={id}
        from={startOf(FULL, i)}
        durationInFrames={frames(id, i === FULL.length - 1)}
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
