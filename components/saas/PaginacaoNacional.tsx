"use client";

export type PaginacaoNacionalDados = {
  total: number;
  pagina: number;
  paginas: number;
  inicio: number;
  fim: number;
  tamanho: number;
};

function milhar(valor: number): string {
  return valor.toLocaleString("pt-BR");
}

function paginasVisiveis(atual: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const inicio = Math.max(1, Math.min(atual - 2, total - 4));
  return Array.from({ length: 5 }, (_, i) => inicio + i);
}

export function PaginacaoNacional(props: {
  dados: PaginacaoNacionalDados;
  lugar?: string;
  loading?: boolean;
  onPagina: (pagina: number) => void;
}) {
  const { dados } = props;
  const lugar = props.lugar || "Brasil";
  const numeros = paginasVisiveis(dados.pagina, dados.paginas);
  const btn =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-[13px] font-semibold disabled:opacity-40";

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[14px] font-semibold text-zinc-950">
        Mostrando {milhar(dados.inicio)}–{milhar(dados.fim)} de {milhar(dados.total)} lojas no {lugar} · Página {milhar(dados.pagina)} de {milhar(dados.paginas)}
      </p>
      {dados.paginas > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={props.loading || dados.pagina <= 1}
            onClick={() => props.onPagina(dados.pagina - 1)}
            className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
          >
            ← Anterior
          </button>
          {numeros[0] > 1 ? (
            <button
              type="button"
              disabled={props.loading}
              onClick={() => props.onPagina(1)}
              className={`${btn} bg-white text-zinc-700 ring-1 ring-zinc-200`}
            >
              1
            </button>
          ) : null}
          {numeros.map((numero) => (
            <button
              key={numero}
              type="button"
              disabled={props.loading}
              onClick={() => props.onPagina(numero)}
              className={`${btn} ${
                numero === dados.pagina
                  ? "bg-zinc-950 text-white"
                  : "bg-white text-zinc-700 ring-1 ring-zinc-200"
              }`}
            >
              {numero}
            </button>
          ))}
          {numeros[numeros.length - 1] < dados.paginas ? (
            <button
              type="button"
              disabled={props.loading}
              onClick={() => props.onPagina(dados.paginas)}
              className={`${btn} bg-white text-zinc-700 ring-1 ring-zinc-200`}
            >
              {dados.paginas}
            </button>
          ) : null}
          <button
            type="button"
            disabled={props.loading || dados.pagina >= dados.paginas}
            onClick={() => props.onPagina(dados.pagina + 1)}
            className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
          >
            Próxima →
          </button>
        </div>
      ) : null}
    </div>
  );
}
