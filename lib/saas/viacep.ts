/** ViaCEP helpers — https://viacep.com.br/ws/{cep}/json/ */

export type ViaCepResult = {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  complemento?: string;
  erro?: boolean;
};

/** Alias used by the clean create wizard. */
export type ViaCepAddress = ViaCepResult;

export function digitsOnlyCep(value: string): string {
  return String(value || "").replace(/\D+/g, "").slice(0, 8);
}

/** Mask 00000-000 while typing. */
export function maskCep(value: string): string {
  const d = digitsOnlyCep(value);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function formatCepDisplay(value: string): string {
  const d = digitsOnlyCep(value);
  if (d.length !== 8) return maskCep(d);
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export async function fetchViaCep(
  cep: string,
  signal?: AbortSignal,
): Promise<ViaCepResult | null> {
  const d = digitsOnlyCep(cep);
  if (d.length !== 8) return null;
  const res = await fetch(`https://viacep.com.br/ws/${d}/json/`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as ViaCepResult;
  if (!data || data.erro) return null;
  return {
    cep: formatCepDisplay(data.cep || d),
    logradouro: String(data.logradouro || "").trim(),
    bairro: String(data.bairro || "").trim(),
    localidade: String(data.localidade || "").trim(),
    uf: String(data.uf || "")
      .trim()
      .toUpperCase(),
    complemento: String(data.complemento || "").trim() || undefined,
  };
}

/** Wizard-friendly alias with a short timeout. */
export async function lookupViaCep(
  cepRaw: string,
): Promise<ViaCepAddress | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    return await fetchViaCep(cepRaw, controller.signal);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function formatCidadeUf(localidade: string, uf: string): string {
  const city = String(localidade || "").trim();
  const state = String(uf || "")
    .trim()
    .toUpperCase();
  if (city && state) return `${city}, ${state}`;
  return city || state;
}

export type PickupAddressParts = {
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  uf: string;
  numero: string;
  complemento: string;
};

export function emptyPickupAddress(): PickupAddressParts {
  return {
    cep: "",
    rua: "",
    bairro: "",
    cidade: "",
    uf: "",
    numero: "",
    complemento: "",
  };
}

/** Compose a single line for Uber / storage. */
export function composePickupAddressLine(parts: PickupAddressParts): string {
  const street = [parts.rua.trim(), parts.numero.trim()]
    .filter(Boolean)
    .join(", ");
  const comp = parts.complemento.trim();
  const mid = [street, comp, parts.bairro.trim()].filter(Boolean).join(" — ");
  const cityUf = [parts.cidade.trim(), parts.uf.trim()]
    .filter(Boolean)
    .join(" / ");
  const cep = formatCepDisplay(parts.cep);
  return [mid, cityUf, cep ? `CEP ${cep}` : ""].filter(Boolean).join(", ");
}

/** Best-effort parse of a previously saved free-text address. */
export function parsePickupAddressLine(
  line: string | null | undefined,
): PickupAddressParts {
  const base = emptyPickupAddress();
  const raw = String(line || "").trim();
  if (!raw) return base;

  const cepMatch = raw.match(/\b(\d{5})-?(\d{3})\b/);
  if (cepMatch) {
    base.cep = `${cepMatch[1]}-${cepMatch[2]}`;
  }

  const ufMatch = raw.match(/\b([A-Z]{2})\b/);
  if (ufMatch) base.uf = ufMatch[1];

  // Keep free-text as rua seed when structured fields are empty.
  if (!base.rua) base.rua = raw.replace(/\s*CEP\s*\d{5}-?\d{3}\s*/i, "").trim();
  return base;
}
