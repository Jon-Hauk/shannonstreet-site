// Draws assets/nv-fit.svg from the JSON that nv-fit.mjs writes. Usage: node tools/fit-figure.mjs fit.json
import { readFileSync, writeFileSync } from "node:fs";
const { nu, y, fine } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const X = f => 8 + ((f - 2.84) / 0.06) * 624, Y = v => 60 + ((1.006 - v) / 0.062) * 260;
const dots = nu.map((f, i) => `<circle cx="${X(f).toFixed(1)}" cy="${Y(y[i]).toFixed(1)}" r="3.200"/>`).join("");
const line = fine.map(([f, v]) => `${X(f).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
const ticks = [2.85, 2.87, 2.89].map(f => `<path d="M${X(f)} 340v10" stroke="#c9ced1" stroke-width="2"/><text x="${X(f)}" y="378" text-anchor="middle">${f}</text>`).join("");
writeFileSync(new URL("../assets/nv-fit.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" font-family="system-ui, Segoe UI, sans-serif" font-size="22" fill="#e9ebec">
<text x="8" y="28">Red light from the diamond</text>
<path d="M8 340H632" stroke="#c9ced1" stroke-width="2"/>${ticks}<text x="320" y="412" text-anchor="middle">Microwave frequency (GHz)</text>
<g fill="#c9ced1">${dots}</g>
<polyline points="${line}" fill="none" stroke="#ff7a3c" stroke-width="4" stroke-linejoin="round"/>
</svg>
`);
