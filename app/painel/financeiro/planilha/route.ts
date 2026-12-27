import type { NextRequest } from "next/server";
import { Recusa } from "@/lib/painel/comum";
import { lerPlanilha } from "@/lib/painel/dados";

/** "Baixar planilha": /painel/financeiro/planilha?mes=2026-11 */
export async function GET(req: NextRequest) {
  const mes = req.nextUrl.searchParams.get("mes") ?? "";
  try {
    return new Response(await lerPlanilha(mes), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rebel-${mes}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof Recusa) return new Response(e.message, { status: 400 });
    throw e;
  }
}
