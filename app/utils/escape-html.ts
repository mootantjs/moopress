/**
 * Escapes text for HTML, in element content and in quoted attribute values.
 *
 * @param text - Text to show.
 * @returns Text with `&`, `<`, `>` and `"` escaped.
 */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
