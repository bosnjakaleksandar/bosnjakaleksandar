// Four in a Row on the profile README: the community plays 🔴, the bot answers with 🟡.
//
//   node scripts/game.mjs move <column 1-7> <github-login>   play a move, bot replies, README updated
//   node scripts/game.mjs render                             re-render the README section from state
//
// State lives in game/state.json. The README section sits between the GAME markers.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";

const ROWS = 6, COLS = 7;
const P = 1, BOT = 2; // community, bot
const DEPTH = 5;
const REPO = process.env.GITHUB_REPOSITORY || "bosnjakaleksandar/bosnjakaleksandar";
const STATE_FILE = "game/state.json";
const README = "README.md";
const START = "<!-- GAME:START -->", END = "<!-- GAME:END -->";

// ---------- rules ----------
export const emptyBoard = () => Array.from({ length: ROWS }, () => Array(COLS).fill(0));
export const validCols = (b) => [...Array(COLS).keys()].filter((c) => b[0][c] === 0);

export function drop(b, c, who) {
  for (let r = ROWS - 1; r >= 0; r--) if (b[r][c] === 0) { b[r][c] = who; return r; }
  return -1;
}

export function winner(b) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const w = b[r][c];
      if (!w) continue;
      for (const [dr, dc] of dirs) {
        let k = 1;
        while (k < 4) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || b[rr][cc] !== w) break;
          k++;
        }
        if (k === 4) return w;
      }
    }
  return 0;
}

// ---------- bot: minimax + alpha-beta ----------
function scoreWindow(win, who) {
  const opp = who === BOT ? P : BOT;
  const mine = win.filter((x) => x === who).length;
  const theirs = win.filter((x) => x === opp).length;
  const empty = 4 - mine - theirs;
  if (mine === 4) return 1000;
  if (mine === 3 && empty === 1) return 6;
  if (mine === 2 && empty === 2) return 2;
  if (theirs === 3 && empty === 1) return -8;
  return 0;
}

function evaluate(b) {
  let s = 0;
  for (let r = 0; r < ROWS; r++) if (b[r][3] === BOT) s += 3; else if (b[r][3] === P) s -= 3;
  const lines = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dr, dc] of lines) {
        const er = r + dr * 3, ec = c + dc * 3;
        if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) continue;
        const win = [0, 1, 2, 3].map((k) => b[r + dr * k][c + dc * k]);
        s += scoreWindow(win, BOT);
      }
  return s;
}

const ORDER = [3, 2, 4, 1, 5, 0, 6];

function minimax(b, depth, alpha, beta, maximizing) {
  const w = winner(b);
  if (w === BOT) return 100000 + depth;
  if (w === P) return -100000 - depth;
  const moves = ORDER.filter((c) => b[0][c] === 0);
  if (!moves.length) return 0;
  if (depth === 0) return evaluate(b);
  let best = maximizing ? -Infinity : Infinity;
  for (const c of moves) {
    const r = drop(b, c, maximizing ? BOT : P);
    const v = minimax(b, depth - 1, alpha, beta, !maximizing);
    b[r][c] = 0;
    if (maximizing) { best = Math.max(best, v); alpha = Math.max(alpha, v); }
    else { best = Math.min(best, v); beta = Math.min(beta, v); }
    if (alpha >= beta) break;
  }
  return best;
}

export function botMove(b) {
  let best = -Infinity, choice = validCols(b)[0];
  for (const c of ORDER.filter((c) => b[0][c] === 0)) {
    const r = drop(b, c, BOT);
    const v = minimax(b, DEPTH - 1, -Infinity, Infinity, false);
    b[r][c] = 0;
    if (v > best) { best = v; choice = c; }
  }
  return choice;
}

// ---------- state ----------
const newState = () => ({ board: emptyBoard(), moves: [], score: { community: 0, bot: 0, draws: 0 }, lastGame: null, players: {} });

function loadState() {
  return existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : newState();
}

function saveState(s) {
  mkdirSync("game", { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(s, null, 2) + "\n");
}

function finishGame(s, result, by) {
  if (result === "community") s.score.community++;
  else if (result === "bot") s.score.bot++;
  else s.score.draws++;
  s.lastGame = { result, by, moves: s.moves.length, date: new Date().toISOString().slice(0, 10) };
  s.board = emptyBoard();
  s.moves = [];
}

// returns { ok, message }
export function play(s, col, user) {
  const c = col - 1;
  if (!Number.isInteger(c) || c < 0 || c >= COLS) return { ok: false, message: `Column must be a number from 1 to ${COLS}.` };
  if (s.board[0][c] !== 0) return { ok: false, message: `Column ${col} is already full — pick another one.` };

  drop(s.board, c, P);
  s.moves.unshift({ user, col, who: "community" });
  s.players[user] = (s.players[user] || 0) + 1;

  if (winner(s.board) === P) {
    finishGame(s, "community", user);
    return { ok: true, message: `🎉 Your move in column ${col} **won the game** for the community! A new game has started.` };
  }
  if (!validCols(s.board).length) {
    finishGame(s, "draw", user);
    return { ok: true, message: `🤝 Column ${col} filled the board — it's a draw! A new game has started.` };
  }

  const bc = botMove(s.board);
  drop(s.board, bc, BOT);
  s.moves.unshift({ user: "bot", col: bc + 1, who: "bot" });

  if (winner(s.board) === BOT) {
    finishGame(s, "bot", user);
    return { ok: true, message: `You played column ${col}, but the bot answered with column ${bc + 1} and **won** 🤖. A new game has started — get revenge!` };
  }
  if (!validCols(s.board).length) {
    finishGame(s, "draw", user);
    return { ok: true, message: `🤝 The board is full — it's a draw! A new game has started.` };
  }
  return { ok: true, message: `You played column ${col} 🔴 — the bot answered with column ${bc + 1} 🟡. Your turn, community!` };
}

// ---------- rendering ----------
const CELL = ["⚪", "🔴", "🟡"];
const userLink = (u) => `[${u}](https://github.com/${u})`;
const moveUrl = (col) =>
  `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`game: drop ${col}`)}` +
  `&body=${encodeURIComponent("Just click **Create** — the bot will answer in about a minute 🤖")}`;

export function render(s) {
  const head = [...Array(COLS).keys()].map((c) => (s.board[0][c] === 0 ? `[**${c + 1}** ⬇️](${moveUrl(c + 1)})` : `${c + 1}`));
  const out = [
    "",
    `**Score** — Community 🔴 ${s.score.community} · Bot 🟡 ${s.score.bot} · Draws ${s.score.draws}`,
    "",
    `| ${head.join(" | ")} |`,
    `|${":-:|".repeat(COLS)}`,
    ...s.board.map((row) => `| ${row.map((x) => CELL[x]).join(" | ")} |`),
    "",
  ];

  if (s.moves.length) {
    out.push("<sub>Last moves: " + s.moves.slice(0, 6).map((m) => (m.who === "bot" ? `🟡 bot → ${m.col}` : `🔴 ${userLink(m.user)} → ${m.col}`)).join(" · ") + "</sub>", "");
  } else {
    out.push("<sub>A fresh board — make the first move!</sub>", "");
  }

  if (s.lastGame) {
    const g = s.lastGame;
    const txt = g.result === "community" ? `Community won 🎉 (winning move by ${userLink(g.by)})` : g.result === "bot" ? "The bot won 🤖" : "Draw 🤝";
    out.push(`<sub>Last game: ${txt} · ${g.moves} move${g.moves === 1 ? "" : "s"} ·${g.date}</sub>`, "");
  }

  const top = Object.entries(s.players).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (top.length) out.push("<sub>Top players: " + top.map(([u, n]) => `${userLink(u)} (${n})`).join(" · ") + "</sub>", "");

  return out.join("\n");
}

function writeReadme(s) {
  const md = readFileSync(README, "utf8");
  const a = md.indexOf(START), b = md.indexOf(END);
  if (a === -1 || b === -1) throw new Error("GAME markers not found in README.md");
  writeFileSync(README, md.slice(0, a + START.length) + render(s) + md.slice(b));
}

function output(key, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${key}<<__EOF__\n${value}\n__EOF__\n`);
  else console.log(`${key}: ${value}`);
}

// ---------- CLI ----------
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, col, user] = process.argv.slice(2);
  const s = loadState();
  if (cmd === "render") {
    saveState(s);
    writeReadme(s);
  } else if (cmd === "move") {
    if (!/^[A-Za-z0-9-]{1,39}$/.test(user || "")) throw new Error("bad user");
    const res = play(s, Number(col), user);
    output("ok", String(res.ok));
    output("message", res.message);
    if (res.ok) { saveState(s); writeReadme(s); }
  } else {
    console.error("usage: node scripts/game.mjs move <col> <user> | render");
    process.exit(1);
  }
}
