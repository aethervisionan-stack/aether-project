import { POST as buscarHunterConcorrencia } from "@/app/api/afiliados/hunter-concorrencia/route";

export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(request: Request) {
  return buscarHunterConcorrencia(request);
}
