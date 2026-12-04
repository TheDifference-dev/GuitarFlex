import { getYolSirasi } from "@/lib/seviye";

export const dynamic = "force-dynamic";

/** Seviye Yolu'nun ders sırası (ders sayfasındaki "Sıradaki ders" şeridi için; Bugün ve ana sayfa sunucuda alır) */
export async function GET() {
  return Response.json(await getYolSirasi());
}
