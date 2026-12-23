/**
 * Mootant's rule for the names of mutators, presets and namespaces: lowercase
 * letters and digits in groups joined by single hyphens.
 */
const NAME_PATTERN = /^[a-z][\da-z]*(?:-[\da-z]+)*$/u

/**
 * Checks a name against Mootant's rule for names.
 *
 * @param value - Name to check.
 * @returns Whether the name is valid.
 */
export function isName(value: string): boolean {
  return NAME_PATTERN.test(value)
}
