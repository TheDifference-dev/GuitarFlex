import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RutinSayfasi, { type RutinVerisi } from "@/components/rutin/RutinSayfasi";
import { Bant, SayfaBasi } from "@/components/site/Vitrin";
import { flatLessons, lessonKey } from "@/content/courses";
import { ISINMALAR, RUTIN_KURSU, TEKNIKLER } from "@/content/rutin";
import { getCourse, getCourses } from "@/lib/courses";
import { getOyun } from "@/lib/oyun-veri";
import { gitarProgrami } from "@/lib/gitarTonu";
import { yerSimgesi } from "@/lib/simge";

export const metadata: Metadata = { title: "Günlük Rutin" };

/** Günlük Rutin: 1 Isınma (Isınma kütüphanesinden günün dört ısınması, 10 dk, zamanlayıcılı oynatıcı) · 2 Teknik (seçilen
 *  teknikler; her biri kaldığın dersi yeni pencerede açar) · 3 Şarkı ve parça (kendi şarkıların, Songsterr) */
export default async function RutinPage() {
  const [kurs, kurslar, oyun] = await Promise.all([getCourse(RUTIN_KURSU), getCourses(), getOyun()]);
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
      return {
        id: t.id,
        ad: t.ad,
        href: `/calis/${ks[0]}`,
        dersler: ks.flatMap((k) =>
          flatLessons(gorunen.get(k)!)
            .filter((l) => l.tex || l.tabFile)
            .map((l) => ({ key: lessonKey(k, l.id), href: `/calis/${k}/${encodeURIComponent(l.id)}?gunluk=teknik`, ad: l.title, kod: l.chapter.code, sinav: l.kind === "sinav" })),
        ),
      };
    }),
    kural: oyun?.gorevler ?? null,
  };
  return (
    <div data-kagit>
      <SayfaBasi
        simge={yerSimgesi("rutin")}
        kirinti={[{ href: "/kurslar", label: "Gitar Çalış" }, { label: "Günlük Rutin" }]}
        baslik="Günlük Rutin"
        alt="Her gün üç adım: 10 dakika ısınma, 20 dakika seçtiğin teknikler, sonra kendi şarkıların. Hepsi metronomla."
      />
      <Bant ton="gri" className="pt-10">
        <RutinSayfasi veri={veri} />
      </Bant>
    </div>
  );
}
