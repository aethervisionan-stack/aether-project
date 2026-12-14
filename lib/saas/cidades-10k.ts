import { foldLocal, registrarCidades } from "@/lib/saas/estado-loja";

export type Cidade10k = {
  cidade: string;
  uf: string;
  lat: number;
  lon: number;
};

/** 27 capitais + 93 polos do interior. Centros urbanos para a grade de 18 km. */
export const CIDADES_10K: readonly Cidade10k[] = [
  { cidade: "Rio Branco", uf: "AC", lat: -9.974, lon: -67.81 },
  { cidade: "Maceió", uf: "AL", lat: -9.666, lon: -35.735 },
  { cidade: "Macapá", uf: "AP", lat: 0.035, lon: -51.07 },
  { cidade: "Manaus", uf: "AM", lat: -3.119, lon: -60.022 },
  { cidade: "Salvador", uf: "BA", lat: -12.977, lon: -38.501 },
  { cidade: "Fortaleza", uf: "CE", lat: -3.732, lon: -38.527 },
  { cidade: "Brasília", uf: "DF", lat: -15.794, lon: -47.882 },
  { cidade: "Vitória", uf: "ES", lat: -20.319, lon: -40.338 },
  { cidade: "Goiânia", uf: "GO", lat: -16.686, lon: -49.264 },
  { cidade: "São Luís", uf: "MA", lat: -2.53, lon: -44.307 },
  { cidade: "Cuiabá", uf: "MT", lat: -15.601, lon: -56.097 },
  { cidade: "Campo Grande", uf: "MS", lat: -20.469, lon: -54.62 },
  { cidade: "Belo Horizonte", uf: "MG", lat: -19.917, lon: -43.934 },
  { cidade: "Belém", uf: "PA", lat: -1.456, lon: -48.504 },
  { cidade: "João Pessoa", uf: "PB", lat: -7.12, lon: -34.845 },
  { cidade: "Curitiba", uf: "PR", lat: -25.429, lon: -49.267 },
  { cidade: "Recife", uf: "PE", lat: -8.054, lon: -34.881 },
  { cidade: "Teresina", uf: "PI", lat: -5.089, lon: -42.802 },
  { cidade: "Rio de Janeiro", uf: "RJ", lat: -22.907, lon: -43.173 },
  { cidade: "Natal", uf: "RN", lat: -5.794, lon: -35.211 },
  { cidade: "Porto Alegre", uf: "RS", lat: -30.034, lon: -51.217 },
  { cidade: "Porto Velho", uf: "RO", lat: -8.761, lon: -63.9 },
  { cidade: "Boa Vista", uf: "RR", lat: 2.823, lon: -60.676 },
  { cidade: "Florianópolis", uf: "SC", lat: -27.595, lon: -48.548 },
  { cidade: "São Paulo", uf: "SP", lat: -23.551, lon: -46.633 },
  { cidade: "Aracaju", uf: "SE", lat: -10.947, lon: -37.073 },
  { cidade: "Palmas", uf: "TO", lat: -10.249, lon: -48.324 },
  { cidade: "Campinas", uf: "SP", lat: -22.906, lon: -47.061 },
  { cidade: "Guarulhos", uf: "SP", lat: -23.454, lon: -46.533 },
  { cidade: "São Bernardo do Campo", uf: "SP", lat: -23.694, lon: -46.565 },
  { cidade: "Santo André", uf: "SP", lat: -23.664, lon: -46.538 },
  { cidade: "Osasco", uf: "SP", lat: -23.532, lon: -46.792 },
  { cidade: "São José dos Campos", uf: "SP", lat: -23.189, lon: -45.884 },
  { cidade: "Ribeirão Preto", uf: "SP", lat: -21.178, lon: -47.81 },
  { cidade: "Sorocaba", uf: "SP", lat: -23.502, lon: -47.458 },
  { cidade: "Santos", uf: "SP", lat: -23.961, lon: -46.333 },
  { cidade: "Bauru", uf: "SP", lat: -22.315, lon: -49.061 },
  { cidade: "Piracicaba", uf: "SP", lat: -22.734, lon: -47.648 },
  { cidade: "Jundiaí", uf: "SP", lat: -23.186, lon: -46.884 },
  { cidade: "Franca", uf: "SP", lat: -20.539, lon: -47.401 },
  { cidade: "Presidente Prudente", uf: "SP", lat: -22.121, lon: -51.389 },
  { cidade: "Marília", uf: "SP", lat: -22.214, lon: -49.946 },
  { cidade: "Araçatuba", uf: "SP", lat: -21.208, lon: -50.433 },
  { cidade: "São José do Rio Preto", uf: "SP", lat: -20.812, lon: -49.376 },
  { cidade: "Mauá", uf: "SP", lat: -23.668, lon: -46.461 },
  { cidade: "Diadema", uf: "SP", lat: -23.686, lon: -46.623 },
  { cidade: "Mogi das Cruzes", uf: "SP", lat: -23.523, lon: -46.188 },
  { cidade: "Taubaté", uf: "SP", lat: -23.026, lon: -45.556 },
  { cidade: "Limeira", uf: "SP", lat: -22.565, lon: -47.402 },
  { cidade: "Americana", uf: "SP", lat: -22.739, lon: -47.331 },
  { cidade: "Araraquara", uf: "SP", lat: -21.794, lon: -48.176 },
  { cidade: "São Vicente", uf: "SP", lat: -23.963, lon: -46.392 },
  { cidade: "Praia Grande", uf: "SP", lat: -24.006, lon: -46.413 },
  { cidade: "Niterói", uf: "RJ", lat: -22.883, lon: -43.104 },
  { cidade: "Duque de Caxias", uf: "RJ", lat: -22.786, lon: -43.312 },
  { cidade: "Nova Iguaçu", uf: "RJ", lat: -22.759, lon: -43.451 },
  { cidade: "Campos dos Goytacazes", uf: "RJ", lat: -21.755, lon: -41.324 },
  { cidade: "Petrópolis", uf: "RJ", lat: -22.505, lon: -43.179 },
  { cidade: "São Gonçalo", uf: "RJ", lat: -22.827, lon: -43.054 },
  { cidade: "Belford Roxo", uf: "RJ", lat: -22.764, lon: -43.399 },
  { cidade: "Volta Redonda", uf: "RJ", lat: -22.523, lon: -44.104 },
  { cidade: "Uberlândia", uf: "MG", lat: -18.918, lon: -48.277 },
  { cidade: "Contagem", uf: "MG", lat: -19.932, lon: -44.054 },
  { cidade: "Juiz de Fora", uf: "MG", lat: -21.764, lon: -43.35 },
  { cidade: "Betim", uf: "MG", lat: -19.968, lon: -44.198 },
  { cidade: "Montes Claros", uf: "MG", lat: -16.735, lon: -43.862 },
  { cidade: "Uberaba", uf: "MG", lat: -19.748, lon: -47.932 },
  { cidade: "Ribeirão das Neves", uf: "MG", lat: -19.767, lon: -44.087 },
  { cidade: "Governador Valadares", uf: "MG", lat: -18.851, lon: -41.949 },
  { cidade: "Ipatinga", uf: "MG", lat: -19.469, lon: -42.537 },
  { cidade: "Sete Lagoas", uf: "MG", lat: -19.466, lon: -44.247 },
  { cidade: "Londrina", uf: "PR", lat: -23.304, lon: -51.169 },
  { cidade: "Maringá", uf: "PR", lat: -23.421, lon: -51.933 },
  { cidade: "Ponta Grossa", uf: "PR", lat: -25.095, lon: -50.162 },
  { cidade: "Cascavel", uf: "PR", lat: -24.958, lon: -53.459 },
  { cidade: "São José dos Pinhais", uf: "PR", lat: -25.535, lon: -49.206 },
  { cidade: "Foz do Iguaçu", uf: "PR", lat: -25.547, lon: -54.588 },
  { cidade: "Colombo", uf: "PR", lat: -25.292, lon: -49.224 },
  { cidade: "Guarapuava", uf: "PR", lat: -25.391, lon: -51.462 },
  { cidade: "Caxias do Sul", uf: "RS", lat: -29.168, lon: -51.179 },
  { cidade: "Canoas", uf: "RS", lat: -29.918, lon: -51.184 },
  { cidade: "Pelotas", uf: "RS", lat: -31.765, lon: -52.337 },
  { cidade: "Santa Maria", uf: "RS", lat: -29.684, lon: -53.807 },
  { cidade: "Gravataí", uf: "RS", lat: -29.944, lon: -50.992 },
  { cidade: "Novo Hamburgo", uf: "RS", lat: -29.688, lon: -51.133 },
  { cidade: "São Leopoldo", uf: "RS", lat: -29.76, lon: -51.147 },
  { cidade: "Rio Grande", uf: "RS", lat: -32.035, lon: -52.099 },
  { cidade: "Passo Fundo", uf: "RS", lat: -28.263, lon: -52.409 },
  { cidade: "Joinville", uf: "SC", lat: -26.305, lon: -48.846 },
  { cidade: "Blumenau", uf: "SC", lat: -26.919, lon: -49.066 },
  { cidade: "Chapecó", uf: "SC", lat: -27.101, lon: -52.616 },
  { cidade: "Itajaí", uf: "SC", lat: -26.908, lon: -48.662 },
  { cidade: "Criciúma", uf: "SC", lat: -28.678, lon: -49.37 },
  { cidade: "Balneário Camboriú", uf: "SC", lat: -26.991, lon: -48.635 },
  { cidade: "Jaraguá do Sul", uf: "SC", lat: -26.486, lon: -49.067 },
  { cidade: "Lages", uf: "SC", lat: -27.816, lon: -50.326 },
  { cidade: "Feira de Santana", uf: "BA", lat: -12.266, lon: -38.966 },
  { cidade: "Vitória da Conquista", uf: "BA", lat: -14.861, lon: -40.844 },
  { cidade: "Camaçari", uf: "BA", lat: -12.698, lon: -38.324 },
  { cidade: "Itabuna", uf: "BA", lat: -14.786, lon: -39.28 },
  { cidade: "Juazeiro", uf: "BA", lat: -9.416, lon: -40.503 },
  { cidade: "Lauro de Freitas", uf: "BA", lat: -12.894, lon: -38.327 },
  { cidade: "Ilhéus", uf: "BA", lat: -14.789, lon: -39.05 },
  { cidade: "Aparecida de Goiânia", uf: "GO", lat: -16.82, lon: -49.244 },
  { cidade: "Anápolis", uf: "GO", lat: -16.328, lon: -48.953 },
  { cidade: "Rio Verde", uf: "GO", lat: -17.798, lon: -50.918 },
  { cidade: "Luziânia", uf: "GO", lat: -16.253, lon: -47.95 },
  { cidade: "Jaboatão dos Guararapes", uf: "PE", lat: -8.113, lon: -35.015 },
  { cidade: "Olinda", uf: "PE", lat: -8.009, lon: -34.855 },
  { cidade: "Caruaru", uf: "PE", lat: -8.284, lon: -35.97 },
  { cidade: "Petrolina", uf: "PE", lat: -9.389, lon: -40.503 },
  { cidade: "Paulista", uf: "PE", lat: -7.941, lon: -34.873 },
  { cidade: "Caucaia", uf: "CE", lat: -3.736, lon: -38.653 },
  { cidade: "Juazeiro do Norte", uf: "CE", lat: -7.213, lon: -39.315 },
  { cidade: "Maracanaú", uf: "CE", lat: -3.877, lon: -38.626 },
  { cidade: "Sobral", uf: "CE", lat: -3.689, lon: -40.349 },
  { cidade: "Ananindeua", uf: "PA", lat: -1.366, lon: -48.372 },
  { cidade: "Imperatriz", uf: "MA", lat: -5.526, lon: -47.492 },
  { cidade: "Campina Grande", uf: "PB", lat: -7.23, lon: -35.881 },
  { cidade: "Mossoró", uf: "RN", lat: -5.188, lon: -37.344 },
];

registrarCidades(CIDADES_10K.map((cidade) => ({ nome: cidade.cidade, uf: cidade.uf })));

export function cidadeCanonico(valor: string): string {
  const alvo = foldLocal(valor);
  if (!alvo) return "";
  const exato = CIDADES_10K.find((cidade) => foldLocal(cidade.cidade) === alvo);
  return exato?.cidade || String(valor || "").trim();
}

/** Capitais e interiores alternados, para o coletor cobrir todos os estados antes de encher um só. */
export function cidadesEmRodizio(): Cidade10k[] {
  const grupos = new Map<string, Cidade10k[]>();
  for (const cidade of CIDADES_10K) {
    const lista = grupos.get(cidade.uf) || [];
    lista.push(cidade);
    grupos.set(cidade.uf, lista);
  }
  const ufs = [...grupos.keys()];
  const saida: Cidade10k[] = [];
  let volta = 0;
  while (saida.length < CIDADES_10K.length) {
    let avancou = false;
    for (const uf of ufs) {
      const item = grupos.get(uf)?.[volta];
      if (item) {
        saida.push(item);
        avancou = true;
      }
    }
    if (!avancou) break;
    volta += 1;
  }
  return saida;
}
