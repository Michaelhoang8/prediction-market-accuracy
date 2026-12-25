// Thousands of silly betting rules, and what each one would have made on real markets.

export const ASK = 0.005; // you pay the asking price, about half a cent over the middle
const FEWEST = 15; // a tipster needs at least this many bets each time to count

/* Everything a tipster might go by. Each is true or false for a market, and known a minute before it closes. */
function signs(rows) {
  const five = new Map(rows.filter((r) => r[1] === 5).map((r) => [r[0], r[5]]));
  const hour = (r) => Math.floor(r[0] / 60) % 24, min = (r) => r[0] % 60, before = (r, k) => five.get(r[0] - r[1] - 5 * (k - 1));
  return [
    ["it’s a five-minute market", (r) => r[1] === 5], ["it’s a fifteen-minute market", (r) => r[1] === 15],
    ["it’s the middle of the night", (r) => hour(r) < 6], ["it’s the morning", (r) => hour(r) >= 6 && hour(r) < 12], ["it’s the afternoon", (r) => hour(r) >= 12 && hour(r) < 18], ["it’s the evening", (r) => hour(r) >= 18],
    ["it closes on a ten", (r) => min(r) % 10 === 0], ["it closes on a five", (r) => min(r) % 10 === 5], ["it’s the first half of the hour", (r) => min(r) > 0 && min(r) <= 30], ["it’s the second half of the hour", (r) => min(r) === 0 || min(r) > 30],
    ["the last one went up", (r) => before(r, 1) === 1], ["the last one went down", (r) => before(r, 1) === 0],
    ["the last two went up", (r) => before(r, 1) === 1 && before(r, 2) === 1], ["the last two went down", (r) => before(r, 1) === 0 && before(r, 2) === 0],
    ["the last two were different", (r) => before(r, 1) !== undefined && before(r, 2) !== undefined && before(r, 1) !== before(r, 2)],
    ["Bitcoin’s up a bit", (r) => r[3] > 0 && r[3] < 5], ["Bitcoin’s down a bit", (r) => r[3] < 0 && r[3] > -5], ["Bitcoin’s hardly moved", (r) => Math.abs(r[3]) < 2], ["Bitcoin’s moved a lot", (r) => Math.abs(r[3]) > 5],
    ["nobody’s sure", (r) => r[2] > 0.3 && r[2] < 0.7], ["everybody’s sure", (r) => r[2] < 0.15 || r[2] > 0.85], ["Up’s the favourite", (r) => r[2] > 0.5], ["Down’s the favourite", (r) => r[2] < 0.5],
    ["Bitcoin’s price is an even number", (r) => Math.floor(r[4]) % 2 === 0], ["Bitcoin’s price is an odd number", (r) => Math.floor(r[4]) % 2 === 1],
    ["Bitcoin’s price ends in 0 to 4", (r) => Math.floor(r[4]) % 10 < 5], ["Bitcoin’s price ends in 5 to 9", (r) => Math.floor(r[4]) % 10 >= 5],
  ];
}

export function dice(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(list, random) { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }

/* Every rule made of up to three signs, for Up and for Down, leaving out any two that would always bet the same. */
export function tipsters(rows) {
  const all = signs(rows), yes = all.map(([, f]) => rows.map((r) => f(r))), out = [], known = new Set();
  const add = (picked) => {
    const when = []; rows.forEach((_, i) => { if (picked.every((k) => yes[k][i])) when.push(i); });
    if (when.length < 2 * FEWEST) return;
    const key = when.join(); if (known.has(key)) return; known.add(key);
    const words = picked.map((k) => all[k][0]).join(" and ");
    for (const up of [1, 0]) out.push({ up, when, words: words ? `Bets on ${up ? "Up" : "Down"} when ${words}` : `Always bets on ${up ? "Up" : "Down"}` });
  };
  add([]);
  for (let a = 0; a < all.length; a++) { add([a]); for (let b = a + 1; b < all.length; b++) { add([a, b]); for (let c = b + 1; c < all.length; c++) add([a, b, c]); } }
  return shuffle(out, dice(1)).map((t, i) => ({ ...t, id: i }));
}

export const cost = (r, up) => (up ? r[2] : 1 - r[2]) + ASK;

/* What a tipster makes from every $100 staked on the markets where part[i] equals which. */
export function made(rows, t, part, which) {
  let paid = 0, back = 0, bets = 0;
  for (const i of t.when) if (part[i] === which) { paid += cost(rows[i], t.up); back += rows[i][5] === t.up ? 1 : 0; bets++; }
  return { bets, paid, per100: paid ? (100 * (back - paid)) / paid : 0 };
}

export const inOrder = (rows) => rows.map((_, i) => (i < rows.length / 2 ? 0 : 1));
export const mixed = (rows, seed) => { const part = inOrder(rows); return shuffle(part, dice(seed)); };

/* The best few of the first so many tipsters, judged on the first half only, with how they did on the second. */
export function winners(rows, list, part, many, top = 10) {
  const had = [];
  for (const t of list.slice(0, many)) {
    const a = made(rows, t, part, 0), b = made(rows, t, part, 1);
    if (a.bets >= FEWEST && b.bets >= FEWEST) had.push({ t, first: a.per100, second: b.per100 });
  }
  had.sort((x, y) => y.first - x.first);
  return { best: had.slice(0, top), of: had.length };
}
export const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
