// Generates the animated terminal hero for the profile README.
// Run: node scripts/build-terminal.mjs  →  assets/terminal-dark.svg, assets/terminal-light.svg
// Edit SCRIPT below to change what the terminal "types".
import { mkdirSync, writeFileSync } from "node:fs";

const SCRIPT = [
  { cmd: "whoami", out: [[["accent", "Aleksandar Bošnjak"], ["text", " — Frontend Developer from Novi Sad, Serbia"]]] },
  {
    cmd: "cat stack.txt",
    out: [
      [["yellow", "TypeScript"], ["dim", " · "], ["yellow", "React"], ["dim", " · "], ["yellow", "Next.js"], ["dim", " · "], ["yellow", "Vue"], ["dim", " · "], ["yellow", "Astro"], ["dim", " · "], ["yellow", "Tailwind"]],
      [["text", "WordPress · PHP · Laravel "], ["dim", "# backend basics"]],
    ],
  },
  { cmd: "ls ~/infra", out: [[["blue", "docker/  linux/  hetzner/  coolify/  cloudflare/"]]] },
  {
    cmd: "cat now.md",
    out: [
      [["green", "→ "], ["text", "shipping production web apps"]],
      [["green", "→ "], ["text", "learning React Native + Expo"]],
    ],
  },
  { cmd: "./play --vs-bot", out: [[["accent", "↓ "], ["text", "scroll down and beat my bot in Four in a Row — one move per visitor "], ["accent", "✦"]]] },
];

const THEMES = {
  dark: {
    bg: "#1a1b26", bar: "#16161e", border: "#2a2e42", text: "#c0caf5", dim: "#565f89",
    accent: "#bb9af7", blue: "#7aa2f7", green: "#9ece6a", yellow: "#e0af68", cursor: "#c0caf5",
    title: "#787c99",
  },
  light: {
    bg: "#ffffff", bar: "#f6f8fa", border: "#d0d7de", text: "#24292f", dim: "#6e7781",
    accent: "#8250df", blue: "#0969da", green: "#1a7f37", yellow: "#9a6700", cursor: "#24292f",
    title: "#57606a",
  },
};

const W = 860;
const FONT = 15;
const CHAR = 9; // approx. advance of a 15px monospace glyph
const LINE = 26;
const PAD_X = 24;
const BAR_H = 40;
const TOP = BAR_H + 30;
const PROMPT_CHARS = 5; // "➜  ~ "

const TYPE = 0.075; // seconds per typed char
const START = 0.8;
const AFTER_CMD = 0.3;
const OUT_STAGGER = 0.12;
const AFTER_BLOCK = 0.55;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f = (n) => Number(n.toFixed(3));

function build(t) {
  const rows = [];
  let y = TOP;
  let time = START;
  let defs = "";

  const appear = (begin) =>
    `<set attributeName="opacity" to="1" begin="${f(begin)}s" fill="freeze"/>`;

  rows.push(
    `<text x="${PAD_X}" y="${y}" fill="${t.dim}">Last login: today on ttys001 — welcome to my profile</text>`
  );
  y += LINE;

  SCRIPT.forEach((block, i) => {
    const n = block.cmd.length;
    const cmdX = PAD_X + PROMPT_CHARS * CHAR;
    const typeDur = (n + 1) * TYPE;
    const widths = Array.from({ length: n + 1 }, (_, k) => k * CHAR);
    widths[n] = 2000; // reveal fully at the end, whatever the real font width is

    defs += `<clipPath id="c${i}"><rect x="${cmdX}" y="${y - FONT - 2}" height="${LINE}" width="0">` +
      `<animate attributeName="width" values="${widths.join(";")}" calcMode="discrete" begin="${f(time)}s" dur="${f(typeDur)}s" fill="freeze"/>` +
      `</rect></clipPath>`;

    // prompt
    rows.push(
      `<g opacity="0">${appear(time - 0.25)}<text x="${PAD_X}" y="${y}"><tspan fill="${t.green}">➜</tspan></text>` +
      `<text x="${PAD_X + 3 * CHAR}" y="${y}" fill="${t.blue}">~</text></g>`
    );
    // typed command
    rows.push(`<text x="${cmdX}" y="${y}" fill="${t.text}" clip-path="url(#c${i})">${esc(block.cmd)}</text>`);
    // cursor following the typing
    const xs = Array.from({ length: n + 1 }, (_, k) => cmdX + k * CHAR);
    rows.push(
      `<rect x="${cmdX}" y="${y - FONT + 2}" width="${CHAR}" height="${FONT + 2}" fill="${t.cursor}" opacity="0">` +
      `<set attributeName="opacity" to="0.85" begin="${f(time - 0.25)}s"/>` +
      `<animate attributeName="x" values="${xs.join(";")}" calcMode="discrete" begin="${f(time)}s" dur="${f(typeDur)}s" fill="freeze"/>` +
      `<set attributeName="opacity" to="0" begin="${f(time + typeDur)}s" fill="freeze"/></rect>`
    );

    time += typeDur + AFTER_CMD;
    y += LINE;

    block.out.forEach((segments) => {
      const spans = segments.map(([c, s]) => `<tspan fill="${t[c]}">${esc(s)}</tspan>`).join("");
      rows.push(`<text x="${PAD_X}" y="${y}" opacity="0" xml:space="preserve">${appear(time)}${spans}</text>`);
      time += OUT_STAGGER;
      y += LINE;
    });

    time += AFTER_BLOCK;
  });

  // final idle prompt with blinking cursor
  rows.push(
    `<g opacity="0">${appear(time - 0.25)}<text x="${PAD_X}" y="${y}"><tspan fill="${t.green}">➜</tspan></text>` +
    `<text x="${PAD_X + 3 * CHAR}" y="${y}" fill="${t.blue}">~</text></g>`
  );
  rows.push(
    `<rect x="${PAD_X + PROMPT_CHARS * CHAR}" y="${y - FONT + 2}" width="${CHAR}" height="${FONT + 2}" fill="${t.cursor}" opacity="0">` +
    `<animate attributeName="opacity" values="0.85;0" calcMode="discrete" dur="1.1s" begin="${f(time)}s" repeatCount="indefinite"/></rect>`
  );

  const H = y + 26;
  const dots = ["#ff5f57", "#febc2e", "#28c840"]
    .map((c, k) => `<circle cx="${22 + k * 20}" cy="${BAR_H / 2}" r="6" fill="${c}"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Terminal: Aleksandar Bošnjak, Frontend Developer from Novi Sad, Serbia">
<defs>${defs}<clipPath id="win"><rect width="${W}" height="${H}" rx="12"/></clipPath></defs>
<g clip-path="url(#win)">
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<rect width="${W}" height="${BAR_H}" fill="${t.bar}"/>
<line x1="0" y1="${BAR_H}" x2="${W}" y2="${BAR_H}" stroke="${t.border}"/>
${dots}
<text x="${W / 2}" y="${BAR_H / 2 + 5}" text-anchor="middle" fill="${t.title}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13">aleksandar — zsh — 80×24</text>
<g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace" font-size="${FONT}">
${rows.join("\n")}
</g>
</g>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="none" stroke="${t.border}"/>
</svg>
`;
}

mkdirSync(new URL("../assets/", import.meta.url), { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(new URL(`../assets/terminal-${name}.svg`, import.meta.url), build(theme));
  console.log(`assets/terminal-${name}.svg`);
}
