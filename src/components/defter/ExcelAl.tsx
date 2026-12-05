"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { FileSpreadsheet, RotateCcw, X } from "lucide-react";
import { ARSIV_BOLUMLERI, ARSIV_BOLUMU_ADI, defterIsle, defterOku, sarkilariIsle, useDefter, type ArsivBolumu, type DefterVeri } from "@/lib/defter";
import { izgaradanBloklar, xlsxOku, yapistirmaOku, type ExcelBlogu, type Izgara } from "@/lib/excel-tablo";
import { excelSarkilari, type SarkiOnerisi } from "@/lib/sarki-arsivi";
import { BOLUM, PartCipi } from "./ArsivParcalari";

/**
 * Excel'den al penceresi: .xlsx dosyası ya da Excel'den kopyalanıp yapıştırılan hücreler. Önizlemede her blok (BİLİNEN,
 * ÖĞRENİLEN, ARŞİV) ve bölümü görünür, bölümü değiştirilebilir. "Ekle" şarkıları arşive işler; pencere açıkken
 * "Geri al" defteri eklemeden önceki haline döndürür. Dosya bu bilgisayardan çıkmaz.
 */
export default function ExcelAl({ oneriler, onKapat, onBitti }: { oneriler: SarkiOnerisi[]; onKapat: () => void; onBitti: (mesaj: string) => void }) {
  const veri = useDefter();
  const [bloklar, setBloklar] = useState<ExcelBlogu[] | null>(null);
  const [kaynak, setKaynak] = useState("");
  const [hata, setHata] = useState("");
  const [sonuc, setSonuc] = useState<{ mesaj: string; once: DefterVeri } | null>(null);
  const kutu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const once = document.activeElement as HTMLElement | null;
    kutu.current?.querySelector<HTMLElement>("[data-excel-dosya]")?.focus();
    return () => once?.focus();
  }, []);

  const tus = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onKapat();
      return;
    }
    if (e.key !== "Tab" || !kutu.current) return;
    const l = [...kutu.current.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")].filter((x) => !x.hasAttribute("disabled") && x.offsetParent !== null);
    if (!l.length) return;
    const [ilk, son] = [l[0], l[l.length - 1]];
    if (e.shiftKey && document.activeElement === ilk) {
      e.preventDefault();
      son.focus();
    } else if (!e.shiftKey && document.activeElement === son) {
      e.preventDefault();
      ilk.focus();
    }
  };

  const oku = (iz: Izgara, ad: string) => {
    const b = izgaradanBloklar(iz, "arsiv");
    setSonuc(null);
    if (!b.length) {
      setBloklar(null);
      setHata("Şarkı bulunamadı. Sütunlar şarkı, grup, part sırasında olmalı (ya da başlıkta ŞARKI, GRUP, PART yazmalı).");
      return;
    }
    setHata("");
    setKaynak(ad);
    setBloklar(b);
  };

  const sarkilar = bloklar ? excelSarkilari(bloklar, veri, oneriler) : [];
  const tekil = new Set(sarkilar.map((s) => s.bilgi.id));
  const zatenVar = [...tekil].filter((id) => veri.kayitlar[id]).length;

  const ekle = () => {
    if (!sarkilar.length) return;
    const once = defterOku();
    defterIsle((v) => sarkilariIsle(v, sarkilar));
    const mesaj = `Excel'den ${tekil.size} şarkı alındı${zatenVar ? ` (${zatenVar} tanesi zaten defterindeydi, güncellendi)` : ""}`;
    setSonuc({ mesaj, once });
    onBitti(mesaj);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 pt-[5vh] backdrop-blur-[6px] sm:px-4" onMouseDown={(e) => e.target === e.currentTarget && onKapat()}>
      <div ref={kutu} role="dialog" aria-modal="true" aria-labelledby="excel-baslik" onKeyDown={tus} className="card flex max-h-[90vh] w-full max-w-[860px] flex-col overflow-hidden !p-0 shadow-[0_24px_80px_rgb(0_0_0/0.35)]" data-excel-penceresi>
        <div className="flex items-start gap-3 border-b border-ink/[0.08] px-4 pb-3 pt-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id="excel-baslik" className="text-xl font-semibold leading-tight">
              Excel&apos;den al
            </h2>
            <p className="mt-1 text-sm text-muted">Şarkı listeni hücre renkleriyle getir. Dosya bu bilgisayardan çıkmaz.</p>
          </div>
          <button type="button" onClick={onKapat} className="btn-secondary size-10 shrink-0 !px-0" aria-label="Kapat" title="Kapat (Esc)">
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {sonuc ? (
            <div className="rounded-2xl bg-[#30d158]/15 p-5" role="status" data-excel-sonuc>
              <p className="text-[17px] font-semibold">{sonuc.mesaj}.</p>
              <p className="mt-1 text-sm text-muted">Bölümleri ve part renklerini tabloda düzeltebilirsin. Yanlış dosyaysa geri al.</p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 p-5 text-center transition hover:border-accent hover:bg-accent/5 focus-within:border-accent">
                  <FileSpreadsheet size={28} className="text-[#1f7a44]" aria-hidden />
                  <span className="text-[15px] font-semibold">Excel dosyası seç (.xlsx)</span>
                  <span className="text-xs text-muted">İlk sayfa okunur</span>
                  <input
                    type="file"
                    accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="sr-only"
                    data-excel-dosya
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      try {
                        oku(await xlsxOku(await f.arrayBuffer()), f.name);
                      } catch (x) {
                        setBloklar(null);
                        setHata(x instanceof Error && x.message ? x.message : "Dosya okunamadı.");
                      }
                    }}
                  />
                </label>
                <label className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-ink/15 p-4 focus-within:border-accent">
                  <span className="text-[15px] font-semibold">Ya da yapıştır</span>
                  <span className="text-xs text-muted">Excel&apos;de şarkı, grup ve part hücrelerini seç, kopyala (Ctrl+C), buraya yapıştır (Ctrl+V).</span>
                  <textarea
                    rows={3}
                    placeholder="Buraya yapıştır"
                    className="w-full resize-none rounded-xl border border-ink/10 bg-[var(--bg)] px-3 py-2 text-sm placeholder:text-muted"
                    onPaste={(e) => {
                      e.preventDefault();
                      oku(yapistirmaOku(e.clipboardData.getData("text/html"), e.clipboardData.getData("text/plain")), "Yapıştırılan hücreler");
                    }}
                    data-excel-yapistir
                  />
                </label>
              </div>
              {hata && (
                <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad" role="alert">
                  {hata}
                </p>
              )}
              {bloklar && (
                <div className="space-y-4" data-excel-onizleme>
                  <p className="text-sm text-muted">
                    <b className="text-text">{kaynak}</b>: {tekil.size} şarkı{zatenVar ? `, ${zatenVar} tanesi defterinde var (bölümü ve partları güncellenir)` : ""}. Aynı şarkı iki kez yazılmışsa birleşir; part yazılmamış boyalı satır
                    &ldquo;Tamamı&rdquo; olur.
                  </p>
                  {bloklar.map((b, n) => (
                    <section key={n} className="rounded-2xl border border-ink/[0.08]" aria-label={`${b.ad ?? "Blok"}: ${b.sarkilar.length} şarkı`}>
                      <div className="flex flex-wrap items-center gap-2 border-b border-ink/[0.06] px-4 py-2.5" style={{ boxShadow: `inset 4px 0 0 ${BOLUM[b.bolum].renk}` }}>
                        <span className="font-semibold">{b.ad ?? "Satırlar"}</span>
                        <span className="text-sm tabular-nums text-muted">{b.sarkilar.length} şarkı →</span>
                        <select
                          value={b.bolum}
                          onChange={(e) => setBloklar(bloklar.map((x, i) => (i === n ? { ...x, bolum: e.target.value as ArsivBolumu } : x)))}
                          className="h-8 rounded-full border border-ink/10 bg-ink/[0.04] px-3 text-sm font-semibold"
                          aria-label={`${b.ad ?? "Satırlar"}: hangi bölüme`}
                          data-excel-bolum={n}
                        >
                          {ARSIV_BOLUMLERI.map((x) => (
                            <option key={x} value={x}>
                              {ARSIV_BOLUMU_ADI[x]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <ul className="divide-y divide-ink/[0.05] text-sm">
                        {b.sarkilar.slice(0, 6).map((s, i) => (
                          <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                            <span className="min-w-0 font-semibold">{s.baslik}</span>
                            <span className="text-muted">{s.sanatci || "—"}</span>
                            <span className="flex flex-wrap gap-1">
                              {s.partlar.map((p) => (
                                <PartCipi key={p.ad} ad={p.ad} durum={p.durum} kucuk />
                              ))}
                            </span>
                          </li>
                        ))}
                        {b.sarkilar.length > 6 && <li className="px-4 py-2 text-muted">ve {b.sarkilar.length - 6} şarkı daha</li>}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-ink/[0.08] px-4 py-3 sm:px-6">
          {sonuc ? (
            <>
              <button
                type="button"
                onClick={() => {
                  defterIsle(() => sonuc.once, { sessiz: true });
                  onBitti("Excel'den alma geri alındı");
                  setSonuc(null);
                }}
                className="btn-secondary h-10 px-4 text-sm"
                data-excel-geri
              >
                <RotateCcw size={14} aria-hidden /> Geri al
              </button>
              <button type="button" onClick={onKapat} className="btn-primary h-10 px-6 text-sm">
                Tamam
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onKapat} className="btn-secondary h-10 px-4 text-sm">
                Vazgeç
              </button>
              <button type="button" onClick={ekle} disabled={!sarkilar.length} className="btn-primary h-10 px-6 text-sm disabled:opacity-50" data-excel-ekle>
                {sarkilar.length ? `${tekil.size} şarkıyı ekle` : "Ekle"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
