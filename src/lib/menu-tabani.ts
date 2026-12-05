// Üst menünün tanımı: sunucu (arama dizini, erişim denetimi) ve istemci (SiteHeader) aynı listeyi kullanır.
import { SEVIYE } from "@/content/seviyeler";
import { SEVIYELER } from "@/content/teori/mufredat";
import type { Menu, MenuIcerigi } from "./menu-tipleri";
import { kursSimgesi, yerSimgesi, yolSimgesi } from "./simge";

/**
 * Üst gezinme (04.12.2026, Arda: "ana başlıklardan alt başlıklara, alt başlıklardan da egzersiz olur armoni olur teori olur,
 * direkt içeriğe erişilsin; hiçbir erişilmeyen yer kalmasın, gereksiz alt başlık olmasın"; 05.12.2026: "menü çok ayrıntılı
 * olmuş" → ara yol). Üç seviye: ana başlık (Kurslar) › alt başlık (Elektro Gitar Teknikleri) › öğe (Alternate Picking).
 * Panelin üstünde alt başlıklar yan yana, simgeli sekmeler hâlinde durur; adları sayfadaki bölümlerin adıdır, başka adla
 * bağlantı yoktur. İmleç (ya da klavye odağı) bir sekmeye gelince altında onun öğeleri açılır, dört sütunda satır satır:
 * yalnız adları ve kısa bilgileri (ders, eşlik sayısı); öğenin bölümleri ve dersleri kendi sayfasında ve aramada. Uzun
 * listeler ilk 12 öğe ve "Tümü (n)".
 * Öğeler sunucuda içerikten kurulur (lib/menu-veri.ts); buradaki liste içerik okunamazsa yedektir.
 * Kural: menülerin alt başlıkları ve öğeleri arasında aynı adres iki kez geçmez. Denetim: menuDenetle().
 */
export const MENU_TABANI: Menu[] = [
  {
    // Bugün: günün dört adımı ve dersleri sıraya koyan Seviye Yolu (ikisi de "bugün ne çalışayım?" sorusunun cevabı)
    id: "bugun",
    label: "Bugün",
    href: "/rutin",
    active: (p) => p.startsWith("/rutin") || p.startsWith("/seviye"),
    altlar: [
      {
        id: "bugun/plan",
        baslik: "Bugünkü plan",
        href: "/rutin",
        simge: yerSimgesi("rutin"),
        items: [
          { href: "/rutin#isinma", label: "1 · Isınma", not: "Isınma Kütüphanesi'nden dört blok" },
          { href: "/rutin#teknik", label: "2 · Teknik", not: "Seviye Yolu'nda sıradaki dersler" },
          { href: "/rutin#kulak", label: "3 · Kulak, ritim ve sap", not: "yollarda sıradaki adımlar" },
          { href: "/rutin#sarki", label: "4 · Şarkı ve doğaçlama", not: "kendi şarkın ya da günün eşliği" },
        ],
      },
      {
        id: "bugun/seviye",
        baslik: "Seviye Yolu",
        href: "/seviye",
        simge: yerSimgesi("seviye"),
        items: (Object.keys(SEVIYE) as (keyof typeof SEVIYE)[]).map((l) => ({ href: `/seviye/${l}`, label: `${l} · ${SEVIYE[l].ad}`, not: SEVIYE[l].etut })),
      },
    ],
  },
  {
    // Alt başlıklar Tüm Kurslar'ın gruplarıyla aynı (04.12.2026, Arda). Müzisyenlik menüde yok: dersleri Seviye Yolu
    // sırasında gelir, kursu Tüm Kurslar'da ve aramada.
    id: "kurslar",
    label: "Kurslar",
    href: "/kurslar",
    active: (p) => ["/calis", "/akustik", "/elektro", "/kurslar"].some((x) => p.startsWith(x)) && !p.startsWith("/calis/armoni"),
    altlar: [
      {
        id: "kurslar/akor",
        baslik: "Akorlar ve Günlük Isınma",
        href: "/kurslar#grup-akor",
        simge: kursSimgesi("akorlar"),
        items: [
          { href: "/calis/akorlar", label: "Akorlar" },
          { href: "/calis/kromatik-isinma", label: "Isınma Kütüphanesi" },
        ],
      },
      {
        id: "kurslar/elektro",
        baslik: "Elektro Gitar Teknikleri",
        href: "/kurslar#grup-elektro",
        simge: yerSimgesi("elektro"),
        aciklama: "On iki teknik kursu: alternate picking'den tapping'e, her biri bölüm bölüm.",
        items: [],
      },
      {
        id: "kurslar/stiller",
        baslik: "Stiller",
        href: "/kurslar#grup-ileri",
        simge: kursSimgesi("gf-stiller"),
        items: [{ href: "/calis/gf-stiller", label: "Stiller kursu" }],
      },
    ],
  },
  {
    // Alt başlıklar Teori sayfasının bölümleriyle aynı sırada (04.12.2026, Arda): Kitaplar · Pratik · Teori Dersleri
    id: "teori",
    label: "Teori",
    href: "/teori",
    active: (p) => p.startsWith("/teori") || p.startsWith("/calis/armoni") || p.startsWith("/sap-gezgini"),
    altlar: [
      {
        id: "teori/kitaplar",
        baslik: "Kitaplar",
        href: "/teori#kitaplar",
        simge: yerSimgesi("teori"),
        items: [
          { href: "/teori/armoni", label: "Armoni" },
          { href: "/teori/nota-okuma", label: "Nota Okuma" },
          { href: "/sap-gezgini", label: "Sap Gezgini" },
        ],
      },
      {
        id: "teori/pratik",
        baslik: "Pratik",
        href: "/teori#pratik",
        simge: yolSimgesi("ritim"),
        items: [
          { href: "/teori/yol/ritim", label: "Ritim" },
          { href: "/teori/yol/klavye", label: "Klavye Görselleştirme" },
          { href: "/teori/yol/kulak", label: "Kulak Eğitimi" },
        ],
      },
      {
        id: "teori/dersler",
        baslik: "Teori Dersleri",
        href: "/teori#dersler",
        simge: yerSimgesi("teori-dersi"),
        items: SEVIYELER.map((s) => ({ href: `/teori#seviye-${s.no}`, label: s.ad })),
      },
    ],
  },
  {
    // Çalınacak her şey: Songsterr şarkıları, doğaçlama eşlikleri, tab oynatıcı
    id: "sarkilar",
    label: "Şarkılar",
    href: "/sarki-kutuphanesi",
    active: (p) => p.startsWith("/sarki-kutuphanesi") || p.startsWith("/sarkilar") || p.startsWith("/kutuphane") || p.startsWith("/oynatici"),
    altlar: [
      {
        id: "sarkilar/rehber",
        baslik: "Rehber Şarkılar",
        href: "/sarki-kutuphanesi/rehber",
        simge: yerSimgesi("sarkilar"),
        aciklama: "Teknik kurslarına göre sıralanmış şarkı yolu.",
        items: [],
      },
      {
        id: "sarkilar/tum",
        baslik: "Tüm Şarkılar",
        href: "/sarki-kutuphanesi/tum",
        simge: yerSimgesi("tum-sarkilar"),
        aciklama: "Listedeki bütün şarkılar kapaklarıyla; madalyaya, türe ve sanatçıya göre süz. Tablar Songsterr'de açılır.",
        items: [],
      },
      {
        id: "sarkilar/dogaclama",
        baslik: "Doğaçlama Çal",
        href: "/sarkilar/dogaclama",
        simge: yerSimgesi("dogaclama"),
        aciklama: "Davul, bas ve akorlu eşlikler üzerine doğaçlama; her eşlikte gam ve akor yolu.",
        items: [],
      },
      {
        id: "sarkilar/tab",
        baslik: "Tab Oynatıcı",
        href: "/kutuphane",
        simge: yerSimgesi("oynatici"),
        aciklama: "Özgün parçalar ve kendi Guitar Pro dosyaların, metronom ve döngüyle.",
        items: [{ href: "/oynatici", label: "Arşivim", not: "kendi dosyaların" }],
      },
    ],
  },
  {
    // Çalışmanın kaydı (Profil, Çalışma Defteri) ve metronom
    id: "ilerleme",
    label: "İlerleme",
    href: "/profil",
    active: (p) => p.startsWith("/profil") || p.startsWith("/marka") || p.startsWith("/defter") || p.startsWith("/araclar"),
    altlar: [
      {
        id: "ilerleme/profil",
        baslik: "Profil",
        href: "/profil",
        simge: yerSimgesi("profil"),
        items: [
          { href: "/profil#gorevler", label: "Günlük görevler" },
          { href: "/profil#madalyalar", label: "Ders madalyaları" },
          { href: "/profil#basarimlar", label: "Başarımlar" },
          { href: "/profil#son-gunler", label: "Son 35 gün" },
          { href: "/profil#kurslar", label: "Kurslar", not: "kurs kurs ilerlemen" },
          { href: "/profil#son-calismalar", label: "Son çalışmalar" },
          { href: "/profil#sarkilarim", label: "Şarkılarım" },
          { href: "/profil#gorunum", label: "Görünüm" },
        ],
      },
      {
        id: "ilerleme/defter",
        baslik: "Çalışma Defteri",
        href: "/defter",
        simge: yerSimgesi("defter"),
        items: [
          { href: "/defter#devam", label: "Öğreniyorum" },
          { href: "/defter#ogrendim", label: "Öğrendim" },
          { href: "/defter#liste", label: "Listem" },
          { href: "/defter#takvimde", label: "Takvimde" },
          { href: "/defter#arsiv", label: "Şarkı arşivi" },
          { href: "/defter#takvim", label: "Takvim ve plan" },
          { href: "/defter#gitarlar", label: "Gitarlarım" },
        ],
      },
      {
        id: "ilerleme/metronom",
        baslik: "Metronom",
        href: "/araclar",
        simge: yerSimgesi("metronom"),
        aciklama: "Vuruş, alt bölüm, vurgu ve sayım. Derslerin içinde de açılır.",
        items: [],
      },
    ],
  },
  // Rig'im kaldırıldı (04.12.2026); son kod c6d1fa3 commit'inde, kayıtlar (gf-rig) bu bilgisayarda duruyor.
];

/** Sunucudan gelen içeriği alt başlıklara yerleştir (kimlikle); içerik yoksa yedek öğeler kalır */
export function menuleriKur(icerik?: MenuIcerigi): Menu[] {
  return MENU_TABANI.map((m) => ({ ...m, altlar: m.altlar.map((a) => (icerik?.[a.id]?.length ? { ...a, items: icerik[a.id] } : a)) }));
}

export const sayfaYolu = (h: string) => h.split("#")[0].replace(/\/$/, "") || "/";

/** Menüler arasında aynı adrese giden alt başlık ya da öğe çiftleri; boş dizi = kural sağlanıyor */
export function menuDenetle(menuler: Menu[] = MENU_TABANI): string[] {
  const out: string[] = [];
  const goruldu = new Map<string, string>();
  for (const m of menuler) {
    goruldu.set(m.href, `${m.label} (ana başlık)`);
  }
  for (const m of menuler)
    for (const a of m.altlar)
      for (const b of [{ href: a.href, label: a.baslik }, ...a.items]) {
        const yer = `${m.label} › ${b.label}`;
        const once = goruldu.get(b.href);
        if (once && !(once.endsWith("(ana başlık)") && once.startsWith(m.label))) out.push(`"${once}" ve "${yer}" → ${b.href}`);
        else if (!once) goruldu.set(b.href, yer);
      }
  return out;
}
