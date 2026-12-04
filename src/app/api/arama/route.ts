import { getAramaDizini } from "@/lib/arama-veri";

export const dynamic = "force-dynamic";

/** Genel aramanın dizini (Ctrl/⌘+K): istemci ilk açılışta bir kez alır, süzmeyi kendisi yapar */
export async function GET() {
  return Response.json(await getAramaDizini());
}
