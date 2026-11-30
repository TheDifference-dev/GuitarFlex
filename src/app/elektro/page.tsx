import type { Metadata } from "next";
import HomeView, { type CourseSummary } from "@/components/HomeView";
import { flatLessons, lessonKey } from "@/content/courses";
import { getCourses, getSiteTexts } from "@/lib/courses";
import { kursGrubu } from "@/lib/katalog";

export const metadata: Metadata = { title: "Elektro Gitar · Teknik Egzersizler" };

/** Teknik Egzersizler (GuitarBear'deki /pathways karşılığı): 12 elektro teknik kursunun kartları, günlük rutin, şarkılar */
export default async function ElectricPage() {
  const [courses, texts] = await Promise.all([getCourses(), getSiteTexts()]);
  // Yalnız 12 elektro teknik kursu (30.11.2026): Akorlar, Kromatik Isınma, Müzisyenlik ve Stiller Tüm Kurslar'da; bu sayfa
  // "Teknik Egzersizler" adının söylediğini gösterir (Tüm Kurslar ile aynı listeyi tekrar etmez)
  const summaries: CourseSummary[] = courses.filter((c) => kursGrubu(c) === "elektro").map((c) => ({
    slug: c.slug,
    title: c.cardTitle ?? c.title,
    description: c.description,
    kind: c.kind,
    status: c.status,
    keys: flatLessons(c).map((l) => lessonKey(c.slug, l.id)),
  }));
  return <HomeView texts={texts} courses={summaries} eyebrow="Elektro Gitar" />;
}
