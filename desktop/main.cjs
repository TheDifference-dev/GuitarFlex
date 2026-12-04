// Masaüstü uygulaması (Electron).
// Siteyi arka planda bilgisayarda çalıştırır ve bir uygulama penceresinde açar.
// Aynı kod web sitesi olarak da çalışır; arayüzde yapılan her değişiklik ikisine birden yansır.
//
//   npm run desktop        → geliştirme modu: kod değişiklikleri pencerede anında görünür
//   npm run desktop:prod   → derlenmiş hızlı mod (önce `npm run build` çalıştırır)
//   --guncelle             → masaüstü kısayolunun kullandığı mod: önce GitHub'dan güncelleme
//                            çeker, gerekirse derler (bkz. guncelle.cjs), sonra açar

const { app, BrowserWindow, Menu, shell, dialog, nativeTheme, nativeImage, ipcMain, session } = require("electron");
const { spawn, execFile } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");
const metronomMini = require("./metronom-mini.cjs");
const sarkiKutuphanesi = require("./sarki-kutuphanesi.cjs");
const { simgeleriYenile } = require("./simge-yenile.cjs");
const yedek = require("./yedek.cjs");

const ROOT = path.join(__dirname, "..");
const AUTO_UPDATE = process.argv.includes("--guncelle");
let PROD = process.argv.includes("--prod");
const ARCHIVE_DIR = path.join(ROOT, "ozel-kaynak", "tablar");

let server = null;
let win = null;
let baseUrl = null;

/** u, uygulamanın kendi kökeninde mi (http://127.0.0.1:port). startsWith yerine köken karşılaştırması:
 *  "http://127.0.0.1:47823@baska.site/" ya da "http://127.0.0.1:478230/" gibi adresler eşleşmesin. */
function uygulamaAdresiMi(u) {
  if (!baseUrl || !u) return false;
  try {
    return new URL(u).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

/** Uygulama dışı bağlantıyı varsayılan tarayıcıda açar; yalnız http(s) ve mailto (file:, özel protokoller açılmaz) */
function disaridaAc(url) {
  try {
    const p = new URL(url).protocol;
    if (p === "http:" || p === "https:" || p === "mailto:") shell.openExternal(url).catch(() => {});
  } catch {
    // Geçersiz adres: yok say
  }
}

// Pencere her açılışta aynı adreste (http://127.0.0.1:47823) açılır: tarayıcı depolaması (ilerleme, ayarlar, "Benim
// dosyalarım" IndexedDB'si) adrese bağlıdır; başka port boş bir depo demektir. Bu yüzden port doluysa rastgele porta
// GEÇİLMEZ: portu tutan önceki bir GuitarFlex sunucusuysa (ör. çöken bir açılıştan kalan) o kullanılır, değilse kısa
// aralıklarla yeniden denenir (kapanmakta olan eski sunucu için), yine olmazsa anlaşılır bir hata gösterilip çıkılır.
const SABIT_PORT = 47823;

/** Port boşsa null, doluysa hata kodu ("EADDRINUSE", "EACCES"…) */
function portDurumu(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.once("error", (e) => resolve(e.code || "HATA"));
    srv.listen(port, "127.0.0.1", () => srv.close(() => resolve(null)));
  });
}

/** O portta GuitarFlex sunucusu mu çalışıyor: GET / yanıtında uygulama adı geçiyor mu */
function guitarFlexSunucusuMu(port, zamanAsimi = 10000) {
  return new Promise((resolve) => {
    let bitti = false;
    const sonuc = (v) => {
      if (!bitti) {
        bitti = true;
        resolve(v);
      }
    };
    const req = http.get({ host: "127.0.0.1", port, path: "/", timeout: zamanAsimi }, (res) => {
      let govde = "";
      res.setEncoding("utf8");
      res.on("data", (d) => {
        govde += d;
        if (govde.includes(APP_NAME)) {
          sonuc(true);
          res.destroy();
        } else if (govde.length > 2_000_000) res.destroy();
      });
      res.on("end", () => sonuc(govde.includes(APP_NAME)));
      res.on("close", () => sonuc(govde.includes(APP_NAME)));
      res.on("error", () => sonuc(false));
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => sonuc(false));
  });
}

/** { port, mevcut } — mevcut: true ise sunucu zaten çalışıyor, başlatılmaz. Port alınamazsa { port: null, kod }. */
async function appPort() {
  let kod = null;
  for (let deneme = 0; deneme < 5; deneme++) {
    kod = await portDurumu(SABIT_PORT);
    if (!kod) return { port: SABIT_PORT, mevcut: false };
    // İlk yoklamada uzun süre tanı (geliştirme modundaki eski sunucu sayfayı derliyor olabilir), sonrakilerde kısa
    if (await guitarFlexSunucusuMu(SABIT_PORT, deneme === 0 ? 10000 : 3000)) return { port: SABIT_PORT, mevcut: true };
    setStatus(`${SABIT_PORT} portu meşgul, bekleniyor… (${deneme + 1}/5)`);
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { port: null, kod };
}

function portHatasi(kod) {
  dialog.showErrorBox(
    "GuitarFlex açılamadı",
    `${SABIT_PORT} portu başka bir program tarafından kullanılıyor.\n\n` +
      `İlerlemen, ayarların ve Çalışma Defterin bu porta bağlı olduğu için GuitarFlex başka bir portta açılmadı ` +
      `(açılsaydı ilerlemen boş görünürdü; verilerin silinmedi).\n\n` +
      `Ne yapabilirsin:\n` +
      `• Açık kalmış başka bir GuitarFlex ya da komut penceresi varsa kapatıp tekrar dene.\n` +
      `• Olmazsa bilgisayarı yeniden başlatıp tekrar dene.` +
      (kod === "EACCES" ? `\n• Windows bu portu ayırmış olabilir (Hyper-V/WSL); yeniden başlatmak genellikle çözer.` : "") +
      `\n\n(Hata kodu: ${kod || "bilinmiyor"})`,
  );
}

function waitForServer(url, timeoutMs = 180000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) reject(new Error("Sunucu zamanında başlamadı"));
        else setTimeout(tryOnce, 500);
      });
    };
    tryOnce();
  });
}

function startServer(port) {
  // Next.js'i Electron'un içindeki Node ile çalıştır; ayrıca Node kurulu olması gerekmez.
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const args = [nextBin, PROD ? "start" : "dev", "-p", String(port), "-H", "127.0.0.1"];
  server = spawn(process.execPath, args, {
    cwd: ROOT,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", NEXT_TELEMETRY_DISABLED: "1" },
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (d) => process.stdout.write(d));
  server.stderr.on("data", (d) => process.stderr.write(d));
  server.on("exit", (code) => {
    if (code && !app.isQuitting) {
      dialog.showErrorBox("Sunucu kapandı", `Uygulama sunucusu beklenmedik şekilde kapandı (kod ${code}). Komut penceresindeki hataya bak.`);
    }
  });
}

function stopServer() {
  if (!server || server.exitCode !== null) return;
  if (process.platform === "win32") execFile("taskkill", ["/pid", String(server.pid), "/T", "/F"]);
  else {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
}

const APP_NAME = "GuitarFlex";
const ICON = path.join(__dirname, process.platform === "win32" ? "icon.ico" : "icon.png");
const LOGO_SVG = path.join(ROOT, "public", "marka", "simge.svg");
// Güvenli köprü: window.guitarflexMasaustu (küçük metronom penceresi)
const PRELOAD = path.join(__dirname, "preload.cjs");

// Açılış ekranı (30.11.2026): Van Gogh "Gece" kapağı (public/marka/kapak-genis.jpg) zeminde, ortada simge ve durum
const KAPAK = path.join(ROOT, "public", "marka", "kapak-genis.jpg");
function splash() {
  let logo = "";
  let zemin = "#0b1a3d";
  try {
    logo = `<img src="data:image/svg+xml;base64,${fs.readFileSync(LOGO_SVG).toString("base64")}" width="120" height="120" style="border-radius:26px;box-shadow:0 12px 40px rgba(0,0,0,.45)">`;
  } catch {}
  try {
    zemin = `linear-gradient(90deg,rgba(8,20,48,.86),rgba(8,20,48,.55) 45%,rgba(8,20,48,.2)),url(data:image/jpeg;base64,${fs.readFileSync(KAPAK).toString("base64")}) 72% center/cover,#0b1a3d`;
  } catch {}
  const html = `<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:${zemin};color:#fff6dc;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',system-ui,sans-serif">
<div style="text-align:center">${logo}<div style="font-size:34px;font-weight:700;letter-spacing:-0.5px;margin-top:18px;text-shadow:0 2px 16px rgba(0,0,0,.5)">${APP_NAME}</div>
<p id="durum" style="color:#f3ecd6;max-width:520px;margin:12px auto 0;text-shadow:0 1px 8px rgba(0,0,0,.6)">Başlatılıyor… İlk açılış bir dakika kadar sürebilir.</p></div></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function setStatus(text) {
  win?.webContents.executeJavaScript(`document.getElementById("durum") && (document.getElementById("durum").textContent = ${JSON.stringify(text)})`).catch(() => {});
}

/** Güncelleme simgeyi değiştirdiyse açık pencereye, açılış ekranına ve kısayollara yansıtır */
function simgeyiTazele() {
  try {
    if (win && !win.isDestroyed() && fs.existsSync(ICON)) win.setIcon(nativeImage.createFromPath(ICON));
  } catch {}
  try {
    const src = `data:image/svg+xml;base64,${fs.readFileSync(LOGO_SVG).toString("base64")}`;
    win?.webContents.executeJavaScript(`(() => { const i = document.querySelector("img"); if (i) i.src = ${JSON.stringify(src)}; })()`).catch(() => {});
  } catch {}
  simgeleriYenile({ ikon: path.join(__dirname, "icon.ico"), klasor: app.getPath("userData") }).catch(() => {});
}

/** desktop/*.cjs dosyalarının özeti: güncellemeden önce ve sonra karşılaştırılır */
function masaustuOzeti() {
  const h = require("node:crypto").createHash("sha1");
  for (const f of fs.readdirSync(__dirname).filter((n) => n.endsWith(".cjs")).sort()) {
    h.update(f);
    h.update(fs.readFileSync(path.join(__dirname, f)));
  }
  return h.digest("hex");
}

function relaunchWithUpdate() {
  app.relaunch({ args: [path.join(__dirname, "main.cjs"), "--guncelle"] });
  app.exit(0);
}

// ── Görünüm teması: açık (varsayılan) · koyu · sistem. Sayfadaki tercih (localStorage) ile aynı tutulur; ana süreç
// kendi kopyasını userData/tema.json'da saklar (açılış zemini ve menüdeki seçim için).
const TEMALAR = ["acik", "koyu", "sistem"];
let tema = "acik";
function temaDosyasi() {
  return path.join(app.getPath("userData"), "tema.json");
}
function temaOku() {
  try {
    const t = JSON.parse(fs.readFileSync(temaDosyasi(), "utf8")).tema;
    if (TEMALAR.includes(t)) tema = t;
  } catch {
    // İlk açılış: açık tema
  }
  nativeTheme.themeSource = tema === "sistem" ? "system" : tema === "koyu" ? "dark" : "light";
}
function temaKoyuMu() {
  return tema === "koyu" || (tema === "sistem" && nativeTheme.shouldUseDarkColors);
}
/** kaynak "menu": sayfaya da uygula (localStorage + data-mod); "sayfa": sayfa zaten uyguladı */
function temaUygula(t, kaynak) {
  if (!TEMALAR.includes(t)) return;
  tema = t;
  try {
    fs.writeFileSync(temaDosyasi(), JSON.stringify({ tema }));
  } catch {
    // Yazılamazsa yalnız bu oturumda geçerli
  }
  nativeTheme.themeSource = tema === "sistem" ? "system" : tema === "koyu" ? "dark" : "light";
  const zemin = temaKoyuMu() ? "#081430" : "#f7f1e1";
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && w !== sarkiPenceresi()) w.setBackgroundColor(zemin);
  if (kaynak === "menu" && win && !win.isDestroyed() && uygulamaAdresiMi(win.webContents.getURL())) {
    win.webContents
      .executeJavaScript(`try{localStorage.setItem("gf-tema",${JSON.stringify(t)})}catch(e){};document.documentElement.setAttribute("data-mod",${JSON.stringify(t)});window.dispatchEvent(new Event("gf-tema-degisti"));`)
      .catch(() => {});
  }
  Menu.setApplicationMenu(buildMenu());
}
let sarkiPenceresi = () => null;
let sarkiAc = null;

function buildMenu() {
  const isMac = process.platform === "darwin";
  const go = (p) => win && baseUrl && win.loadURL(baseUrl + p);
  return Menu.buildFromTemplate([
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "Dosya",
      submenu: [
        {
          label: "Tab arşivi klasörünü aç",
          click: () => {
            fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
            shell.openPath(ARCHIVE_DIR);
          },
        },
        { label: "Proje klasörünü aç", click: () => shell.openPath(ROOT) },
        {
          label: "İçerik deposunu aç",
          click: () => {
            const dir = path.join(ROOT, "..", "GuitarFlex-icerik");
            shell.openPath(fs.existsSync(dir) ? dir : path.join(ROOT, "ozel-kaynak"));
          },
        },
        {
          label: "Yedek klasörünü aç",
          click: () => {
            try {
              fs.mkdirSync(yedek.klasor(), { recursive: true });
            } catch {}
            shell.openPath(yedek.klasor());
          },
        },
        { label: "Şimdi yedek al", click: () => yedekAl() },
        { label: "Güncellemeleri denetle ve yeniden başlat", click: relaunchWithUpdate },
        { type: "separator" },
        isMac ? { role: "close", label: "Kapat" } : { role: "quit", label: "Çıkış" },
      ],
    },
    {
      label: "Git",
      submenu: [
        { label: "Ana sayfa", accelerator: "CmdOrCtrl+1", click: () => go("/") },
        // Üst gezinmedeki beş menüyle aynı sıra (04.12.2026): Bugün, Kurslar, Teori, Şarkılar, İlerleme.
        // Ctrl+9 eskiden "Nasıl Çalışmalıyım?" (artık Seviye Yolu'na yönlenir), Ctrl+6 eskiden "Tabla Keşfet" (artık Tab Oynatıcı).
        { label: "Tüm Kurslar", click: () => go("/kurslar") },
        { label: "Bugün", accelerator: "CmdOrCtrl+8", click: () => go("/rutin") },
        { label: "Doğaçlama Çal", accelerator: "CmdOrCtrl+7", click: () => go("/sarkilar/dogaclama") },
        { label: "Seviye Yolu", accelerator: "CmdOrCtrl+9", click: () => go("/seviye") },
        { type: "separator" },
        { label: "Müzik Teorisi", accelerator: "CmdOrCtrl+4", click: () => go("/teori") },
        { type: "separator" },
        { label: "Şarkı Kütüphanesi", accelerator: "CmdOrCtrl+3", click: () => go("/sarki-kutuphanesi") },
        { label: "Rehber Şarkılar", click: () => go("/sarki-kutuphanesi/rehber") },
        { label: "Tüm Şarkılar", click: () => go("/sarki-kutuphanesi/tum") },
        { label: "Songsterr'i aç", accelerator: "CmdOrCtrl+K", click: () => sarkiAc && sarkiAc("") },
        { type: "separator" },
        { label: "Çalışma Defteri", accelerator: "CmdOrCtrl+D", click: () => go("/defter") },
        { label: "Metronom", accelerator: "CmdOrCtrl+5", click: () => go("/araclar") },
        { label: "Tab Oynatıcı", accelerator: "CmdOrCtrl+6", click: () => go("/kutuphane") },
        { label: "Profil", accelerator: "CmdOrCtrl+2", click: () => go("/profil") },
        { type: "separator" },
        { label: "Geri", accelerator: "Alt+Left", click: () => win?.webContents.navigationHistory.goBack() },
        { label: "İleri", accelerator: "Alt+Right", click: () => win?.webContents.navigationHistory.goForward() },
      ],
    },
    {
      label: "Görünüm",
      submenu: [
        { role: "reload", label: "Yenile" },
        { role: "resetZoom", label: "Gerçek boyut" },
        { role: "zoomIn", label: "Büyüt" },
        { role: "zoomOut", label: "Küçült" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Tam ekran" },
        { type: "separator" },
        {
          label: "Tema",
          submenu: [
            { label: "Açık (varsayılan)", type: "radio", checked: tema === "acik", click: () => temaUygula("acik", "menu") },
            { label: "Koyu", type: "radio", checked: tema === "koyu", click: () => temaUygula("koyu", "menu") },
            { label: "Sistem", type: "radio", checked: tema === "sistem", click: () => temaUygula("sistem", "menu") },
          ],
        },
        { role: "toggleDevTools", label: "Geliştirici araçları" },
      ],
    },
  ]);
}

// Yeni pencere istekleri (target="_blank", ör. Günlük Rutin'deki "Aç"): uygulama içi adres ayrı bir GuitarFlex penceresinde
// açılır (aynı oturum, aynı ilerleme kaydı); uygulama dışı bağlantılar varsayılan tarayıcıda. Açılan pencere de aynı kuralı izler.
function pencereKurallari(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    if (uygulamaAdresiMi(url))
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 1280,
          height: 860,
          minWidth: 900,
          minHeight: 600,
          backgroundColor: temaKoyuMu() ? "#081430" : "#f7f1e1",
          title: APP_NAME,
          icon: fs.existsSync(ICON) ? ICON : undefined,
          autoHideMenuBar: true,
          webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: PRELOAD },
        },
      };
    disaridaAc(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    // Sunucu adresi henüz yokken (açılış ekranı) sayfa kaynaklı gezinme olmaz; olursa engelle
    if (!uygulamaAdresiMi(url)) {
      e.preventDefault();
      if (baseUrl) disaridaAc(url);
    }
  });
  wc.on("did-create-window", (yeni) => pencereKurallari(yeni.webContents));
}

// yeniden: sunucu zaten çalışırken (ör. küçük metronomdan "ana pencereye dön") ana pencereyi yeniden aç
async function createWindow(yeniden = false) {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    // Açılış zemini seçili temaya uysun (varsayılan açık; sayfa yüklenene kadar görünen renk)
    backgroundColor: temaKoyuMu() ? "#081430" : "#f7f1e1",
    title: APP_NAME,
    icon: fs.existsSync(ICON) ? ICON : undefined,
    autoHideMenuBar: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: PRELOAD },
  });
  Menu.setApplicationMenu(buildMenu());

  pencereKurallari(win.webContents);

  // Ana pencere kapatılınca küçük metronom açık kalabilir; kapanan pencereye dokunulmasın
  const buPencere = win;
  win.on("closed", () => {
    if (win === buPencere) win = null;
  });
  // Pencere kapatılırken (çıkış dışında, ör. × düğmesi) önce kapanış yedeği; pencere hemen gizlenir, yedek bitince kapanır
  let kapanisYedegi = false;
  win.on("close", (e) => {
    if (kapanisYedegi || app.isQuitting || cikisYedegiAlindi || !uygulamaAdresiMi(buPencere.webContents.getURL())) return;
    e.preventDefault();
    kapanisYedegi = true;
    buPencere.hide();
    yedek.al(buPencere.webContents, baseUrl).finally(() => {
      if (!buPencere.isDestroyed()) buPencere.close();
    });
  });
  if (yeniden && baseUrl) {
    await win.loadURL(baseUrl + "/araclar");
    return;
  }

  await win.loadURL(splash());

  if (AUTO_UPDATE) {
    try {
      const { prepare } = require("./guncelle.cjs");
      const onceki = masaustuOzeti();
      const { mode, notes } = await prepare(ROOT, setStatus);
      PROD = mode === "prod";
      // Güncelleme masaüstü dosyalarını (main/preload/…) değiştirdiyse bu süreç eski kodla çalışıyor:
      // yeni pencereler yeni preload'u alır ama ana süreçte karşılığı olmaz (ör. Şarkı Kütüphanesi düğmesi yanıt vermez).
      // Güncellemeyi tekrarlamadan, derlenmiş sürümle yeniden başlat.
      if (masaustuOzeti() !== onceki) {
        setStatus("Yeni sürüm hazır, yeniden başlatılıyor…");
        await new Promise((r) => setTimeout(r, 800));
        app.relaunch({ args: [path.join(__dirname, "main.cjs"), ...(PROD ? ["--prod"] : [])] });
        app.exit(0);
        return;
      }
      if (notes.length) {
        setStatus(notes.join(" "));
        await new Promise((r) => setTimeout(r, 2500));
      }
    } catch (e) {
      setStatus(`Güncelleme sırasında hata: ${e.message || e}. Mevcut sürümle açılıyor.`);
      await new Promise((r) => setTimeout(r, 2500));
    }
    setStatus(PROD ? "Açılıyor…" : "Geliştirme modunda açılıyor… (bir dakika kadar sürebilir)");
  }
  simgeyiTazele();

  const { port, mevcut, kod } = await appPort();
  if (!port) {
    portHatasi(kod);
    app.quit();
    return;
  }
  baseUrl = `http://127.0.0.1:${port}`;
  if (mevcut) console.log(`[sunucu] ${port} portunda çalışan GuitarFlex sunucusu kullanılıyor`);
  else startServer(port);
  try {
    await waitForServer(baseUrl + "/");
    await win.loadURL(baseUrl + "/");
    // Açılış ekranı geçmişte kalmasın: "Geri" tuşu onu tekrar açmasın
    win.webContents.navigationHistory.clear();
    // Günlük yedek: sayfa açıldıktan kısa süre sonra, sonra 6 saatte bir
    setTimeout(yedekAl, 5000);
    if (!yedekZamanlayici) yedekZamanlayici = setInterval(yedekAl, 6 * 60 * 60 * 1000);
  } catch (e) {
    dialog.showErrorBox("Başlatılamadı", String(e.message || e));
  }
}

// ── Otomatik yedek (bkz. yedek.cjs): localStorage'ın tamamı userData/yedekler/guitarflex-YYYY-MM-DD.json
let yedekZamanlayici = null;
let cikisYedegiAlindi = false;
function yedekAl() {
  if (!win || win.isDestroyed() || !baseUrl) return Promise.resolve(null);
  return yedek.al(win.webContents, baseUrl);
}

// ── İzinler: yalnız uygulamanın kendi kökeni; mikrofon (yalnız ses — akort aleti için), panoya yazma ve tam ekran.
// Kamera, konum, bildirim, MIDI, ekran paylaşımı… ve başka kökenlerin (Songsterr dahil) tüm istekleri reddedilir.
const IZINLI = new Set(["media", "clipboard-sanitized-write", "fullscreen"]);
function kokenGuvenli(u) {
  try {
    return new URL(u).origin;
  } catch {
    return null;
  }
}
function izinleriKur() {
  const uygulamaKokeni = () => (baseUrl ? kokenGuvenli(baseUrl) : null);
  const varsayilan = session.defaultSession;
  varsayilan.setPermissionRequestHandler((wc, izin, cevap, ayrinti) => {
    const kok = uygulamaKokeni();
    const isteyen = kokenGuvenli((ayrinti && (ayrinti.securityOrigin || ayrinti.requestingUrl)) || (wc && wc.getURL()));
    let ok = Boolean(kok) && isteyen === kok && IZINLI.has(izin);
    if (ok && izin === "media") {
      const turler = (ayrinti && ayrinti.mediaTypes) || [];
      ok = turler.length > 0 && turler.every((t) => t === "audio");
    }
    cevap(ok);
  });
  varsayilan.setPermissionCheckHandler((_wc, izin, isteyenKoken, ayrinti) => {
    const kok = uygulamaKokeni();
    if (!kok || !IZINLI.has(izin)) return false;
    if (kokenGuvenli(isteyenKoken) !== kok) return false;
    if (ayrinti && ayrinti.embeddingOrigin && kokenGuvenli(ayrinti.embeddingOrigin) !== kok) return false;
    if (izin === "media" && ayrinti && ayrinti.mediaType === "video") return false;
    return true;
  });
  // Şarkı Kütüphanesi (Songsterr) kendi oturum bölümünde: hiçbir izin verilmez
  const songsterr = session.fromPartition(sarkiKutuphanesi.BOLUM);
  songsterr.setPermissionRequestHandler((_wc, _izin, cevap) => cevap(false));
  songsterr.setPermissionCheckHandler(() => false);
}

/** Ana pencereyi öne getirir; kapatılmışsa (küçük metronom açıkken) yeniden açar */
function anaPencereyiAc() {
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  } else if (baseUrl) {
    createWindow(true);
  }
}

app.setName(APP_NAME);
if (process.platform === "win32") app.setAppUserModelId("com.guitarflex.app");

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", anaPencereyiAc);
  app.whenReady().then(() => {
    izinleriKur();
    temaOku();
    metronomMini.kur({ adres: () => baseUrl, anaPencereyiAc, ikon: fs.existsSync(ICON) ? ICON : undefined, preload: PRELOAD });
    const sk = sarkiKutuphanesi.kur({ uygulamaAdresi: () => baseUrl, anaPencere: () => win, ikon: fs.existsSync(ICON) ? ICON : undefined });
    sarkiAc = sk.ac;
    sarkiPenceresi = sk.pencere;
    ipcMain.on("tema-degisti", (e, t) => {
      if (e.senderFrame && uygulamaAdresiMi(e.senderFrame.url)) temaUygula(String(t), "sayfa");
    });
    return createWindow();
  });
  app.on("before-quit", (e) => {
    // Çıkıştan önce son bir yedek (en fazla birkaç saniye); bitince çıkış yeniden istenir
    if (!cikisYedegiAlindi && win && !win.isDestroyed() && uygulamaAdresiMi(win.webContents.getURL())) {
      e.preventDefault();
      cikisYedegiAlindi = true;
      yedekAl().finally(() => app.quit());
      return;
    }
    cikisYedegiAlindi = true;
    app.isQuitting = true;
    if (yedekZamanlayici) clearInterval(yedekZamanlayici);
    stopServer();
  });
  app.on("window-all-closed", () => app.quit());
  process.on("exit", stopServer);
}
