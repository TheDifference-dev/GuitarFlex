import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RutinSayfasi, { type RutinVerisi } from "@/components/rutin/RutinSayfasi";
import { Bant, SayfaBasi } from "@/components/site/Vitrin";
import { flatLessons, lessonKey } from "@/content/courses";
import { ISINMALAR, RUTIN_KURSU, TEKNIKLER } from "@/content/rutin";
import { getCourse, getCourses } from "@/lib/courses";
import { getOyun } from "@/lib/oyun-veri";
import { gitarProgrami } from "@/lib/gitarTonu";
import { getYolSirasi } from "@/lib/seviye";
import { bugunEslikleri, getBugunYollari } from "@/lib/bugun-veri";
import { LEVELS } from "@/content/seviyeler";
import type { Level } from "@/content/types";

export const metadata: Metadata = { title: "Bugün" };

/** Bugün (eski adı Günlük Rutin; 04.12.2026): 1 Isınma (Isınma kütüphanesinden günün dört ısınması, 10 dk) · 2 Teknik
 *  (Seviye Yolu'nda seviyenin sıradaki dersleri, sırayla; istenirse teknikleri kendin seçersin) · 3 Kulak, ritim ve sap
 *  (Kulak Eğitimi, Ritim ve Klavye yollarında seviyendeki sıradaki adım) · 4 Şarkı ve doğaçlama (kendi şarkıların ve günün eşliği) */
export default async function RutinPage() {
  const [kurs, kurslar, oyun, yollar, yolSirasi] = await Promise.all([getCourse(RUTIN_KURSU), getCourses(), getOyun(), getBugunYollari(), getYolSirasi()]);
  if (!kurs) notFound();
  const dersler = new Map(flatLessons(kurs).map((l) => [l.id, l]));
  const gorunen = new Map(kurslar.map((c) => [c.slug, c]));
  const veri: RutinVerisi = {
    // Isınma kütüphanesi: Kromatik Isınma kursunun bütün dersleri; günün ısınması tarayıcıda seçilir (tarih + teknikler)
    isinmalar: ISINMALAR.map((x) => {
      const l = dersler.get(x.ders);
      if (!l?.tex) throw new Error(`Günlük Rutin: ${x.ders} dersi ya da tabı yok`);
      return {
        ...x,
        baslik: l.title,
        aciklama: l.description ?? "",
        // Blok temposu: önerilen başlangıç (dersin kendi temposu yerine)
        tex: l.tex.replace(/^\\tempo \d+/, `\\tempo ${x.bpm}`),
        hedefDk: l.minutes,
        href: `/calis/${RUTIN_KURSU}/${encodeURIComponent(l.id)}`,
        guitarProgram: gitarProgrami(l.tips, RUTIN_KURSU),
      };
    }),
    // Teknik adımı: her tekniğin Teknik Egzersizler'deki tablı dersleri (sırayla); kaldığın ders tarayıcıda ilerleme kaydından
    teknikler: TEKNIKLER.filter((t) => t.kurslar.some((k) => gorunen.has(k))).map((t) => {
      const ks = t.kurslar.filter((k) => gorunen.has(k));
      // Tekniğin başladığı seviye: kurslarındaki en düşük seviye etiketi (Seviye Yolu ile aynı etiketler)
      const seviyeler = ks.flatMap((k) => flatLessons(gorunen.get(k)!).map((l) => l.level ?? l.chapter.level)).filter((x): x is Level => !!x);
      const seviye = LEVELS.find((l) => seviyeler.includes(l)) ?? null;
      return {
        id: t.id,
        ad: t.ad,
        seviye,
        href: `/calis/${ks[0]}`,
        dersler: ks.flatMap((k) =>
          flatLessons(gorunen.get(k)!)
            .filter((l) => l.tex || l.tabFile)
            .map((l) => ({ key: lessonKey(k, l.id), href: `/calis/${k}/${encodeURIComponent(l.id)}?gunluk=teknik`, ad: l.title, kod: l.chapter.code, sinav: l.kind === "sinav" })),
        ),
      };
    }),
    kural: oyun?.gorevler ?? null,
    // Kulak, ritim ve sap: üç yolun ana adımları (seviyeleriyle); sıradaki adım tarayıcıda öğrencinin seviyesinden seçilir
    yollar,
    eslikler: bugunEslikleri(),
    yolSirasi,
  };
  return (
    <div data-kagit>
      {/* Kısa başlık (04.12.2026): plan ilk ekranda görünsün; büyük simge ve vitrin başlığı yok */}
      <SayfaBasi
        sol
        kirinti={[{ label: "Bugün" }]}
        baslik="Bugün"
        alt="Dört adım, sırayla: ısınma, teknik, kulak ve ritim, şarkı. Yaklaşık 45 dakika; kısa günde ilk iki adım yeter."
        className="!pb-6 !pt-6"
      />
      <Bant ton="gri" className="!pt-6">
        <RutinSayfasi veri={veri} />
      </Bant>
    </div>
  );
}
