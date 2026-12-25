const $ = (id) => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LIST = tipsters(ROWS), SIZES = [10, 30, 100, 300, 1000, 2000, LIST.length];
let part = inOrder(ROWS), seed = 0, field = [], race = 0, lap = 0;
const cash = (v) => (Math.round(v) < 0 ? "−$" : "$") + Math.abs(Math.round(v));
const many = () => SIZES[+$("many").value];

// Every tipster gets a set of racing colours of their own.
const INK = ["#e4002b", "#1b3fd1", "#ffd100", "#ff7ab8", "#111", "#fff", "#ff7f00", "#7ad3ff", "#6a1fb3"];
function silk(id) {
  const r = dice(id * 7919 + 3), a = INK[Math.floor(r() * INK.length)]; let b = a; while (b === a) b = INK[Math.floor(r() * INK.length)];
  const mark = ["", `<path d="M-13 -12H13V-7H-13ZM-13 -2H13V3H-13Z" fill="${b}"/>`, `<path d="M-9 -20H-4V10H-9ZM4 -20H9V10H4Z" fill="${b}"/>`, `<path d="M0 -17L9 -5L0 7L-9 -5Z" fill="${b}"/>`, `<circle cx="-5" cy="-12" r="3.500" fill="${b}"/><circle cx="6" cy="-9" r="3.500" fill="${b}"/><circle cx="-4" cy="1" r="3.500" fill="${b}"/><circle cx="6" cy="4" r="3.500" fill="${b}"/>`, `<path d="M-13 -20L13 6V10H7L-13 -12Z" fill="${b}"/>`, `<path d="M0 -20H13V10H0Z" fill="${b}"/>`, `<path d="M-13 -10L0 0L13 -10V-3L0 7L-13 -3Z" fill="${b}"/>`][Math.floor(r() * 8)];
  return { a, b, mark, coat: ["#5a3216", "#2f1b10", "#8a5a2c", "#d8d2c8", "#3d3d42"][Math.floor(r() * 5)] };
}
const horse = (s, id) => `<g class="legs" stroke="${s.coat}" stroke-width="6" stroke-linecap="round" fill="none"><path/><path/></g>
  <path d="M-40 -12C-54 -12 -56 0 -52 8" stroke="${s.coat}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-40 -8C-40 -20 -26 -22 -10 -19C4 -17 14 -20 24 -34L30 -45L34 -36L48 -25C51 -22 49 -17 44 -18L33 -21C32 -8 28 6 14 8L-26 8C-36 8 -40 0 -40 -8Z" fill="${s.coat}"/><circle cx="36" cy="-31" r="1.800" fill="#fff"/>
  <g transform="translate(-2 -26) rotate(14)"><clipPath id="c${id}"><path d="M-9 -20H9L13 10H-13Z"/></clipPath><path d="M-9 -20H9L13 10H-13Z" fill="${s.a}"/><g clip-path="url(#c${id})">${s.mark}</g><path d="M4 -14L20 -3" stroke="${s.b}" stroke-width="7" stroke-linecap="round"/><circle cy="-27" r="6" fill="#f1c7a3"/><path d="M-8 -28A8 8 0 0 1 8 -28Z" fill="${s.b}"/><path d="M6 -29H14V-26H6Z" fill="${s.a}"/></g>`;

const SLIM = innerWidth < 760, W = SLIM ? 600 : 1260, L = SLIM ? 30 : 470, R = SLIM ? 560 : 1212, ROW = 51, TOP = 34, X = (v) => L + ((Math.max(-100, Math.min(170, v)) + 100) / 270) * (R - L);
function track() {
  let g = `<text x="0" y="20" font-size="18" id="which" ${SLIM ? 'display="none"' : ""}></text>`;
  for (const v of SLIM ? [-100, 0, 100] : [-100, -50, 0, 50, 100, 150]) g += `<path d="M${X(v)} ${TOP}V${TOP + ROW * 10}" stroke="#fff" stroke-width="${v ? 2 : 8}" opacity="${v ? 0.45 : 1}"/><text x="${X(v)}" y="22" font-size="17" text-anchor="middle">${v ? cash(v) : "Even"}</text>`;
  g += field.map((f, i) => `<g class="lane" transform="translate(0 ${TOP + ROW * i})"><path d="M${L} ${ROW}H${R}" stroke="#fff" stroke-width="2" opacity=".35"/>${(SLIM ? [] : wrap(f.t.words)).map((w, k, a) => `<text class="words" x="0" y="${ROW / 2 + 5 + (k - (a.length - 1) / 2) * 17}">${w}</text>`).join("")}<g class="h">${horse(silk(f.t.id), i)}</g><text class="m" y="${ROW / 2 + 6}"></text></g>`).join("");
  $("track").setAttribute("viewBox", `0 0 ${W} ${TOP + ROW * 10 + 8}`); $("track").innerHTML = g;
}
function wrap(t) { const out = [""]; for (const w of t.split(" ")) (out.at(-1) + w).length > 50 ? out.push(w) : (out[out.length - 1] += (out.at(-1) ? " " : "") + w); return out; }

/* The race follows the money: bet by bet, profit so far for every $100 they'll stake in all. */
function path(t, which) {
  const total = made(ROWS, t, part, which).paid; let sum = 0; const out = [0];
  for (const i of t.when) if (part[i] === which) { sum += (ROWS[i][5] === t.up ? 1 : 0) - cost(ROWS[i], t.up); out.push((100 * sum) / total); }
  return out;
}
function run(which) {
  const mine = ++race, paths = field.map((f) => path(f.t, which)), lanes = [...$("track").querySelectorAll(".lane")], began = performance.now(), LONG = calm ? 1 : 4200;
  $("which").textContent = which ? "Second go, with your money" : "First go"; $("go").disabled = true; $("said").textContent = "";
  const step = (now) => {
    if (mine !== race) return;
    const f = Math.max(0, Math.min(1, (now - began) / LONG));
    lanes.forEach((g, i) => {
      const p = paths[i], at = f * (p.length - 1), k = Math.floor(at), v = p[k] + ((p[k + 1] ?? p[k]) - p[k]) * (at - k), x = X(v), bob = f < 1 ? Math.sin(now / 55 + i * 2) : 0, s = f < 1 ? Math.sin(now / 55 + i * 2) * 13 : 4;
      g.querySelector(".h").setAttribute("transform", `translate(${x} ${ROW - 15 + bob * 2}) scale(.74)`);
      const [a, b] = g.querySelectorAll(".legs path"); a.setAttribute("d", `M-28 4L${-30 - s} 20M20 4L${22 + s} 20`); b.setAttribute("d", `M-20 4L${-20 + s} 20M12 4L${12 - s} 20`);
      const m = g.querySelector(".m"), right = x < R - 120; m.setAttribute("x", right ? x + 46 : x - 52); m.setAttribute("text-anchor", right ? "start" : "end"); m.textContent = cash(v);
    });
    if (f < 1) return requestAnimationFrame(step);
    const a = mean(field.map((x) => (which ? x.second : x.first))), up = field.filter((x) => (which ? x.second : x.first) > 0).length;
    $("said").textContent = which ? (a < 0 ? `They lost $${Math.abs(Math.round(a))} of every $100 you gave them.${up ? ` ${["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "All"][up]} of the ten made you something.` : " Not one of them made you a penny."}` : `They made you $${Math.round(a)} on every $100. It happens sometimes. Try mixing up the bets.`) : a > 0 ? `The top ten made $${Math.round(a)} on every $100. They look like they know something.` : `Even the best ten lost $${Math.abs(Math.round(a))} of every $100. Try more tipsters.`;
    $("go").disabled = false; lap = which; $("go").textContent = which ? "Watch it again" : "Give them your money";
  };
  requestAnimationFrame(step);
}
function start() { field = winners(ROWS, LIST, part, many()).best; $("manysay").textContent = `${many().toLocaleString("en-CA")} tipsters to pick from`; track(); chart(); run(0); }
$("go").onclick = () => run(lap ? 0 : 1);
$("mix").onclick = () => { part = mixed(ROWS, ++seed); start(); };
$("many").oninput = start;

function chart() {
  const pts = SIZES.map((n) => { const w = winners(ROWS, LIST, part, n).best; return [mean(w.map((x) => x.first)), mean(w.map((x) => x.second))]; });
  const hi = Math.max(60, ...pts.flat()) * 1.08, lo = Math.min(-30, ...pts.flat()) * 1.15, CX = (i) => 80 + i * 88, CY = (v) => 20 + ((hi - v) / (hi - lo)) * 340;
  let g = ""; for (let v = Math.ceil(lo / 50) * 50; v <= hi; v += 50) g += `<path d="M66 ${CY(v)}H700" stroke="#111" stroke-width="${v ? 1 : 4}" opacity="${v ? 0.2 : 1}"/><text x="56" y="${CY(v) + 6}" text-anchor="end">${v ? cash(v) : "Even"}</text>`;
  SIZES.forEach((n, i) => (g += `<text x="${CX(i)}" y="388" text-anchor="middle">${n.toLocaleString("en-CA")}</text>`));
  g += `<text x="380" y="414" text-anchor="middle">Tipsters to pick from</text>`;
  [["#e4002b", 0, "First go"], ["#1b3fd1", 1, "With your money"]].forEach(([c, k, w]) => { g += `<path d="M${pts.map((p, i) => `${CX(i)} ${CY(p[k])}`).join("L")}" fill="none" stroke="${c}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>${pts.map((p, i) => `<circle cx="${CX(i)}" cy="${CY(p[k])}" r="${i === +$("many").value ? 13 : 0}" fill="${c}" stroke="#fff" stroke-width="4"/>`).join("")}<text class="b" x="${CX(3)}" y="${CY(pts[3][k]) + (k ? 38 : -24)}" text-anchor="middle" fill="${c}">${w}</text>`; });
  $("chart").innerHTML = g;
}
start();
