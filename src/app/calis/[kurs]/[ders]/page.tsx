import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import LessonPractice from "@/components/LessonPractice";
import { Bant } from "@/components/site/Vitrin";
import { DersAltGezinme, DersUstGezinme } from "@/components/site/DersGezinme";
import UygulamaSimgesi from "@/components/site/UygulamaSimgesi";
import AkorKutusu from "@/components/yol/AkorKutusu";
import { kursAnahatti } from "@/lib/katalog";
import { DERS_TURU_ADI, dersSimgesi, dersTuru, yerSimgesi } from "@/lib/simge";
import { flatLessons, lessonKey } from "@/content/courses";
import { assetUrl, getCourse } from "@/lib/courses";
import { gitarProgrami } from "@/lib/gitarTonu";
import { getOyun } from "@/lib/oyun-veri";
import GunlukSerit from "@/components/rutin/GunlukSerit";
import SiradakiDers from "@/components/rutin/SiradakiDers";

/** Armoni kursunun eğitim kartları → Teori › Armoni'deki A4 dersi (alt bölüm kodu → ders) */
const ARMONI_EGITIM: Record<string, string> = {
  "1.1": "notalar", "1.2": "major-gam", "2.1": "akor-yapisi", "2.2": "akor-yapisi", "3.1": "modlar", "3.2": "modlar", "3.3": "modlar",
  "4.1": "diatonik-akorlar", "4.2": "ilerlemeler", "5.1": "yedili-akorlar",
};

async function find(kurs: string, ders: string) {
  const course = await getCourse(kurs);
  if (!course) return null;
  const lessons = flatLessons(course);
  const index = lessons.findIndex((l) => l.id === decodeURIComponent(ders));
  if (index < 0) return null;
  return { course, lessons, index, lesson: lessons[index] };
}

export async function generateMetadata(props: PageProps<"/calis/[kurs]/[ders]">): Promise<Metadata> {
  const { kurs, ders } = await props.params;
  return { title: (await find(kurs, ders))?.lesson.title ?? "Ders" };
}

export default async function LessonPage(props: PageProps<"/calis/[kurs]/[ders]">) {
  const { kurs, ders } = await props.params;
  const sp = await props.searchParams;
  const found = await find(kurs, ders);
  if (!found) notFound();
  // Günlük Rutin'in teknik adımından gelindiyse (?gunluk=teknik) üstte günlük çalışma şeridi
  const gunluk = sp.gunluk === "teknik" ? ((await getOyun())?.gorevler ?? null) : undefined;
  const { course, lesson } = found;
  // Armoni: eğitim kartının yerini A4 dersi, pratik kartının yerini ünite sınavı aldı; Ek İnceleme tabları burada kalır
  if (course.slug === "armoni" && lesson.card === "egitim") redirect(ARMONI_EGITIM[lesson.chapter.code ?? ""] ? `/teori/${ARMONI_EGITIM[lesson.chapter.code ?? ""]}` : "/teori/armoni");
  if (course.slug === "armoni" && lesson.card === "pratik" && lesson.practice) redirect(`/teori/yol/${lesson.practice.yol}/${encodeURIComponent(lesson.practice.kod)}`);
  const theory = [...(lesson.chapter.theory ?? []), ...(lesson.theory ?? [])];
  const anahat = kursAnahatti(course);

  return (
    <div className="space-y-4" data-kagit>
      {/* Üst gezinme: kırıntı, ders listesi çekmecesi, önceki/sonraki */}
      <div className="space-y-2">
        <DersUstGezinme anahat={anahat} dersId={lesson.id} />
        {gunluk !== undefined && <GunlukSerit kurs={course.slug} kural={gunluk} />}
        <SiradakiDers dersKey={lessonKey(course.slug, lesson.id)} />
      </div>

      <LessonPractice
        key={lesson.id}
        reading={!!lesson.body?.length}
        progressKey={lessonKey(course.slug, lesson.id)}
        bpm={lesson.bpm}
        minutes={lesson.minutes}
        tex={lesson.tex}
        tabUrl={assetUrl(lesson.tabFile)}
        stave={lesson.stave}
        kind={lesson.kind}
        readBars={lesson.readBars}
        improvBars={lesson.improvBars}
        chords={lesson.chords}
        title={lesson.title}
        parts={lesson.parts}
        bpmAraligi={lesson.bpmRange}
        kademeler={lesson.kind === "sinav" ? lesson.examTiers?.map((bpm, i) => ({ ad: lesson.examTierNames?.[i] ?? `${i + 1}. kademe`, bpm })) : undefined}
        guitarProgram={gitarProgrami(lesson.tips, course.slug)}
        defter={{ kurs: course.cardTitle ?? course.title, href: `/calis/${course.slug}/${encodeURIComponent(lesson.id)}` }}
        baslik={
          // Kompakt başlık: küçük simge, kurs adı, ders adı ve kısa açıklama; tab ekranın üstüne yakın başlar
          <header className="flex min-w-0 items-start gap-3.5">
            <UygulamaSimgesi simge={dersSimgesi(dersTuru(lesson), course.slug)} boyut={44} etiket={DERS_TURU_ADI[dersTuru(lesson) ?? "drill"]} className="mt-0.5" />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-muted">
                <span>{course.cardTitle ?? course.title}</span>
                {(lesson.tex || lesson.tabFile) && (
                  <span className="rounded-full bg-ink/[0.06] px-2 py-px tabular-nums text-text">
                    {lesson.bpmRange ? `${lesson.bpmRange[0]}–${lesson.bpmRange[1]}` : lesson.bpm} BPM
                  </span>
                )}
              </p>
              <h1 className="mt-0.5 text-balance text-[clamp(1.375rem,1.1rem+0.8vw,1.75rem)] font-semibold leading-tight tracking-[-0.015em] text-heading">{lesson.title}</h1>
              {lesson.description && <p className="mt-1 max-w-3xl text-pretty text-[15px] leading-snug text-muted">{lesson.description}</p>}
            </div>
          </header>
        }
      >
        {!!lesson.body?.length && (
          <article className="card max-w-3xl space-y-3 p-6 leading-relaxed sm:p-8">
            {lesson.body.map((para, i) =>
              para.startsWith("## ") ? (
                <h2 key={i} className="pt-2 text-xl font-semibold first:pt-0">
                  {para.slice(3)}
                </h2>
              ) : (
                <p key={i} className="text-muted">
                  {para}
                </p>
              ),
            )}
          </article>
        )}
      </LessonPractice>

      <Bant ton="gri" className="mt-12 space-y-8 pt-12">
      {!!lesson.diagrams?.length && (
        <section className="card p-6" aria-label="Akor şekilleri" data-akor-sekilleri>
          <h2 className="flex items-center gap-2.5 text-[21px] font-semibold">
            <UygulamaSimgesi simge={yerSimgesi("caged")} boyut={32} /> Akor Şekilleri
          </h2>
          <p className="mt-1 text-xs text-muted">Perdeler kalın Mi → ince Mi · ○ açık tel · ✕ çalınmaz · soldaki sayı başlangıç perdesi</p>
          <div className="mt-4 flex flex-wrap gap-4">
            {lesson.diagrams.map((d) => (
              <figure key={`${d.ad}-${d.sekil}`} className="flex w-[104px] flex-col items-center text-center">
                <figcaption className="text-[15px] font-semibold leading-tight">{d.ad}</figcaption>
                <AkorKutusu sekil={d.sekil} boyut={96} />
                <span className="font-mono text-[11px] text-muted">{d.sekil}</span>
                {d.not && <span className="mt-0.5 text-[11px] leading-tight text-muted">{d.not}</span>}
              </figure>
            ))}
          </div>
        </section>
      )}
      {(theory.length > 0 || !!lesson.tips?.length) && (
        <div className="grid gap-4 md:grid-cols-2">
          {theory.length > 0 && (
            <section className="card p-6">
              <h2 className="flex items-center gap-2.5 text-[21px] font-semibold">
                <UygulamaSimgesi simge={yerSimgesi("muzik-bilgisi")} boyut={32} /> Müzik Bilgisi
              </h2>
              <ul className="mt-2 space-y-2 text-sm text-muted">
                {theory.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          )}
          {!!lesson.tips?.length && (
            <section className="card p-6">
              <h2 className="flex items-center gap-2.5 text-[21px] font-semibold">
                <UygulamaSimgesi simge={yerSimgesi("ipucu")} boyut={32} /> İpuçları
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
                {lesson.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <DersAltGezinme anahat={anahat} dersId={lesson.id} />
      </Bant>
    </div>
  );
}
