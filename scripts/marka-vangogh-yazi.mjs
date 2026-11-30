// Van Gogh kapaklarına başlık basar (Inter): public/marka/kapak.png (1600×900) ve kapak-kare.png (1080×1080), kapak.svg.
// Önce: python3 scripts/marka-vangogh.py (kapak-genis.jpg ve _kare-yazisiz.png üretir). Çalıştırma: node scripts/marka-vangogh-yazi.mjs
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require(execSync("npm root -g").toString().trim() + "/playwright");
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const M = path.join(KOK, "public", "marka");
const inter = path.join(KOK, "node_modules", "@fontsource-variable", "inter", "files", "inter-latin-ext-wght-normal.woff2");
const inter2 = path.join(KOK, "node_modules", "@fontsource-variable", "inter", "files", "inter-latin-wght-normal.woff2");
const sayfa = (zemin, w, h, kare) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:I;src:url(file://${inter2}) format("woff2");unicode-range:U+0000-00FF}
@font-face{font-family:I;src:url(file://${inter}) format("woff2");unicode-range:U+0100-024F}
body{margin:0;width:${w}px;height:${h}px;background:url(file://${zemin}) center/cover;font-family:I,sans-serif;color:#fff6dc;position:relative;overflow:hidden}
.k{position:absolute;inset:0;background:${kare ? "linear-gradient(180deg,rgba(8,20,48,.78),rgba(8,20,48,.1) 45%,transparent)" : "linear-gradient(90deg,rgba(8,20,48,.78),rgba(8,20,48,.15) 55%,transparent)"}}
.y{position:absolute;${kare ? "left:0;right:0;top:110px;text-align:center" : "left:128px;top:340px"}}
h1{font-size:${kare ? 96 : 104}px;font-weight:700;letter-spacing:-.03em;margin:0;text-shadow:0 2px 20px rgba(0,0,0,.45)}
p{font-size:${kare ? 36 : 38}px;margin:8px 0 0;font-weight:500}</style><div class="k"></div><div class="y"><h1>GuitarFlex</h1><p>Gitarı adım adım öğren.</p></div>`;
(async () => {
  const b = await chromium.launch();
  for (const [ad, zemin, w, h, kare] of [["kapak", path.join(M, "kapak-genis.jpg"), 1600, 900, false], ["kapak-kare", path.join(M, "_kare-yazisiz.png"), 1080, 1080, true]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const html = path.join(M, "_kapak.html");
    fs.writeFileSync(html, sayfa(zemin, w, h, kare));
    await p.goto("file://" + html);
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(M, `${ad}.png`) });
    fs.unlinkSync(html);
  }
  await b.close();
  const b64 = fs.readFileSync(path.join(M, "kapak.png")).toString("base64");
  fs.writeFileSync(path.join(M, "kapak.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><image width="1600" height="900" href="data:image/png;base64,${b64}"/></svg>\n`);
  fs.unlinkSync(path.join(M, "_kare-yazisiz.png"));
  console.log("kapak.png, kapak-kare.png, kapak.svg");
})();
