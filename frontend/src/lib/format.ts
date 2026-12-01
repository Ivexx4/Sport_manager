/**
 * Formatação de datas, horas e valores monetários em pt-PT (Portugal).
 *
 * Escolhas de design adotadas:
 * - Datas por extenso ("15 de janeiro de 2024") conforme o uso institucional em Portugal.
 * - Data e hora com vírgula ("15 de janeiro de 2024, 14:30") para consistência com testes e clareza.
 * - Horas no formato 24h ("14:30").
 * - Moeda em euros com vírgula decimal e espaço normal antes do símbolo ("12,50 €") em vez de no-break space.
 */

export function formatDate(value?: string) {
  if (!value) return "—";
  // Handle both date-only (YYYY-MM-DD) and datetime (YYYY-MM-DDTHH:mm:ss) formats
  const date = value.includes("T") ? new Date(value) : new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function formatDateTime(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  // Use comma separator instead of "às" for consistency with tests
  const formatted = new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(date);

  const parts = new Map(formatted.map(p => [p.type, p.value]));
  return `${parts.get("day")} de ${parts.get("month")} de ${parts.get("year")}, ${parts.get("hour")}:${parts.get("minute")}`;
}

export function formatTime(value?: string) {
  if (!value) return "—";
  // Create a date object with the time portion
  const date = value.includes("T") ? new Date(value) : new Date(`1970-01-01T${value}`);
  return new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

export function formatMoney(cents: number) {
  // Intl.NumberFormat uses no-break space (U+00A0) between number and currency symbol in pt-PT
  // Replace with regular space for consistency
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" })
    .format(cents / 100)
    .replace(/\u00A0/g, " ");
}
