import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { numbers, page } from "./build.mjs";
import { ASK, cost, inOrder, made, mixed, tipsters, winners } from "./tips.js";

const rows = JSON.parse(readFileSync(new URL("markets.json", import.meta.url), "utf8"));
const list = tipsters(rows);

test("a tipster's money adds up", () => {
  const two = [[5, 5, 0.4, 1, 100, 1], [10, 5, 0.6, 1, 100, 0]], up = { up: 1, when: [0, 1] };
  const r = made(two, up, [0, 0], 0), paid = 0.4 + 0.6 + 2 * ASK;
  assert.equal(r.bets, 2);
  assert.ok(Math.abs(r.per100 - (100 * (1 - paid)) / paid) < 1e-9);
  assert.ok(Math.abs(cost(two[0], 0) - (0.6 + ASK)) < 1e-12);
});

test("nobody can see the result, only what was known a minute before", () => {
  // Flip one market's result: who bets on that market mustn't change.
  const at = 200, flipped = rows.map((r, i) => (i === at ? [...r.slice(0, 5), 1 - r[5]] : r));
  const on = (l) => new Set(l.filter((t) => t.when.includes(at)).map((t) => t.words));
  const a = on(list), b = on(tipsters(flipped));
  const same = [...a].filter((w) => b.has(w)).length;
  assert.ok(same / a.size > 0.98); // a few tipsters appear or vanish because later markets look back at this one
});

test("no two tipsters make exactly the same bets", () => {
  assert.equal(new Set(list.map((t) => t.up + ":" + t.when)).size, list.length);
});

test("both halves are the same size, whichever way they're split", () => {
  for (const part of [inOrder(rows), mixed(rows, 1), mixed(rows, 2)]) assert.equal(part.filter((p) => p === 0).length, 233);
});

test("the winners are picked on the first half and nothing else", () => {
  const part = inOrder(rows), w = winners(rows, list, part, list.length);
  assert.equal(w.best.length, 10);
  for (let i = 1; i < 10; i++) assert.ok(w.best[i - 1].first >= w.best[i].first);
  const changed = rows.map((r, i) => (part[i] ? [...r.slice(0, 5), 1 - r[5]] : r)); // ruin the second half
  assert.deepEqual(winners(changed, list, part, list.length).best.map((b) => b.t.id), w.best.map((b) => b.t.id));
});

test("the winners stop winning", () => {
  const n = numbers(rows);
  assert.ok(n.first > 80 && n.second < -10 && n.real[0] > 80 && n.real[1] < -10);
});

test("the committed page is current", () => {
  assert.equal(readFileSync(new URL("../docs/tipster.html", import.meta.url), "utf8").replaceAll("\r\n", "\n"), page());
});
