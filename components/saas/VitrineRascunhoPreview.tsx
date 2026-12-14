export type VitrinePreview = {
  nome: string;
  nicho: string;
  headline: string;
  sobre: string;
  tema: { primaria: string; secundaria: string; fundo: string };
  capa: string;
  categorias: Array<{
    nome: string;
    produtos: Array<{ nome: string; preco: number; descricao: string }>;
  }>;
};

export function VitrineRascunhoPreview(props: { vitrine: VitrinePreview | null }) {
  const vitrine = props.vitrine;
  if (!vitrine?.nome) {
    return (
      <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-[#FAFAFA] p-6 text-center text-[14px] text-zinc-500">
        A prévia da loja aparece aqui depois da primeira leitura do cardápio.
      </div>
    );
  }
  const tema = vitrine.tema;
  return (
    <div
      className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-[0_2px_24px_rgba(24,24,27,0.06)]"
      style={{ background: tema.fundo }}
    >
      <div className="px-5 py-6 text-white" style={{ background: tema.primaria }}>
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
          {vitrine.nicho || "Loja"}
        </p>
        <h3 className="mt-1 text-[22px] font-semibold tracking-tight">{vitrine.nome}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-white/85">
          {vitrine.headline}
        </p>
      </div>
      <div className="space-y-5 px-5 py-5">
        {vitrine.capa ? (
          <p className="text-[12px] leading-relaxed text-zinc-500">{vitrine.capa}</p>
        ) : null}
        {vitrine.sobre ? (
          <p className="text-[14px] leading-relaxed text-zinc-700">{vitrine.sobre}</p>
        ) : null}
        {vitrine.categorias.map((cat) => (
          <section key={cat.nome}>
            <h4 className="text-[13px] font-semibold uppercase tracking-wide" style={{ color: tema.primaria }}>
              {cat.nome}
            </h4>
            <ul className="mt-2 space-y-2">
              {cat.produtos.map((produto) => (
                <li
                  key={`${cat.nome}-${produto.nome}`}
                  className="rounded-2xl border border-zinc-200 bg-white px-3 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[14px] font-semibold text-zinc-950">{produto.nome}</p>
                    <p className="shrink-0 text-[14px] font-semibold" style={{ color: tema.secundaria }}>
                      {produto.preco.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </p>
                  </div>
                  {produto.descricao ? (
                    <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">
                      {produto.descricao}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
