"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Menu as MenuIcon, Search, User, X } from "lucide-react";
import { SITE } from "@/config/site";
import UygulamaSimgesi from "./site/UygulamaSimgesi";
import SongsterrBag from "./SongsterrBag";
import Arama from "./Arama";
import { menuleriKur, sayfaYolu } from "@/lib/menu-tabani";
import type { AltBaslik, Bag, Menu, MenuIcerigi } from "@/lib/menu-tipleri";

/** Şu anki sayfaya en uygun alt başlık: kendisi ya da öğelerinden biri (ya da onun alt sayfası) bu sayfaysa o, değilse ilki */
function varsayilanAlt(m: Menu, p: string): string {
  const tam = m.altlar.find((a) => !a.href.includes("#") && sayfaYolu(a.href) === p);
  const oge = m.altlar.find((a) => a.items.some((b) => sayfaYolu(b.href) === p || (sayfaYolu(b.href) !== "/" && p.startsWith(sayfaYolu(b.href) + "/"))));
  return (tam ?? oge ?? m.altlar[0]).id;
}

// Alt başlık sekmesi: panelin üstünde yan yana (05.12.2026, Arda: "sol tarafta çıkan başlıklar da yatay olsun");
// seçili olanın altında beyaz çizgi
const SEKME =
  "group/alt relative flex items-center gap-2.5 rounded-md px-3 pb-3 pt-2 font-[family-name:var(--font-display)] text-[17px] font-semibold leading-[1.2] tracking-[0.009em] transition hover:text-white after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:content-['']";
const KUCUK_BAG = "rounded text-[12px] font-semibold leading-[1.34] text-[#e8e8ed] transition hover:text-white hover:underline hover:underline-offset-2";
// Öğe bağlantısı en az 24 px yüksek (WCAG 2.5.8): 14 px yazı × 1,3 + 2 × 3 px
const OGE_BAG = "inline-block rounded py-[3px] text-[14px] font-semibold leading-[1.3] text-white transition hover:underline hover:underline-offset-2";
const SOLUK = "text-[12px] font-medium leading-4 text-[#aeaeb2]";
/** Uzun listede panelde görünen en çok öğe; tümü alt başlığın sayfasında ("Tümü (n)") */
const EN_COK = 12;

/** Menüdeki tek bağlantı: Songsterr bağlantısı uygulama içi pencerede açılır */
function MenuBag({ b, className, children }: { b: Bag; className: string; children?: React.ReactNode }) {
  const ic = children ?? b.label;
  return b.songsterr ? (
    <SongsterrBag q={b.href} className={`${className} inline-flex items-center gap-1`}>
      {ic} <ExternalLink size={11} aria-hidden className="opacity-70" />
    </SongsterrBag>
  ) : (
    <Link href={b.href} className={className}>
      {ic}
    </Link>
  );
}

/**
 * Sekmelerin altı: seçili alt başlığın öğeleri, yalnız adı ve kısa bilgisi (05.12.2026, Arda: "menü çok ayrıntılı olmuş" →
 * ara yol). Öğenin bölümleri, dersleri ve eşlikleri kendi sayfasında ve aramada. Öğeler dört sütunda satır satır, soldan
 * sağa sıralı (Arda: "sıralama dikine değil yatay olsun").
 */
function AltIcerik({ a }: { a: AltBaslik }) {
  if (!a.items.length)
    return (
      <div className="max-w-md">
        <p className="text-[15px] leading-6 text-[#d1d1d6]">{a.aciklama}</p>
        <Link href={a.href} className={`${KUCUK_BAG} mt-3 inline-flex items-center gap-1 py-[3px] !text-[14px]`}>
          {a.baslik} sayfasını aç <ChevronRight size={12} aria-hidden />
        </Link>
      </div>
    );
  const gorunen = a.items.slice(0, EN_COK);
  return (
    <div>
      {a.aciklama && <p className="mb-4 max-w-[46rem] text-[14px] leading-5 text-[#aeaeb2]">{a.aciklama}</p>}
      <ul className="grid grid-cols-4 gap-x-10 gap-y-3">
        {gorunen.map((b) => (
          <li key={b.href + b.label} className="min-w-0">
            <MenuBag b={b} className={OGE_BAG} />
            {b.not && <span className={`${SOLUK} block`}>{b.not}</span>}
          </li>
        ))}
      </ul>
      {a.items.length > gorunen.length && (
        <Link href={a.href} className={`${KUCUK_BAG} mt-4 inline-flex items-center gap-1 py-[3px] !text-[14px]`} data-tumu>
          Tümü ({a.items.length}) <ChevronRight size={12} aria-hidden />
        </Link>
      )}
    </div>
  );
}

export default function SiteHeader({ icerik }: { icerik?: MenuIcerigi }) {
  const pathname = usePathname();
  const MENULER = useMemo(() => menuleriKur(icerik), [icerik]);
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [aktifAlt, setAktifAlt] = useState<string | null>(null);
  const [mobil, setMobil] = useState(false);
  const [arama, setArama] = useState(false);
  const tetik = useRef<Record<string, HTMLAnchorElement | null>>({});
  const panel = useRef<Record<string, HTMLDivElement | null>>({});
  const zaman = useRef<ReturnType<typeof setTimeout> | null>(null);
  const altZaman = useRef<ReturnType<typeof setTimeout> | null>(null);

  const temizle = () => {
    if (zaman.current) clearTimeout(zaman.current);
    zaman.current = null;
  };
  const altTemizle = () => {
    if (altZaman.current) clearTimeout(altZaman.current);
    altZaman.current = null;
  };
  /** Menüyü aç: alt başlık bu sayfaya uyan (yoksa ilk) olur */
  const ac = (id: string | null) => {
    altTemizle();
    setOpen(id);
    const m = MENULER.find((x) => x.id === id);
    setAktifAlt(m ? varsayilanAlt(m, pathname) : null);
  };

  // Esc: menüyü kapat, odağı üst bağlantıya geri ver
  useEffect(() => {
    if (!open && !mobil) return;
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMobil(false);
      if (open) tetik.current[open]?.focus();
      setOpen(null);
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [open, mobil]);

  // Arama: Ctrl/⌘+K her yerde, "/" yazı alanı dışında
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const yazi = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(null);
        setArama((v) => !v);
      } else if (e.key === "/" && !yazi && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(null);
        setArama(true);
      }
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, []);

  useEffect(
    () => () => {
      temizle();
      altTemizle();
    },
    [],
  );

  /**
   * Panelde ok tuşları. Sekmelerde (alt başlıklar) ←/→ sekmeler arasında, ↓ içeriğe, ↑ ana başlık bağlantısına ya da üst
   * bağlantıya. İçerikte ←/→ önceki/sonraki öğe (satır satır), ↓/↑ alttaki/üstteki öğe; en üst satırda ↑ seçili sekmeye.
   */
  const panelTus = (id: string, e: ReactKeyboardEvent) => {
    const kok = panel.current[id];
    const odak = document.activeElement as HTMLAnchorElement | null;
    if (!kok || !odak || !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const git = (el?: HTMLElement | null) => {
      e.preventDefault();
      el?.focus();
    };
    const hub = kok.querySelector<HTMLAnchorElement>("a[data-ana-baslik]");
    const sekmeler = [...kok.querySelectorAll<HTMLAnchorElement>("a[data-alt-baslik]")];
    const secili = kok.querySelector<HTMLAnchorElement>("a[data-aktif]") ?? sekmeler[0];
    const icerik = [...kok.querySelectorAll<HTMLAnchorElement>("[data-alt-icerik] a[href]")];
    if (odak === hub) {
      if (e.key === "ArrowDown") git(secili);
      else if (e.key === "ArrowUp") git(tetik.current[id]);
      return;
    }
    const s = sekmeler.indexOf(odak);
    if (s >= 0) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") git(sekmeler[Math.min(sekmeler.length - 1, Math.max(0, s + (e.key === "ArrowRight" ? 1 : -1)))]);
      else if (e.key === "Home" || e.key === "End") git(e.key === "Home" ? sekmeler[0] : sekmeler[sekmeler.length - 1]);
      else if (e.key === "ArrowDown") git(icerik[0] ?? odak);
      else git(hub ?? tetik.current[id]);
      return;
    }
    const i = icerik.indexOf(odak);
    if (i < 0) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") return git(icerik[Math.min(icerik.length - 1, Math.max(0, i + (e.key === "ArrowRight" ? 1 : -1)))]);
    if (e.key === "Home" || e.key === "End") return git(e.key === "Home" ? icerik[0] : icerik[icerik.length - 1]);
    // ↓/↑: bir alt (üst) satırda, sütunu en yakın öğe
    const r = odak.getBoundingClientRect();
    const asagi = e.key === "ArrowDown";
    const ust = (l: HTMLElement) => l.getBoundingClientRect().top;
    const adaylar = icerik.filter((l) => (asagi ? ust(l) > r.bottom - 2 : l.getBoundingClientRect().bottom < r.top + 2));
    if (!adaylar.length) return git(asagi ? odak : secili);
    const satir = asagi ? Math.min(...adaylar.map(ust)) : Math.max(...adaylar.map(ust));
    const uzak = (l: HTMLElement) => Math.abs(l.getBoundingClientRect().left - r.left);
    git(adaylar.filter((l) => Math.abs(ust(l) - satir) < 4).reduce((a, b) => (uzak(b) < uzak(a) ? b : a)));
  };

  /** Üst bağlantılarda: ↓ menüyü açar ve ilk alt başlığa geçer; ←/→ üst öğeler arasında gezer */
  const ustTus = (i: number, e: ReactKeyboardEvent) => {
    const m = MENULER[i];
    if (e.key === "ArrowDown") {
      e.preventDefault();
      ac(m.id);
      requestAnimationFrame(() => panel.current[m.id]?.querySelector<HTMLAnchorElement>("[data-aktif]")?.focus());
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const j = (i + (e.key === "ArrowRight" ? 1 : MENULER.length - 1)) % MENULER.length;
      tetik.current[MENULER[j].id]?.focus();
      if (open) ac(MENULER[j].id);
    }
  };

  const acikMenu = MENULER.find((m) => m.id === open);
  const ikonBtn = "flex size-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/[0.08] hover:text-white";

  return (
    <>
      <header
        // Açık mega menüde çubuk bulanıklığı kaldırılır (sabit konumlu panel çubuğa göre değil, pencereye göre yerleşsin);
        // arkadaki sayfayı perde bulanıklaştırır.
        className={`uzay-kapsam sticky top-0 z-40 ${acikMenu ? "bg-[var(--gnav)]" : "gnav"}`}
        onMouseLeave={() => {
          temizle();
          altTemizle();
          zaman.current = setTimeout(() => setOpen(null), 220);
        }}
        onMouseEnter={temizle}
        onBlur={(e) => {
          // Odak açık menünün (üst bağlantı + panel) dışına çıkınca menüyü kapat
          const hedef = e.relatedTarget as HTMLElement | null;
          if (open && hedef?.closest("[data-menu]")?.getAttribute("data-menu") !== open) setOpen(null);
        }}
      >
        <nav aria-label="Ana gezinme" className="mx-auto flex h-12 max-w-[1024px] items-center gap-1 px-4">
          <button type="button" onClick={() => router.back()} className={ikonBtn} title="Önceki sayfa" aria-label="Önceki sayfa">
            <ChevronLeft size={18} />
          </button>
          <Link
            href="/"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-[14px] font-semibold tracking-[-0.01em] text-white/90 transition hover:text-white"
            aria-label={`${SITE.name} ana sayfa`}
            aria-current={pathname === "/" ? "page" : undefined}
            onMouseEnter={() => open && setOpen(null)}
          >
            {/* Çerçevesiz logo: kutu ya da köşe yok; çizimin zemini kenarlarda şeffaflaşıp çubuğa karışır */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SITE.logo} alt="" width={34} height={34} className="-my-2 -ml-1 size-[34px]" />
            <span className="hidden sm:inline">{SITE.name}</span>
          </Link>

          {/* Masaüstü: çubuk boyunca eşit aralıklı kısa bağlantılar (apple.com gibi) */}
          <ul className="mx-8 hidden flex-1 items-center justify-between lg:flex">
            {MENULER.map((m, i) => {
              const aktif = m.active(pathname);
              const acik = open === m.id;
              const alt = acik ? (m.altlar.find((a) => a.id === aktifAlt) ?? m.altlar[0]) : null;
              // Ana başlık bağlantısı, bir alt başlık aynı sayfayı açıyorsa tekrar edilmez (Bugün › Bugünkü plan)
              const hubAyri = !m.altlar.some((a) => a.href === m.href);
              return (
                <li key={m.id} data-menu={m.id} className="relative flex items-center">
                  <Link
                    ref={(el) => {
                      tetik.current[m.id] = el;
                    }}
                    href={m.href}
                    onMouseEnter={() => {
                      temizle();
                      // İlk açılışta kısa gecikme: imleç çubuğun üstünden geçerken menü açılıp kapanmasın
                      if (open) {
                        if (open !== m.id) ac(m.id);
                      } else zaman.current = setTimeout(() => ac(m.id), 180);
                    }}
                    onClick={() => setOpen(null)}
                    onKeyDown={(e) => ustTus(i, e)}
                    aria-current={aktif ? "page" : undefined}
                    className={`rounded-md px-2 py-1.5 text-[12px] tracking-[-0.01em] transition ${acik || aktif ? "text-white" : "text-white/80 hover:text-white"} ${aktif ? "font-semibold" : ""}`}
                  >
                    {m.label}
                  </Link>
                  {/* Klavye için menü düğmesi: odaklanınca görünür (apple.com'daki gibi) */}
                  <button
                    type="button"
                    aria-expanded={acik}
                    aria-controls={`mega-${m.id}`}
                    aria-label={`${m.label} menüsü`}
                    onClick={() => {
                      const yeni = !acik;
                      ac(yeni ? m.id : null);
                      if (yeni) requestAnimationFrame(() => panel.current[m.id]?.querySelector<HTMLAnchorElement>("[data-aktif]")?.focus());
                    }}
                    className="-ml-1.5 flex size-5 items-center justify-center rounded text-white/80 opacity-0 focus-visible:opacity-100"
                  >
                    <ChevronDown size={12} className={`transition ${acik ? "rotate-180" : ""}`} />
                  </button>
                  {acik && alt && (
                    <div
                      id={`mega-${m.id}`}
                      ref={(el) => {
                        panel.current[m.id] = el;
                      }}
                      onKeyDown={(e) => panelTus(m.id, e)}
                      onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(null)}
                      className="mega gnav fixed inset-x-0 top-12 z-40 max-h-[calc(100dvh-3rem)] overflow-y-auto"
                    >
                      <div className="mx-auto max-w-[1280px] px-8 pb-14 pt-7">
                        <div data-bolme="sekmeler" className="border-b border-white/10">
                          {hubAyri ? (
                            <Link href={m.href} className="mb-2 inline-flex items-center gap-1 rounded py-1 text-[12px] leading-4 text-[#aeaeb2] transition hover:text-white" data-ana-baslik>
                              {m.label} <ChevronRight size={11} aria-hidden />
                            </Link>
                          ) : (
                            <p className="mb-2 py-1 text-[12px] leading-4 text-[#aeaeb2]">{m.label}</p>
                          )}
                          <ul className="-mx-3 flex flex-wrap items-end gap-x-2">
                            {m.altlar.map((a) => {
                              const secili = a.id === alt.id;
                              return (
                                <li key={a.id}>
                                  <Link
                                    href={a.href}
                                    data-alt-baslik={a.id}
                                    data-aktif={secili ? "" : undefined}
                                    aria-describedby={secili ? `mega-${m.id}-icerik` : undefined}
                                    onMouseEnter={() => {
                                      altTemizle();
                                      // İmleç sekmelerin üstünden geçerken araya giren alt başlık hemen açılmasın
                                      if (!secili) altZaman.current = setTimeout(() => setAktifAlt(a.id), 140);
                                    }}
                                    onMouseLeave={altTemizle}
                                    onFocus={() => setAktifAlt(a.id)}
                                    className={`${SEKME} ${secili ? "text-white after:bg-white" : "text-[#e8e8ed]/60 after:bg-transparent"}`}
                                  >
                                    <UygulamaSimgesi simge={a.simge} boyut={24} className={`shrink-0 transition ${secili ? "" : "opacity-75 group-hover/alt:opacity-100"}`} />
                                    <span className="whitespace-nowrap">{a.baslik}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                        <div data-bolme="icerik" id={`mega-${m.id}-icerik`} data-alt-icerik={alt.id} key={alt.id} className="mega-icerik mt-6 min-w-0">
                          <AltIcerik a={alt} />
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0">
            <button
              type="button"
              onClick={() => {
                setOpen(null);
                setArama(true);
              }}
              className={ikonBtn}
              title="Ara (Ctrl+K)"
              aria-label="Ara"
              aria-keyshortcuts="Control+K Meta+K /"
              data-arama-ac
              onMouseEnter={() => open && setOpen(null)}
            >
              <Search size={16} />
            </button>
            <Link
              href="/profil"
              className={`${ikonBtn} ${pathname.startsWith("/profil") ? "!text-white" : ""}`}
              title="Profil"
              aria-label="Profil"
              onMouseEnter={() => open && setOpen(null)}
            >
              <User size={17} />
            </Link>
            <button
              type="button"
              onClick={() => setMobil((v) => !v)}
              className={`${ikonBtn} lg:hidden`}
              aria-expanded={mobil}
              aria-controls="mobil-menu"
              aria-label={mobil ? "Menüyü kapat" : "Menüyü aç"}
              title="Menü"
            >
              {mobil ? <X size={18} /> : <MenuIcon size={18} />}
            </button>
          </div>
        </nav>

        {/* Mobil menü: akordeon (ana başlık › alt başlık › öğeler); daha derin içerik sayfalarda ve aramada */}
        {mobil && (
          <div
            id="mobil-menu"
            className="max-h-[calc(100dvh-3rem)] overflow-y-auto border-t border-white/10 bg-[#081430] px-6 pb-8 pt-2 lg:hidden"
            onClick={(e) => (e.target as HTMLElement).closest("a") && setMobil(false)}
          >
            <div className="mx-auto max-w-xl divide-y divide-white/10">
              {MENULER.map((m) => (
                <details key={m.id} className="group py-1" open={m.active(pathname) || undefined} data-mobil-menu={m.id}>
                  <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[22px] font-semibold tracking-tight text-white [&::-webkit-details-marker]:hidden">
                    {m.label}
                    <ChevronDown size={20} aria-hidden className="text-white/60 transition group-open:rotate-180" />
                  </summary>
                  <div className="space-y-1 pb-4">
                    {!m.altlar.some((a) => a.href === m.href) && (
                      <Link href={m.href} className="block py-3 text-[14px] font-medium leading-5 text-white/65">
                        {m.label} sayfası ›
                      </Link>
                    )}
                    {m.altlar.map((a) =>
                      a.items.length ? (
                        <details key={a.id} className="group/alt">
                          <summary className="flex cursor-pointer list-none items-center gap-3 py-2 text-white [&::-webkit-details-marker]:hidden">
                            <UygulamaSimgesi simge={a.simge} boyut={32} />
                            <span className="flex-1 text-[17px] font-semibold">{a.baslik}</span>
                            <ChevronDown size={18} aria-hidden className="text-white/60 transition group-open/alt:rotate-180" />
                          </summary>
                          <div className="mb-2 ml-[14px] flex flex-col border-l border-white/10 pl-[26px]">
                            <Link href={a.href} className="py-3 text-[15px] font-semibold leading-5 text-white">
                              {a.baslik} ›
                            </Link>
                            {a.items.slice(0, EN_COK).map((b) => (
                              <MenuBag key={b.href + b.label} b={b} className="py-3 text-[15px] font-medium leading-5 text-white/80">
                                {b.label}
                                {b.not && <span className="ml-1.5 text-[13px] text-white/55">{b.not}</span>}
                              </MenuBag>
                            ))}
                            {a.items.length > EN_COK && (
                              <Link href={a.href} className="py-3 text-[15px] font-semibold leading-5 text-white/80">
                                Tümü ({a.items.length}) ›
                              </Link>
                            )}
                          </div>
                        </details>
                      ) : (
                        <Link key={a.id} href={a.href} className="flex items-center gap-3 py-2 text-[17px] font-semibold text-white">
                          <UygulamaSimgesi simge={a.simge} boyut={32} /> {a.baslik}
                        </Link>
                      ),
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        )}
      </header>
      {/* Mega menü açıkken sayfa bulanıklaşır ve hafifçe kararır (çubuğun arkası da: çubuk o sırada kendisi bulanıklaştırmaz) */}
      {acikMenu && <div aria-hidden className="mega-perde fixed inset-0 z-30 hidden bg-black/25 backdrop-blur-[20px] lg:block" onMouseEnter={() => setOpen(null)} />}
      <Arama acik={arama} kapat={() => setArama(false)} />
    </>
  );
}
