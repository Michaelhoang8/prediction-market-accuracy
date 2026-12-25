// Packs the page, the bets and the lettering into one file: node tipster/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { inOrder, mean, mixed, tipsters, winners } from "./tips.js";

const here = (p) => new URL(p, import.meta.url);
const text = (p) => readFileSync(here(p), "utf8").replaceAll("\r\n", "\n");
const font = (n) => readFileSync(here(`../docs/fonts/${n}.woff2`)).toString("base64");

export function numbers(rows) {
  const list = tipsters(rows), go = (part) => { const b = winners(rows, list, part, list.length).best; return [mean(b.map((x) => x.first)), mean(b.map((x) => x.second))]; };
  const tries = Array.from({ length: 200 }, (_, s) => go(mixed(rows, s + 1))), real = go(inOrder(rows));
  return { many: list.length, first: mean(tries.map((t) => t[0])), second: mean(tries.map((t) => t[1])), real };
}

export function page() {
  const raw = text("markets.json").trim(), n = numbers(JSON.parse(raw)), whole = (v) => Math.abs(Math.round(v));
  const put = {
    ULTRA: font("Ultra"), TEXT: font("Instrument400"), BOLD: font("Instrument700"), DATA: raw,
    CODE: (text("tips.js") + text("page/page.js")).replaceAll("export ", ""),
    MANY: n.many.toLocaleString("en-CA"), FIRST: whole(n.first), SECOND: whole(n.second), REALFIRST: whole(n.real[0]), REALSECOND: whole(n.real[1]),
  };
  return text("page/source.html").replace(/@@([A-Z]+)@@/g, (_, k) => put[k]);
}

if (process.argv[1]?.endsWith("build.mjs")) writeFileSync(here("../docs/tipster.html"), page());
