/** Uppercases the first character, e.g. "enero de 2025" → "Enero de 2025". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
