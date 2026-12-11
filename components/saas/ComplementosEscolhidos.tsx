import type { SelectedComplement } from "@/lib/saas/complementos";
import { formatBRL } from "@/lib/saas/commerce";

export function ComplementosEscolhidos({
  rows,
  notes,
}: {
  rows?: SelectedComplement[];
  notes?: string;
}) {
  const list = rows || [];
  if (!list.length && !notes?.trim()) return null;
  let last = "";
  return (
    <div className="mt-1 space-y-0.5 text-[12px] leading-snug text-zinc-600">
      {list.map((row) => {
        const showGroup = row.grupo !== last;
        last = row.grupo;
        const qty = row.qty > 1 ? `${row.qty}× ` : "";
        const price = row.preco > 0 ? ` +${formatBRL(row.preco * row.qty)}` : "";
        return (
          <div key={`${row.grupoId}-${row.opcaoId}`}>
            {showGroup ? (
              <p className="font-semibold text-zinc-800">{row.grupo}</p>
            ) : null}
            <p className="pl-3">
              {qty}
              {row.nome}
              {price}
            </p>
          </div>
        );
      })}
      {notes?.trim() ? <p className="pl-3">Obs.: {notes.trim()}</p> : null}
    </div>
  );
}
