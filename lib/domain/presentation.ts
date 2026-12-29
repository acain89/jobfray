/** Display only: canonical storage and provider contracts remain unchanged. */
export function usPhoneDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}
export function formatPhone(value: string): string {
  if (!value) return "";
  const digits = usPhoneDigits(value);
  if (digits.length > 10 || /[^\d\s()+.\-]/.test(value)) return value;
  if (digits.length <= 3) return digits ? "(" + digits : "";
  if (digits.length <= 6) return "(" + digits.slice(0, 3) + ") " + digits.slice(3);
  return "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6);
}
export function displayPhone(value: string): string {
  return usPhoneDigits(value).length === 10 ? formatPhone(value) : value;
}
export function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[2]}/${match[3]}/${match[1]}` : value;
}
export function displayInstant(value: string | number | Date, timeZone: string, weekday = false): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, ...(weekday ? { weekday: "long" as const } : {}), month: "2-digit", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(value));
}
export function displayDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return [hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "", rest ? `${rest} ${rest === 1 ? "minute" : "minutes"}` : ""].filter(Boolean).join(" ") || "0 minutes";
}
