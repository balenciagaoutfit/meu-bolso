/* ============================================================================
   Dados do cliente para a CAKTO

   Regra do Meu Bolso: NENHUM campo é obrigatório para o usuário.
   A API da CAKTO exige name/email/phone/fingerprint/docNumber "na prática".
   Por isso, quando o usuário não informa, geramos valores sintéticos válidos.
   ============================================================================ */

export type CustomerInput = {
  name?: string;
  email?: string;
  phone?: string;
  docNumber?: string;
  fingerprint?: string;
};

export type CaktoCustomer = {
  name: string;
  email: string;
  phone: string;
  fingerprint: string;
  docType: "cpf";
  docNumber: string;
};

/** Gera um CPF válido (apenas para preencher o contrato da CAKTO). */
function generateValidCpf(): string {
  const randomDigit = () => Math.floor(Math.random() * 10);
  const digits: number[] = Array.from({ length: 9 }, randomDigit);

  const calcDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) {
      sum += digits[i] * length + 1 - i;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  const d10 = calcDigit(10);
  digits.push(d10);
  const d11 = calcDigit(11);
  digits.push(d11);

  return digits.join("");
}

export function buildCustomer(input: CustomerInput = {}): CaktoCustomer {
  const suffix = Date.now().toString(36);

  return {
    name: input.name?.trim() || "Cliente Meu Bolso",
    email:
      input.email?.trim() ||
      process.env.CAKTO_DEFAULT_EMAIL ||
      `cliente-${suffix}@meubolso.local`,
    phone: normalizePhone(input.phone) || "5511999999999",
    fingerprint: input.fingerprint?.trim() || `mb_${suffix}_${Math.random().toString(36).slice(2)}`,
    docType: "cpf",
    docNumber: onlyDigits(input.docNumber) || generateValidCpf(),
  };
}

function onlyDigits(value?: string): string {
  return value ? value.replace(/\D/g, "") : "";
}

function normalizePhone(value?: string): string {
  const digits = onlyDigits(value);
  if (!digits) return "";
  return digits.startsWith("55") ? digits : `55${digits}`;
}
