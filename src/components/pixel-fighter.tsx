// A chibi pixel-art fighter in competition gear: red headgear and chest protector (hogu) over a
// white dobok, black belt, a determined face. Guard, middle kick, guard, high kick, in a loop.
// Pure SVG + CSS (its own <style>), so it moves inside a Suspense fallback that React never
// hydrates. With reduced motion it stays in guard.
//
// Drawn by hand on a 32×29 grid: each frame stacks layers of text rows, one character per pixel
// (`.` is empty), and the later layers paint over the earlier ones.

const palette = {
  K: "#1f1f23", // outline, eyebrows
  S: "#f7c9a3", // skin
  s: "#e09a78", // skin shade (knuckles)
  B: "#f4a3a0", // blush
  E: "#1f1f23", // eye
  w: "#ffffff", // shine (eyes, headgear)
  o: "#7a3b33", // mouth
  R: "#e11d2e", // headgear and hogu (hong, the red side)
  r: "#a8121f", // their shade
  p: "#f47b82", // their light
  W: "#fafafa", // dobok
  g: "#c3cad3", // dobok shade
  L: "#18181b", // belt
} as const;

// Painted with the text color, faint: the air the kick moves and the shadow on the floor.
const faint = { m: 0.35, z: 0.18 } as const;

type Layer = { y: number; rows: string[] };

// The face looks out of the headgear: its crown on top, its cheek guards down the sides.
const head: Layer = {
  y: 1,
  rows: [
    ".........KKKKKKK",
    ".......KKpRRRRRRKK",
    "......KpwRRRRRRRRRK",
    ".....KpRRRRRRRRRRRRK",
    ".....KRRrrrrrrrrrRRK",
    ".....KRRSSSSSSSSSSRK",
    ".....KRrSKKSSSKKKSRK",
    ".....KRrSEESSSEESSRK",
    ".....KRrSwESSSwESSRK",
    ".....KRrBSSSSSSSBSRK",
    ".....KRRSSSSooSSSSRK",
    "......KRRSSSSSSSSRRK",
    ".......KKKKKKKKKKKK",
  ],
};

// The hogu over the jacket, and the black belt showing at its sides with its two ends.
const jacket: Layer = {
  y: 14,
  rows: [
    "......KWRRRRRRRgK",
    "......KWRpRRRRrgK",
    "......KWRRRRRRrgK",
    "......KWKrRRRrKgK",
    "......KLLKKKKKLLK",
    "......KWWWWWLWLgK",
    "......KWWWWWWWWgK",
  ],
};

const shadow: Layer = { y: 28, rows: ["...zzzzzzzzzzzzzzzz"] };

// Both fists up: the front one by the chin, the back one at the chest.
const guardArms: Layer = {
  y: 10,
  rows: [
    "....................KKKK",
    "....................KSSK",
    "....................KSsK",
    "..KKKK..............KWWK",
    "..KSSKK.........KKKKWWWK",
    "..KSsWWW........WWWWWWgK",
    "..KKKKKK........KKKKKKKK",
  ],
};

const guardLegs: Layer = {
  y: 21,
  rows: [
    ".....KWWWgK.KWWWgK",
    "....KWWWgK...KWWWgK",
    "....KWWWgK...KWWWgK",
    "....KWWWgK...KWWWgK",
    "....KSSSK....KSSSSK",
    "....KSSSSK...KSSSSSK",
    "....KKKKKK...KKKKKKK",
  ],
};

// Kicking: the back arm stretched out for balance, the front fist pulled in to the chest.
const kickArms: Layer = {
  y: 14,
  rows: [
    "KKKKKKK.........KKKK",
    "KSsWWWWW........KSSK",
    "KKKKKKKK........KKKK",
  ],
};

const standingLeg: Layer = {
  y: 21,
  rows: [
    "......KWWWWgK",
    "......KWWWWgK",
    "......KWWWWgK",
    "......KWWWWgK",
    "......KSSSSK",
    "......KSSSSSSK",
    "......KKKKKKKK",
  ],
};

// The leg straight out at belt height, the foot a little higher.
const middleKickLeg: Layer = {
  y: 17,
  rows: [
    "................KKKKKKKKKK.KKKK",
    "................WWWWWWWWWWKSSSK",
    "................WWWWWWWWWgKSSSSK",
    "................ggggggggggKSSSSK",
    "................KKKKKKKKKKKKKKKK",
    "",
    "..................mm.mmm",
    "....................mmm",
  ],
};

// The leg up past the head, the foot at the top.
const highKickLeg: Layer = {
  y: 1,
  rows: [
    "..........................KKKK",
    ".........................KSSSSK",
    ".........................KSSsSK",
    "........................KWWKKK",
    ".......................KWWgK..mm",
    ".......................KWWgK",
    "......................KWWgK..mm",
    "......................KWWgK",
    ".....................KWWgK",
    ".....................KWWgK",
    "....................KWWgK",
    "...................KWWgK",
    "..................KWWgK",
    ".................KWWWgK",
    "................KWWWgK",
    "...............KWWWWgK",
    "...............WWWWWgK",
    "...............WWWWgK",
    "...............WWWgK",
  ],
};

const WIDTH = 32;
const HEIGHT = 29;

/** Stacks the layers on an empty grid and returns one rectangle per run of the same character. */
function draw(layers: Layer[]) {
  const grid = Array.from({ length: HEIGHT }, () =>
    Array<string>(WIDTH).fill("."),
  );
  for (const { y, rows } of layers) {
    rows.forEach((row, dy) => {
      [...row].forEach((char, x) => {
        if (char !== "." && x < WIDTH) grid[y + dy][x] = char;
      });
    });
  }
  const runs: { x: number; y: number; width: number; char: string }[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < WIDTH) {
      const char = row[x];
      let end = x + 1;
      while (end < WIDTH && row[end] === char) end++;
      if (char !== ".") runs.push({ x, y, width: end - x, char });
      x = end;
    }
  });
  return runs;
}

const frames = [
  {
    className: "pixel-kick-guard",
    runs: draw([shadow, head, jacket, guardLegs, guardArms]),
  },
  {
    className: "pixel-kick-middle",
    runs: draw([shadow, head, jacket, standingLeg, kickArms, middleKickLeg]),
  },
  {
    className: "pixel-kick-high",
    runs: draw([shadow, head, jacket, standingLeg, kickArms, highKickLeg]),
  },
];

// One frame visible at a time, switching without in-betweens like a sprite: guard 0–25 %, middle
// kick 25–45 %, guard 45–60 %, high kick 60–85 %, guard to the end.
const animation = `
.pixel-kick-guard { animation: pixel-kick-guard 2.4s steps(1, end) infinite; }
.pixel-kick-middle { opacity: 0; animation: pixel-kick-middle 2.4s steps(1, end) infinite; }
.pixel-kick-high { opacity: 0; animation: pixel-kick-high 2.4s steps(1, end) infinite; }
@keyframes pixel-kick-guard { 0%, 45%, 85% { opacity: 1; } 25%, 60% { opacity: 0; } }
@keyframes pixel-kick-middle { 0%, 45% { opacity: 0; } 25% { opacity: 1; } }
@keyframes pixel-kick-high { 0%, 85% { opacity: 0; } 60% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .pixel-kick-guard, .pixel-kick-middle, .pixel-kick-high { animation: none; }
}`;

export function PixelFighter({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      shapeRendering="crispEdges"
      className={`text-zinc-500 dark:text-zinc-400 ${className}`}
    >
      <style>{animation}</style>
      {frames.map((frame) => (
        <g key={frame.className} className={frame.className}>
          {frame.runs.map(({ x, y, width, char }) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={width}
              height={1}
              fill={
                char in palette
                  ? palette[char as keyof typeof palette]
                  : "currentColor"
              }
              opacity={
                char in faint ? faint[char as keyof typeof faint] : undefined
              }
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
