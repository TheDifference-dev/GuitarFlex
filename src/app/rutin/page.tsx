import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RutinSayfasi, { type RutinVerisi } from "@/components/rutin/RutinSayfasi";
import { Bant, SayfaBasi } from "@/components/site/Vitrin";
import { flatLessons, lessonKey } from "@/content/courses";
import { RUTINLER, RUTIN_KURSU, rutinSuresi, TEKNIKLER, type GunKodu } from "@/content/rutin";
import { getCourse, getCourses } from "@/lib/courses";
import { getOyun } from "@/lib/oyun-veri";
import { gitarProgrami } from "@/lib/gitarTonu";
import { yerSimgesi } from "@/lib/simge";

export const metadata: Metadata = { title: "Günlük Rutin" };

/** Günlük Rutin: 1 Isınma (Gün A / B / C, ≤ 15 dk, zamanlayıcılı oynatıcı) · 2 Teknik (seçilen tek teknik, 20 dk, Teknik
 *  Egzersizler'deki derslere yönlendirir) · 3 Şarkı ve parça (kalan süre) */
export default async function RutinPage(props: PageProps<"/rutin">) {
  const sp = await props.searchParams;
  const gunParam = typeof sp.gun === "string" && ["A", "B", "C"].includes(sp.gun.toUpperCase()) ? (sp.gun.toUpperCase() as GunKodu) : null;
  const [kurs, kurslar, oyun] = await Promise.all([getCourse(RUTIN_KURSU), getCourses(), getOyun()]);
  if (!kurs) notFound();
  const dersler = new Map(flatLessons(kurs).map((l) => [l.id, l]));
  const gorunen = new Map(kurslar.map((c) => [c.slug, c]));
  const veri: RutinVerisi = {
    rutinler: RUTINLER.map((r) => ({
      gun: r.gun,
      ad: r.ad,
      aciklama: r.aciklama,
      dakika: rutinSuresi(r),
      bloklar: r.bloklar.map((b) => {
        const l = dersler.get(b.ders);
        if (!l?.tex) throw new Error(`Günlük Rutin: ${b.ders} dersi ya da tabı yok`);
        return {
          ...b,
          baslik: l.title,
          aciklama: l.description ?? "",
          // Blok temposu: önerilen başlangıç (dersin kendi temposu yerine)
          tex: l.tex.replace(/^\\tempo \d+/, `\\tempo ${b.bpm}`),
          hedefDk: l.minutes,
          href: `/calis/${RUTIN_KURSU}/${encodeURIComponent(l.id)}`,
          guitarProgram: gitarProgrami(l.tips, RUTIN_KURSU),
        };
      }),
    })),
    // Teknik adımı: her tekniğin Teknik Egzersizler'deki tablı dersleri (sırayla; bölüm numarası ve sınav bilgisiyle).
    // Sıradaki ders, tekrar dersi ve uygulama dersi tarayıcıda ilerleme kaydından seçilir.
    teknikler: TEKNIKLER.filter((t) => t.kurslar.some((k) => gorunen.has(k))).map((t) => {
      const ks = t.kurslar.filter((k) => gorunen.has(k));
      return {
        id: t.id,
        ad: t.ad,
        href: `/calis/${ks[0]}`,
        dersler: ks.flatMap((k) =>
          flatLessons(gorunen.get(k)!)
            .filter((l) => l.tex || l.tabFile)
            .map((l) => ({
              key: lessonKey(k, l.id),
              href: `/calis/${k}/${encodeURIComponent(l.id)}?gunluk=teknik`,
              ad: l.title,
              kod: l.chapter.code,
              bolum: `${k}#${l.section.number}`,
              sinav: l.kind === "sinav",
              bpm: l.bpm,
            })),
        ),
      };
    }),
    kural: oyun?.gorevler ?? null,
  };
  return (
    <div>
      <SayfaBasi
        simge={yerSimgesi("rutin")}
        kirinti={[{ href: "/kurslar", label: "Gitar Çalış" }, { label: "Günlük Rutin" }]}
        baslik="Günlük Rutin"
        alt="Her gün üç adım: 10–15 dakika ısınma, 20 dakika seçtiğin tek teknik, sonra şarkı ve parça çalışması. Hepsi metronomla."
      />
      <Bant ton="gri" className="pt-10">
        <RutinSayfasi veri={veri} gunParam={gunParam} />
      </Bant>
    </div>
  );
}
