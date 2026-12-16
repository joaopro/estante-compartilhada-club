export const PHONE_COUNTRIES = [
  { code: "BR", name: "Brasil", dial: "55", flag: "🇧🇷" },
  { code: "US", name: "Estados Unidos", dial: "1", flag: "🇺🇸" },
  { code: "CA", name: "Canadá", dial: "1", flag: "🇨🇦" },
  { code: "PT", name: "Portugal", dial: "351", flag: "🇵🇹" },
  { code: "GB", name: "Reino Unido", dial: "44", flag: "🇬🇧" },
  { code: "ES", name: "Espanha", dial: "34", flag: "🇪🇸" },
  { code: "FR", name: "França", dial: "33", flag: "🇫🇷" },
  { code: "DE", name: "Alemanha", dial: "49", flag: "🇩🇪" },
  { code: "IT", name: "Itália", dial: "39", flag: "🇮🇹" },
  { code: "AR", name: "Argentina", dial: "54", flag: "🇦🇷" },
  { code: "CL", name: "Chile", dial: "56", flag: "🇨🇱" },
  { code: "UY", name: "Uruguai", dial: "598", flag: "🇺🇾" },
  { code: "PY", name: "Paraguai", dial: "595", flag: "🇵🇾" },
  { code: "MX", name: "México", dial: "52", flag: "🇲🇽" },
  { code: "JP", name: "Japão", dial: "81", flag: "🇯🇵" },
] as const;

export function phoneCountry(code: string) {
  return PHONE_COUNTRIES.find((country) => country.code === code) ?? PHONE_COUNTRIES[0];
}

export function parseStoredPhone(value: string | null | undefined) {
  const digits = (value ?? "").replace(/\D/g, "");
  const country = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length)
    .find((item) => digits.startsWith(item.dial) && digits.length > item.dial.length);
  if (!country) return { countryCode: "BR", national: digits.startsWith("55") ? digits.slice(2) : digits };
  return { countryCode: country.code, national: digits.slice(country.dial.length) };
}

export function formatBrazilLocalPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 9);
  if (digits.length <= 4) return digits;
  return digits.length <= 8
    ? `${digits.slice(0, 4)}-${digits.slice(4)}`
    : `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function formatNationalPhone(value: string, countryCode: string) {
  const digits = value.replace(/\D/g, "").slice(0, 15);
  if (countryCode === "US" || countryCode === "CA") {
    return digits.length <= 3 ? digits : digits.length <= 6
      ? `(${digits.slice(0, 3)}) ${digits.slice(3)}`
      : `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }
  return digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
}

/** The number as it is saved: "+", the country code and the digits. */
export function toE164(countryCode: string, national: string): string {
  return `+${phoneCountry(countryCode).dial}${national.replace(/\D/g, "")}`;
}

/** Why a phone number cannot be saved, or null when it can. The phone is required. */
export function phoneProblem(countryCode: string, national: string): string | null {
  const digits = national.replace(/\D/g, "");
  if (!digits) return "Informe o seu número de telefone.";
  if (countryCode === "BR") {
    if (digits.length < 2) return "Informe o DDD com 2 dígitos.";
    const local = digits.length - 2;
    if (local !== 8 && local !== 9) return "O número deve ter 8 ou 9 dígitos, além do DDD.";
    return null;
  }
  const total = phoneCountry(countryCode).dial.length + digits.length;
  if (total < 10 || total > 15) return "Confira o número: ele parece incompleto.";
  return null;
}
