"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { Check, ExternalLink, Flame, Trophy } from "lucide-react";
import { dersAdresi, type KursAnahat, type KursKarti } from "@/lib/katalog";
import { anahatDersleri, dersBitti, siradakiDers, sonCalisilan } from "@/lib/katalog-ilerleme";
import { gorevler, gunler, seri, type OyunVeri } from "@/lib/oyun";
import { formatDuration, streak, today, totalSeconds, useProgress } from "@/lib/progress";
import { SEVIYE } from "@/content/seviyeler";
import { GUN_ADLARI, GUN_KISA, gunTarihi, haftaOzeti, sureYaz } from "@/lib/defter-cekirdek";
import { seviyeIlerlemesi, useYolum } from "@/lib/yolum";
import { seviyeSimgesi, yerSimgesi, yolSimgesi, type SimgeRengi } from "@/lib/simge";
import SongsterrBag from "@/components/SongsterrBag";
import { defterIsle, kayitAc, songsterrKaydi, useDefter } from "@/lib/defter";
import { gununTeknikleri, useTeknikSecimi } from "@/lib/gunun-teknikleri";
import SimgeIzgarasi, { type IzgaraOgesi } from "./SimgeIzgarasi";
import UygulamaSimgesi from "./UygulamaSimgesi";
import { Eylemler, HapBag, MetinBag } from "./Vitrin";
import BugunPlaniKarti from "./BugunPlaniKarti";
import type { YolSirasi } from "@/lib/seviye";
import type { BugunEsligi, BugunYolu } from "@/lib/bugun-veri";

export type TeoriYolu = { slug: string; href: string; ad: string; etiket: string; not: string };
export type RehberSarki = { adim: number; title: string; artist: string; kind: string; madalya?: string; url: string; renk: SimgeRengi };
type Sayilar = { elektroKurs: number; elektroDers: number; akustikKurs: number; akustikDers: number; eslik: number };

/** Ana sayfa bandının zemini: açık bantlar her temada açık kalır, koyu bantlar her temada koyu (sıra korunur) */
type BantTonu = "beyaz" | "gri" | "uzay" | "siyah";
const hic = () => () => {};

const TON: Record<BantTonu, string> = {
  beyaz: "acik-kapsam bg-[var(--bg)]",
  gri: "acik-kapsam bg-[var(--band)]",
  uzay: "bant-uzaygri",
  siyah: "bant-koyu",
};

/** apple.com bandı: tam genişlik, ortalı kısa büyük başlık, tek cümle, 1–2 bağlantı; altında görsel */
function AnaBant({
  ton,
  baslik,
  alt,
  eylemler,
  children,
  h1 = false,
  className = "",
  id,
}: {
  ton: BantTonu;
  baslik: ReactNode;
  alt?: ReactNode;
  eylemler?: ReactNode;
  children?: ReactNode;
  h1?: boolean;
  className?: string;
  id?: string;
}) {
  const B = h1 ? "h1" : "h2";
  return (
    <section id={id} className={`ana-bant ${TON[ton]} ${className}`}>
      <div className="mx-auto max-w-[980px]">
        <B className="baslik-kahraman text-balance">{baslik}</B>
        {alt && <p className="alt-baslik mx-auto mt-2 max-w-[760px] text-pretty text-muted">{alt}</p>}
        {eylemler && <Eylemler className="mt-6">{eylemler}</Eylemler>}
      </div>
      {children}
    </section>
  );
}

/**
 * Ana sayfa (apple.com düzeni, sade): ince günlük görev şeridi, sonra tam genişlik bantlar sırayla —
 * kapak (Van Gogh tablosu) · bugünkü planın · kurslar (beyaz, her kurs kendi renginde) · Bu haftan (uzay grisi) ·
 * Şarkılar (açık gri: Rehber Şarkılar ve Tüm Kütüphane) · Teori (siyah) · Elektro / Günlük Rutin (akustik arşivde değilse Akustik) /
 * Doğaçlama / Araçlar döşemeleri (beyaz).
 */
export default function AnaSayfa({
  kartlar,
  anahatlar,
  yollar,
  rehber,
  rehberSayisi,
  sayilar,
  sifirdan,
  oyun,
  izgara,
  plan,
}: {
  /** Ana sayfanın ilk kartı "Bugünkü planın" için: Seviye Yolu sırası, kulak/ritim/klavye yolları ve eşlikler */
  plan: { yolSirasi: YolSirasi; yollar: BugunYolu[]; eslikler: BugunEsligi[] };
  izgara: IzgaraOgesi[];
  kartlar: KursKarti[];
  anahatlar: KursAnahat[];
  yollar: TeoriYolu[];
  /** Şarkı Rehberi'nin ilk adımları (önizleme) */
  rehber: RehberSarki[];
  rehberSayisi: number;
  sayilar: Sayilar;
  /** Sıfırdan başlangıç rehberi pakette var mı */
  sifirdan: boolean;
  oyun?: OyunVeri;
}) {
  const p = useProgress();
  const anahat = useMemo(() => new Map(anahatlar.map((a) => [a.slug, a])), [anahatlar]);
  const kart = useMemo(() => new Map(kartlar.map((k) => [k.slug, k])), [kartlar]);

  // Kaldığın yer: son çalışılan ders; bitmişse kursta sıradaki ders
  const devam = useMemo(() => {
    const son = sonCalisilan(p, (slug) => anahat.has(slug));
    if (!son) return null;
    const a = anahat.get(son.slug)!;
    const liste = anahatDersleri(a);
    const simdiki = liste.find((d) => d.id === son.id);
    const hedef = simdiki && !dersBitti(p, a.slug, simdiki) ? simdiki : siradakiDers(p, a, son.id);
    return { a, hedef, k: kart.get(a.slug) };
  }, [p, anahat, kart]);

  return (
    <div className="ana-sayfa">
      {/* Günlük görevler ve seri: apple.com'un üstteki ince duyuru şeridi gibi */}
      <GorevSeridi oyun={oyun} />

      {/* Kapak (30.11.2026): Van Gogh tarzında yeniden boyanmış çizim tam genişlik; başlık solda (bkz. globals.css › .bant-kapak) */}
      <section className="ana-bant bant-koyu bant-kapak" aria-label="GuitarFlex">
        <div className="mx-auto w-full max-w-[1100px]">
          <h1 className="baslik-kahraman text-balance">GuitarFlex</h1>
          <p className="alt-baslik mt-2 max-w-[520px] text-pretty">Gitarı adım adım öğren.</p>
          <Eylemler className="mt-7" sol>
            <HapBag href={sifirdan ? "/calis/sifirdan-baslangic-rehberi" : "/rutin"}>{sifirdan ? "Başlayın" : "Bugün çal"}</HapBag>
            <HapBag href="/kurslar" ikincil className="!border-[#fff6dc] !text-[#fff6dc] hover:!text-[var(--primary-ink)]">
              Tüm Kurslar
            </HapBag>
          </Eylemler>
        </div>
      </section>

      {/* Bugünkü planın (04.12.2026): açılışta ilk bakılan yer; ne çalışılacağı adım adım yazar. "Kaldığın yerden devam et"
          kartının yerini aldı (kaldığın ders, "kendim seçeceğim" modunda Teknik satırında) */}
      <section className="ana-bant acik-kapsam bg-[var(--band)] !py-8 sm:!py-10" aria-label="Bugünkü planın">
        <div className="mx-auto w-full max-w-[1100px] text-left">
          <BugunPlaniKarti
            yolSirasi={plan.yolSirasi}
            yollar={plan.yollar}
            eslikler={plan.eslikler}
            kural={oyun?.gorevler ?? null}
            devam={devam?.hedef ? { href: dersAdresi(devam.a.slug, devam.hedef.id), ad: devam.hedef.title } : null}
          />
        </div>
      </section>

      {/* Kurslar: her teknik kendi renginde */}
      <AnaBant
        ton="beyaz"
        baslik="Bütün kurslar."
        alt="Planın dışında bir şey çalışmak istediğinde: her teknik, akorlar ve teori yolları kendi kursunda."
        eylemler={
          <>
            <MetinBag href="/kurslar" buyuk>
              Tüm kursları görün
            </MetinBag>
            <MetinBag href="/seviye" buyuk>
              Seviye Yolu
            </MetinBag>
          </>
        }
      >
        {izgara.length > 0 && (
          <div className="mx-auto mt-12 max-w-[960px]">
            <SimgeIzgarasi ogeler={izgara} etiket="Kurslar" />
          </div>
        )}
      </AnaBant>

      {/* Bu haftan (04.12.2026): Seviye Yolu bandının yerine; seviye seçimi plan kartında ("Nereden başlıyorsun?") */}
      <HaftaBandi yolSirasi={plan.yolSirasi} hedefDk={oyun?.gorevler.egzersizDk ?? 20} />

      {/* Şarkılar: Rehber Şarkılar (GuitarBear Şarkı Rehberi sırası) ve Tüm Kütüphane (Songsterr) */}
      <AnaBant
        ton="gri"
        id="sarkilar"
        baslik="Şarkılarla öğren."
        alt={
          <>
            {rehberSayisi ? `${rehberSayisi} adımlık şarkı rehberi` : "Şarkı rehberi"} ve Songsterr&apos;in bütün kütüphanesi. Tablar Songsterr&apos;de açılır.
          </>
        }
        eylemler={
          <>
            <Link href="/sarki-kutuphanesi/rehber" className="btn-primary px-6 py-3 text-[17px]" data-rehber-sarkilar>
              Rehber Şarkılar
            </Link>
            <Link href="/sarki-kutuphanesi" className="btn-secondary px-6 py-3 text-[17px]" data-tum-kutuphane>
              Tüm Kütüphane
            </Link>
          </>
        }
      >
        {rehber.length > 0 && (
          <ol className="mx-auto mt-12 grid max-w-[1024px] grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-4" aria-label="Şarkı Rehberi'nin ilk adımları">
            {rehber.map((s) => (
              <li key={`${s.adim}-${s.title}`}>
                <SongsterrBag q={s.url} onAc={() => defterIsle((v) => kayitAc(v, songsterrKaydi(s.title, s.artist, s.url)))} data-renk={s.renk} className="renkli-kart yukselen card flex h-full flex-col p-5">
                  <span className="flex items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-full text-[15px] font-semibold text-white" style={{ background: "var(--r2)" }}>
                      {s.adim}
                    </span>
                    {s.madalya && <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">{s.madalya}</span>}
                  </span>
                  <span className="mt-5 text-[19px] font-semibold leading-tight">{s.title}</span>
                  <span className="mt-1 text-sm text-muted">
                    {s.artist} · {s.kind}
                  </span>
                  <span className="metin-bag mt-auto pt-4 text-[14px]">
                    Songsterr&apos;de aç <ExternalLink size={13} aria-hidden className="self-center" />
                  </span>
                </SongsterrBag>
              </li>
            ))}
          </ol>
        )}
      </AnaBant>

      {/* Teori: siyah */}
      <AnaBant
        ton="siyah"
        baslik="Teoriyi sapta gör."
        alt="Ritim, klavye, kulak, okuma ve armoni: kısa adımlarla pratik yolları."
        eylemler={
          <>
            <HapBag href="/teori">Daha Fazla Bilgi</HapBag>
            <HapBag href="/teori/armoni" ikincil>
              Armoni Dersleri
            </HapBag>
          </>
        }
      >
        {yollar.length > 0 && (
          <ul className="mx-auto mt-12 grid max-w-[1024px] grid-cols-2 gap-3 text-left sm:grid-cols-3 lg:grid-cols-5">
            {yollar.map((y) => (
              <li key={y.href}>
                <Link href={y.href} data-renk={yolSimgesi(y.slug).renk} className="renkli-kart yukselen card flex h-full flex-col gap-4 p-5">
                  <UygulamaSimgesi simge={yolSimgesi(y.slug)} boyut={60} />
                  <span>
                    <span className="block text-[17px] font-semibold leading-tight">{y.ad}</span>
                    <span className="mt-1 block text-[13px] text-muted">{y.not}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AnaBant>

      {/* Döşemeler: açık gri kareler beyaz zeminde (apple.com'un iki sütunlu ızgarası) */}
      <section className="acik-kapsam ana-doseme bg-[var(--bg)]" aria-label="Bölümler">
        <ul className="mx-auto grid max-w-[1440px] grid-cols-1 gap-3 p-3 md:grid-cols-2">
          <Doseme
            simge={yerSimgesi("elektro")}
            baslik="Elektro Gitar"
            alt="Akorlar, günlük ısınma ve orta–ileri teknik kursları."
            not={`${sayilar.elektroKurs} kurs · ${sayilar.elektroDers} ders`}
            baglar={[
              { href: "/kurslar", label: "Başlayın" },
              { href: "/seviye", label: "Seviye Yolu" },
            ]}
          />
          {sayilar.akustikKurs > 0 ? (
            <Doseme
              simge={yerSimgesi("akustik")}
              baslik="Akustik Gitar"
              alt="Duruş, ilk akorlar, geçişler ve akustik teknikler."
              not={`${sayilar.akustikKurs} kurs · ${sayilar.akustikDers} ders`}
              baglar={[
                { href: "/akustik", label: "Başlayın" },
                { href: "/akustik/sarkilar", label: "Şarkılar" },
              ]}
            />
          ) : (
            <Doseme
              simge={yerSimgesi("rutin")}
              baslik="Bugün"
              alt="Isınma, seviyene uygun teknik, kulak ve sap, şarkı ve doğaçlama: günün planı tek sayfada, hepsi metronomla."
              not="Isınma · Teknik · Kulak ve sap · Şarkı"
              baglar={[
                { href: "/rutin", label: "Başlayın" },
                { href: "/calis/kromatik-isinma", label: "Isınma Kütüphanesi" },
              ]}
            />
          )}
          <Doseme
            simge={yerSimgesi("dogaclama")}
            baslik="Doğaçlama"
            alt="Davul, bas ve ritim gitarı eşliğinde önerilen gamlarla solo çal."
            not={`${sayilar.eslik} eşlik kaydı`}
            baglar={[
              { href: "/sarkilar/dogaclama", label: "Çalın" },
            ]}
          />
          <Doseme
            simge={yerSimgesi("metronom")}
            baslik="Araçlar"
            alt="Metronom, tab oynatıcı ve kendi Guitar Pro dosyaların."
            baglar={[
              { href: "/araclar", label: "Metronom" },
              { href: "/kutuphane", label: "Tab Oynatıcı" },
            ]}
          />
        </ul>
      </section>
    </div>
  );
}

/**
 * Bu haftan (04.12.2026, Arda: Seviye Yolu bandı "Nereden başlıyorsun?" ile aynı şeyi gösteriyordu; yerine bu bant): pazartesiden
 * pazara her günün çalışma dakikası (Çalışma Defteri'nin hafta özetiyle aynı hesap), günlük hedef, haftanın toplamı ve seçilen
 * seviyedeki ilerleme. Tek seri: tek renk (birincil sarı); hedef her sütunda kesikli çizgi; değer üzerine gelince ya da odakta.
 */
function HaftaBandi({ yolSirasi, hedefDk }: { yolSirasi: YolSirasi; hedefDk: number }) {
  const bugun = useSyncExternalStore(hic, today, () => null);
  const p = useProgress();
  const defter = useDefter();
  const yolum = useYolum();
  const ozet = useMemo(() => {
    if (!bugun) return null;
    const ilerleme = new Map<string, number>();
    for (const [t, g] of gunler(p)) ilerleme.set(t, g.egzersiz + g.serbest);
    return haftaOzeti(defter, ilerleme, gunTarihi(bugun), hedefDk);
  }, [p, defter, bugun, hedefDk]);
  const seviye = bugun ? yolum.seviye : null;
  const sv = seviye ? seviyeIlerlemesi(yolSirasi.seviye[seviye], p) : null;
  const tepe = ozet ? Math.max(60, ...ozet.gunler.map((g) => Math.max(g.sn, g.hedef))) : 60;
  const tutan = ozet?.gunler.filter((g) => g.tamam).length ?? 0;
  const dk = (sn: number) => Math.round(sn / 60);
  const yuzde = (n: number) => `${Math.min(100, (n / tepe) * 100)}%`;
  return (
    <AnaBant
      ton="uzay"
      id="hafta"
      baslik="Bu haftan."
      alt="Her gün kaç dakika çaldığın, hedefi tutan günler ve seviyendeki ilerleme."
      eylemler={
        <>
          <HapBag href="/profil">Profil</HapBag>
          <HapBag href="/defter#takvim" ikincil>
            Çalışma Defteri
          </HapBag>
        </>
      }
    >
      <div className="mx-auto mt-12 grid w-full max-w-[1024px] gap-3 text-left lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]" data-hafta>
        <figure className="card p-5 sm:p-6">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="font-semibold">Günlük çalışma</span>
            <span className="flex items-center gap-2 text-[13px] text-muted">
              <span className="inline-block w-5 border-t-2 border-dashed border-[color:var(--muted)]" aria-hidden /> günlük hedef
            </span>
          </figcaption>
          <div className="relative">
            {ozet && ozet.toplam === 0 && (
              <p className="absolute inset-x-0 top-[38%] z-10 px-4 text-center text-sm text-muted">
                Bu hafta henüz çalışma yok.{" "}
                <Link href="/rutin" className="font-semibold text-[color:var(--link)] hover:underline">
                  Bugün&apos;ün planıyla başla ›
                </Link>
              </p>
            )}
            <ol className="mt-5 grid h-48 grid-cols-7 gap-2 sm:gap-3" aria-label="Bu haftanın günleri, dakika">
              {(ozet?.gunler ?? Array.from({ length: 7 }, () => null)).map((g, i) => {
                const bugunMu = !!g && g.tarih === bugun;
                const gelecek = !!g && !!bugun && g.tarih > bugun;
                const etiket = g ? `${GUN_ADLARI[i]}: ${dk(g.sn)} dk${g.hedef ? ` / hedef ${dk(g.hedef)} dk` : ""}${g.tamam ? ", hedef tuttu" : ""}` : GUN_ADLARI[i];
                return (
                  <li key={i} className="group relative flex min-w-0 flex-col items-stretch" tabIndex={g ? 0 : -1} aria-label={etiket} title={etiket}>
                    <span className="relative flex-1">
                      {g && g.hedef > 0 && <span className="absolute inset-x-0 border-t-2 border-dashed border-[color:var(--muted)] opacity-70" style={{ bottom: yuzde(g.hedef) }} aria-hidden />}
                      {g && g.sn > 0 && (
                        <span className="absolute inset-x-1 bottom-0 min-h-1 rounded-t-[4px] bg-[var(--primary)] transition group-hover:brightness-110" style={{ height: yuzde(g.sn) }} aria-hidden />
                      )}
                      {g && (
                        <span
                          className={`pointer-events-none absolute inset-x-0 z-10 -translate-y-1 text-center text-[12px] font-semibold tabular-nums ${bugunMu && g.sn > 0 ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
                          style={{ bottom: yuzde(Math.max(g.sn, 1)) }}
                          aria-hidden
                        >
                          {dk(g.sn)}
                        </span>
                      )}
                    </span>
                    <span className={`mt-2 flex items-center justify-center gap-1 border-t border-[color:var(--line)] pt-2 text-[12px] ${bugunMu ? "font-semibold text-heading" : gelecek ? "text-muted opacity-60" : "text-muted"}`} aria-hidden>
                      {GUN_KISA[i]}
                      {g?.tamam && <Check size={12} strokeWidth={3} className="text-[var(--primary)]" />}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </figure>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div className="card flex flex-col p-5 sm:p-6">
            <span className="text-[13px] font-semibold text-muted">Bu hafta</span>
            <span className="mt-1 font-[family-name:var(--font-display)] text-[34px] font-semibold leading-none tabular-nums text-heading">{ozet ? (ozet.toplam >= 60 ? sureYaz(ozet.toplam) : "0 dk") : "—"}</span>
            <span className="mt-2 text-sm text-muted">
              {tutan} / 7 gün hedef tuttu{ozet?.hedefToplam ? ` · haftalık hedefin %${ozet.yuzde}'i` : ""}
            </span>
          </div>
          <Link href={seviye ? `/seviye/${seviye}` : "/seviye"} className="card group flex flex-col p-5 transition hover:bg-[var(--panel-2)] sm:p-6" data-hafta-seviye>
            <span className="flex items-center gap-2.5">
              {seviye && <UygulamaSimgesi simge={seviyeSimgesi(seviye)} boyut={32} />}
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-muted">Seviye Yolu</span>
                <span className="block truncate font-semibold leading-tight">{seviye ? `${seviye} · ${SEVIYE[seviye].ad}` : "Seviye seçilmedi"}</span>
              </span>
            </span>
            {sv ? (
              <>
                <span className="mt-4 block h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={sv.toplam} aria-valuenow={sv.bitti} aria-label={`${seviye} ilerlemesi`}>
                  <span className="block h-full rounded-full bg-[var(--primary)]" style={{ width: `${sv.toplam ? (sv.bitti / sv.toplam) * 100 : 0}%` }} />
                </span>
                <span className="mt-2 text-sm tabular-nums text-muted">
                  {sv.bitti} / {sv.toplam} ders tamam
                </span>
              </>
            ) : (
              <span className="mt-2 text-sm text-muted">Seviyeni yukarıdaki plandan seç; dersler o seviyenin sırasıyla gelir.</span>
            )}
            <span className="metin-bag mt-auto pt-3 text-[14px]">Yolun tamamı ›</span>
          </Link>
        </div>
      </div>
    </AnaBant>
  );
}

function Doseme({
  simge,
  baslik,
  alt,
  not,
  baglar,
}: {
  simge: ReturnType<typeof yerSimgesi>;
  baslik: string;
  alt: string;
  not?: string;
  baglar: { href: string; label: string }[];
}) {
  return (
    <li className="flex flex-col items-center rounded-[var(--radius-tile)] bg-[var(--band)] px-8 pb-12 pt-14 text-center" data-renk={simge.renk}>
      <h2 className="baslik-orta text-balance">{baslik}</h2>
      <p className="alt-baslik-kucuk mx-auto mt-2 max-w-[30rem] text-pretty text-muted">{alt}</p>
      <Eylemler className="mt-5">
        {baglar.map((b, i) => (
          <HapBag key={b.href + b.label} href={b.href} ikincil={i > 0}>
            {b.label}
          </HapBag>
        ))}
      </Eylemler>
      <span className="mt-10 transition-transform duration-200 hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100">
        <UygulamaSimgesi simge={simge} boyut={152} />
      </span>
      {not && <p className="mt-5 text-sm text-muted">{not}</p>}
    </li>
  );
}

/** Bugünkü görevler (içerik paketinde oyun kuralları varsa): Isınma 10 dk · Teknik (3'ten 2) · Şarkı 1; yoksa çalışma özeti.
 *  Tek satırlık şerit, renkli seri / rekor rozetleri. */
function GorevSeridi({ oyun }: { oyun?: OyunVeri }) {
  const p = useProgress();
  const defter = useDefter();
  const secim = useTeknikSecimi();
  const ic = "mx-auto flex max-w-[1100px] flex-wrap items-center justify-center gap-x-6 gap-y-1.5 py-2.5 text-sm";
  const rozet = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-semibold text-white";
  // Rozet zemini rengin koyu tonu: beyaz yazı her renkte ≥ 4,5:1
  const zemin = { background: "var(--r2)" };
  if (!oyun)
    return (
      <div className="serit acik-kapsam bant-bas">
        <div className={ic}>
          <span className={rozet} data-renk="turuncu" style={zemin}>
            <Flame size={14} aria-hidden /> {streak(p.sessions)} gün seri
          </span>
          <span className="text-muted">Toplam {formatDuration(totalSeconds(p.sessions))}</span>
          <MetinBag href="/profil" className="!text-sm">
            Profil
          </MetinBag>
        </div>
      </div>
    );
  const bugun = today();
  const gv = gorevler(gunler(p, defter).get(bugun), oyun.gorevler, gununTeknikleri(secim, bugun), bugun);
  const s = seri(p, oyun.gorevler, defter, (t) => gununTeknikleri(secim, t));
  return (
    <div className="serit acik-kapsam bant-bas" role="region" aria-label="Günlük görevler">
      <div className={ic}>
        <Link href="/rutin" className="rounded-full border border-ink/15 px-3 py-1 text-[13px] font-semibold transition hover:border-ink/30" data-gunun-rutini>
          Bugün
        </Link>
        {gv.map((g) => (
          <Link key={g.ad} href={g.href} className="flex items-center gap-2 rounded-full transition hover:underline hover:underline-offset-2">
            <span className={`flex size-4 items-center justify-center rounded-full ${g.tamam ? "bg-ok text-ok-ink" : "border border-ink/25"}`} aria-hidden>
              {g.tamam && <Check size={10} strokeWidth={3} />}
            </span>
            {g.ad}
            <span className="tabular-nums text-muted">
              {Math.min(g.deger, g.hedef)}/{g.hedef}{g.birim ? ` ${g.birim}` : ""}
            </span>
            <span className="sr-only">{g.tamam ? "(tamamlandı)" : ""}</span>
          </Link>
        ))}
        <span className={rozet} data-renk="turuncu" style={zemin}>
          <Flame size={14} aria-hidden /> {s.seri} gün seri
        </span>
        <span className={rozet} data-renk="sari" style={zemin}>
          <Trophy size={13} aria-hidden /> Rekor {s.rekor}
        </span>
        <MetinBag href="/profil" className="!text-sm">
          Profil
        </MetinBag>
      </div>
    </div>
  );
}
