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

/** Şu anki sayfaya en uygun alt başlık: kendisi ya da öğelerinden/içeriğinden biri bu sayfaysa o, değilse ilki */
function varsayilanAlt(m: Menu, p: string): string {
  const icindeMi = (b: Bag): boolean => sayfaYolu(b.href) === p || (!!b.ic && b.ic.some((g) => g.items.some(icindeMi)));
  const tam = m.altlar.find((a) => !a.href.includes("#") && sayfaYolu(a.href) === p);
  const oge = m.altlar.find((a) => a.items.some((b) => icindeMi(b) || (sayfaYolu(b.href) !== "/" && p.startsWith(sayfaYolu(b.href) + "/"))));
  return (tam ?? oge ?? m.altlar[0]).id;
}

const BUYUK_BAG =
  "group/alt flex items-center gap-3 rounded-md py-1 font-[family-name:var(--font-display)] text-[21px] font-semibold leading-[1.2] tracking-[0.009em] transition hover:text-white";
const KUCUK_BAG = "rounded text-[12px] font-semibold leading-[1.34] text-[#e8e8ed] transition hover:text-white hover:underline hover:underline-offset-2";
const OGE_BAG = "rounded text-[14px] font-semibold leading-[1.3] text-white transition hover:underline hover:underline-offset-2";
const SOLUK = "text-[11px] font-medium text-[#aeaeb2]";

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

/** Panelin sağı: seçili alt başlığın öğeleri ve her öğenin doğrudan içeriği */
function AltIcerik({ a }: { a: AltBaslik }) {
  if (!a.items.length)
    return (
      <div className="max-w-md">
        <p className="text-[15px] leading-6 text-[#d1d1d6]">{a.aciklama}</p>
        <Link href={a.href} className={`${KUCUK_BAG} mt-3 inline-flex items-center gap-1 !text-[14px]`}>
          {a.baslik} sayfasını aç <ChevronRight size={12} aria-hidden />
        </Link>
      </div>
    );
  const icli = a.items.some((b) => b.ic?.length);
  if (!icli) {
    // Düz liste: kısa listeler tek sütun, uzunlar en çok dört sütuna bölünür
    const sutun = Math.min(4, Math.ceil(a.items.length / 9));
    return (
      <div>
        {a.aciklama && <p className="mb-4 max-w-xl text-[13px] leading-5 text-[#aeaeb2]">{a.aciklama}</p>}
        <ul className="gap-x-10" style={{ columnCount: sutun }}>
          {a.items.map((b) => (
            <li key={b.href + b.label} className="mb-2.5 break-inside-avoid">
              <MenuBag b={b} className={`${OGE_BAG} !text-[13px]`} />
              {b.not && <span className={`${SOLUK} block`}>{b.not}</span>}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const n = a.items.length;
  const sutun = n <= 6 ? n : n === 9 ? 3 : 4;
  return (
    <div className="grid gap-x-8 gap-y-7" style={{ gridTemplateColumns: `repeat(${sutun},minmax(0,1fr))` }}>
      {a.items.map((b) => (
        <div key={b.href + b.label} className="min-w-0" data-menu-ogesi>
          <MenuBag b={b} className={OGE_BAG} />
          {b.not && <span className={`${SOLUK} block`}>{b.not}</span>}
          {b.ic?.map((g, i) => (
            <div key={g.baslik ?? i} className="mt-2.5">
              {g.baslik &&
                (g.href ? (
                  <Link href={g.href} className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#aeaeb2] hover:text-white">
                    {g.baslik}
                  </Link>
                ) : (
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#aeaeb2]">{g.baslik}</p>
                ))}
              <ul className="space-y-1">
                {g.items.map((x) => (
                  <li key={x.href + x.label} className="leading-tight">
                    <MenuBag b={x} className={`${KUCUK_BAG} font-medium !text-[#d1d1d6] hover:!text-white`} />
                    {x.not && <span className="ml-1.5 whitespace-nowrap text-[10.5px] text-[#8e8e93]">{x.not}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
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
   * Panelde ok tuşları: ↑/↓ aynı bölmede (solda alt başlıklar, sağda içerik), → sağ bölmeye, ← alt başlığa geçer.
   * Soldaki ilk alt başlıkta ↑ üst bağlantıya döner.
   */
  const panelTus = (id: string, e: ReactKeyboardEvent) => {
    const kok = panel.current[id];
    const odak = document.activeElement as HTMLElement | null;
    if (!kok || !odak) return;
    const bolme = odak.closest<HTMLElement>("[data-bolme]");
    const sol = kok.querySelector<HTMLElement>('[data-bolme="sol"]');
    const sag = kok.querySelector<HTMLElement>('[data-bolme="sag"]');
    const linkler = (el: HTMLElement | null) => [...(el?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])];
    if (e.key === "ArrowRight" && bolme === sol) {
      e.preventDefault();
      linkler(sag)[0]?.focus();
      return;
    }
    if (e.key === "ArrowLeft" && bolme === sag) {
      e.preventDefault();
      sol?.querySelector<HTMLAnchorElement>("[data-aktif]")?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const l = linkler(bolme ?? kok);
    if (!l.length) return;
    e.preventDefault();
    const i = l.indexOf(odak as HTMLAnchorElement);
    const n = e.key === "Home" ? 0 : e.key === "End" ? l.length - 1 : e.key === "ArrowDown" ? Math.min(l.length - 1, i + 1) : i - 1;
    if (n < 0) {
      if (bolme === sol) tetik.current[id]?.focus();
      else l[0]?.focus();
    } else l[n].focus();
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
                      <div className="mx-auto grid max-w-[1280px] gap-12 px-8 pb-16 pt-9" style={{ gridTemplateColumns: "minmax(0,19rem) minmax(0,1fr)" }}>
                        <div data-bolme="sol">
                          {hubAyri ? (
                            <Link href={m.href} className="mb-3 inline-flex items-center gap-1 rounded text-[12px] leading-4 text-[#aeaeb2] transition hover:text-white" data-ana-baslik>
                              {m.label} <ChevronRight size={11} aria-hidden />
                            </Link>
                          ) : (
                            <p className="mb-3 text-[12px] leading-4 text-[#aeaeb2]">{m.label}</p>
                          )}
                          <ul className="space-y-1.5">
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
                                      // Çapraz geçişte araya giren alt başlık hemen açılmasın (imleç sağa giderken)
                                      if (!secili) altZaman.current = setTimeout(() => setAktifAlt(a.id), 140);
                                    }}
                                    onMouseLeave={altTemizle}
                                    onFocus={() => setAktifAlt(a.id)}
                                    className={`${BUYUK_BAG} ${secili ? "text-white" : "text-[#e8e8ed]/60"}`}
                                  >
                                    <UygulamaSimgesi simge={a.simge} boyut={32} className={`shrink-0 transition ${secili ? "" : "opacity-75 group-hover/alt:opacity-100"}`} />
                                    <span className="min-w-0">{a.baslik}</span>
                                    <ChevronRight size={18} aria-hidden className={`ml-auto shrink-0 transition ${secili ? "opacity-80" : "opacity-0"}`} />
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                        <div data-bolme="sag" id={`mega-${m.id}-icerik`} data-alt-icerik={alt.id} key={alt.id} className="mega-icerik min-w-0">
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
                      <Link href={m.href} className="block py-1.5 text-[13px] font-medium text-white/60">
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
                            <Link href={a.href} className="py-1.5 text-[14px] font-semibold text-white">
                              {a.baslik} ›
                            </Link>
                            {a.items.map((b) => (
                              <MenuBag key={b.href + b.label} b={b} className="py-1.5 text-[14px] font-medium text-white/75">
                                {b.label}
                                {b.not && <span className="ml-1.5 text-[12px] text-white/45">{b.not}</span>}
                              </MenuBag>
                            ))}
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
