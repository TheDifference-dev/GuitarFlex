"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CornerDownLeft, ExternalLink, Search, X } from "lucide-react";
import { ara, eslesmeAraligi, hazirla, type AramaOgesi, type Hazir } from "@/lib/arama";
import { sarkiKutuphanesiAc, songsterrAdresi } from "@/lib/songsterr";

// Dizin oturumda bir kez alınır (ilk açılışta); hata olursa sonraki açılışta yeniden denenir.
let dizinSozu: Promise<Hazir[]> | null = null;
function dizinGetir(): Promise<Hazir[]> {
  dizinSozu ??= fetch("/api/arama")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<AramaOgesi[]>;
    })
    .then(hazirla)
    .catch((e) => {
      dizinSozu = null;
      throw e;
    });
  return dizinSozu;
}

/** Sorgu boşken: son açılanlar ve hızlı erişim */
const HIZLI: AramaOgesi[] = [
  { t: "Bugün", a: "günün dört adımı", h: "/rutin", k: "Sayfa" },
  { t: "Seviye Yolu", a: "L1–L5 ders sırası", h: "/seviye", k: "Sayfa" },
  { t: "Tüm Kurslar", h: "/kurslar", k: "Sayfa" },
  { t: "Müzik Teorisi", a: "kitaplar, pratik, teori dersleri", h: "/teori", k: "Sayfa" },
  { t: "Şarkı Kütüphanesi", a: "Songsterr", h: "/sarki-kutuphanesi", k: "Sayfa" },
  { t: "Çalışma Defteri", h: "/defter", k: "Sayfa" },
  { t: "Metronom", h: "/araclar", k: "Sayfa" },
];

const SON = "gf-arama-son";
function sonlariOku(): AramaOgesi[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SON) ?? "[]");
    return Array.isArray(v) ? (v as AramaOgesi[]).filter((o) => o && typeof o.h === "string" && typeof o.t === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}
function sonaEkle(o: AramaOgesi) {
  try {
    const yeni = [{ t: o.t, a: o.a, h: o.h, k: o.k, s: o.s }, ...sonlariOku().filter((x) => x.h !== o.h)].slice(0, 5);
    localStorage.setItem(SON, JSON.stringify(yeni));
  } catch {
    // Saklanamazsa son aramalar listesi boş kalır
  }
}

/**
 * Genel arama (04.12.2026, Arda: "aradığını bulması kolay olsun"): Ctrl/⌘+K, "/" ya da üst çubuktaki büyüteç.
 * Her ders, bölüm, teori dersi, yol adımı, eşlik, parça ve şarkı tek kutuda; Türkçe harf duyarsız ("isinma" = "Isınma").
 * Bulunamayan şarkı Songsterr'de aranır.
 */
export default function Arama({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  return acik ? <AramaPenceresi kapat={kapat} /> : null;
}

function AramaPenceresi({ kapat }: { kapat: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [dizin, setDizin] = useState<Hazir[] | null>(null);
  const [hata, setHata] = useState(false);
  const [sec, setSec] = useState(0);
  const [sonlar] = useState(sonlariOku);
  const girdi = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const id = useId();

  useEffect(() => {
    const onceki = document.activeElement as HTMLElement | null;
    girdi.current?.focus();
    let iptal = false;
    dizinGetir()
      .then((d) => !iptal && setDizin(d))
      .catch(() => !iptal && setHata(true));
    const eski = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      iptal = true;
      document.body.style.overflow = eski;
      onceki?.focus?.();
    };
  }, []);

  const dolu = q.trim().length > 0;
  const sonuclar: AramaOgesi[] = useMemo(() => {
    if (!dolu) return [...sonlar, ...HIZLI.filter((h) => !sonlar.some((s) => s.h === h.h))];
    const bulunan: AramaOgesi[] = dizin ? ara(dizin, q) : [];
    // Son seçenek her zaman: şarkıyı Songsterr'de ara
    return [...bulunan, { t: `“${q.trim()}” Songsterr'de ara`, a: "Şarkı Kütüphanesi", h: q.trim(), k: "Şarkı", s: 1 }];
  }, [dolu, q, dizin, sonlar]);
  const secili = Math.min(sec, sonuclar.length - 1);

  useEffect(() => {
    liste.current?.querySelector(`[data-sira="${secili}"]`)?.scrollIntoView({ block: "nearest" });
  }, [secili]);

  const git = (o: AramaOgesi) => {
    sonaEkle(o);
    kapat();
    if (o.s) {
      if (!sarkiKutuphanesiAc(o.h)) window.open(songsterrAdresi(o.h), "_blank", "noopener,noreferrer");
    } else router.push(o.h);
  };

  const tus = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = sonuclar.length;
      setSec((secili + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (sonuclar[secili]) git(sonuclar[secili]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      kapat();
    } else if (e.key === "Tab") {
      // Pencerede tek odak: arama kutusu (sonuçlar oklarla seçilir)
      e.preventDefault();
      girdi.current?.focus();
    }
  };

  const bulunanSayi = dolu ? sonuclar.length - 1 : 0;

  return (
    <div
      className="arama-perde fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[9vh] backdrop-blur-[6px]"
      onMouseDown={(e) => e.target === e.currentTarget && kapat()}
    >
      <div role="dialog" aria-modal="true" aria-label="Ara" onKeyDown={tus} className="arama-pencere card flex max-h-[78vh] w-full max-w-[680px] flex-col overflow-hidden shadow-[0_24px_80px_rgb(0_0_0/0.35)]" data-arama>
        <div className="flex items-center gap-3 border-b border-ink/[0.08] px-4">
          <Search size={19} className="shrink-0 text-muted" aria-hidden />
          <input
            ref={girdi}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-liste`}
            aria-activedescendant={sonuclar.length ? `${id}-${secili}` : undefined}
            aria-autocomplete="list"
            aria-label="Ara: ders, teori, egzersiz, şarkı"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSec(0);
            }}
            placeholder="Ders, teori, egzersiz, şarkı ara…"
            className="h-14 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
            autoComplete="off"
            spellCheck={false}
            data-arama-girdi
          />
          <button type="button" onClick={kapat} className="flex size-8 items-center justify-center rounded-full text-muted transition hover:bg-ink/[0.06] hover:text-text" aria-label="Aramayı kapat">
            <X size={17} />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto p-2">
          <p className="px-3 pb-1.5 pt-1.5 text-[12px] font-semibold text-muted" aria-live="polite">
            {!dolu
              ? sonlar.length
                ? "Son açtıkların ve hızlı erişim"
                : "Hızlı erişim · ders, egzersiz, armoni, teori ya da şarkı adı yaz"
              : hata
                ? "Arama dizini okunamadı; menüden ve sayfalardan ulaşabilirsin."
                : !dizin
                  ? "Dizin yükleniyor…"
                  : bulunanSayi
                    ? `${bulunanSayi}${bulunanSayi >= 40 ? "+" : ""} sonuç`
                    : `“${q.trim()}” için sonuç yok. Yazımı kontrol et ya da şarkıyı Songsterr'de ara.`}
          </p>
          <ul id={`${id}-liste`} role="listbox" ref={liste} aria-label="Sonuçlar">
            {sonuclar.map((o, i) => {
              const aktif = i === secili;
              return (
                <li
                  key={`${o.h}|${o.t}`}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={aktif}
                  data-sira={i}
                  data-arama-sonucu
                  onMouseMove={() => i !== secili && setSec(i)}
                  onClick={() => git(o)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${aktif ? "bg-ink/[0.07]" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-text">
                      <Vurgu metin={o.t} q={q} />
                    </span>
                    {o.a && <span className="block truncate text-[13px] text-muted">{o.a}</span>}
                  </span>
                  <span className="shrink-0 rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-semibold text-muted">{o.k}</span>
                  {o.s ? <ExternalLink size={14} className="shrink-0 text-muted" aria-label="Songsterr'de açılır" /> : null}
                  <CornerDownLeft size={14} className={`shrink-0 text-muted ${aktif ? "" : "invisible"}`} aria-hidden />
                </li>
              );
            })}
          </ul>
        </div>

        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/[0.08] px-4 py-2 text-[12px] text-muted">
          <span>
            <Tus>↑</Tus> <Tus>↓</Tus> seç
          </span>
          <span>
            <Tus>Enter</Tus> aç
          </span>
          <span>
            <Tus>Esc</Tus> kapat
          </span>
          <span className="ml-auto">
            <Tus>Ctrl</Tus> <Tus>K</Tus> ya da <Tus>/</Tus> her sayfada
          </span>
        </p>
      </div>
    </div>
  );
}

function Tus({ children }: { children: string }) {
  return <kbd className="rounded border border-ink/15 bg-ink/[0.04] px-1.5 py-px font-sans text-[11px] font-semibold text-text">{children}</kbd>;
}

/** Adda sorgunun geçtiği yer kalın ve altı çizili */
function Vurgu({ metin, q }: { metin: string; q: string }) {
  const r = eslesmeAraligi(metin, q);
  if (!r) return <>{metin}</>;
  return (
    <>
      {metin.slice(0, r[0])}
      <mark className="bg-transparent text-text underline decoration-[color:var(--link)] decoration-2 underline-offset-[3px]">{metin.slice(r[0], r[1])}</mark>
      {metin.slice(r[1])}
    </>
  );
}
