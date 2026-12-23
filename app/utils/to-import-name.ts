/**
 * Names that an import of a module cannot take: the reserved words, and
 * `defineConfig`, which the configuration imports from Mootant.
 */
const TAKEN_NAMES = new Set([
  'defineConfig',
  'implements',
  'instanceof',
  'arguments',
  'interface',
  'protected',
  'continue',
  'debugger',
  'function',
  'default',
  'extends',
  'finally',
  'package',
  'private',
  'delete',
  'export',
  'import',
  'public',
  'return',
  'static',
  'switch',
  'typeof',
  'await',
  'break',
  'catch',
  'class',
  'const',
  'false',
  'super',
  'throw',
  'while',
  'yield',
  'case',
  'else',
  'enum',
  'eval',
  'null',
  'this',
  'true',
  'void',
  'with',
  'for',
  'let',
  'new',
  'try',
  'var',
  'do',
  'if',
  'in',
])

/**
 * Picks the name of the plugin in examples of `import`: the name of its export,
 * or the namespace as a JavaScript name for a default export and for an export
 * whose name is only a string, as `export { plugin as 'react-native' }` allows.
 * A name that an import cannot take gets `Plugin` at the end: `enum` becomes
 * `enumPlugin`.
 *
 * @param exportName - Name of the export, or null for the default export.
 * @param namespace - Namespace of the plugin.
 * @returns Name that the examples give the plugin.
 */
export function toImportName(
  exportName: string | null,
  namespace: string,
): string {
  let name =
    (
      exportName !== null &&
      /^[\p{ID_Start}$_][\p{ID_Continue}$\u{200C}\u{200D}]*$/u.test(exportName)
    ) ?
      exportName
    : namespace.replaceAll(/-(?<letter>.)/gu, (_, letter: string) =>
        letter.toUpperCase(),
      )
  return TAKEN_NAMES.has(name) ? `${name}Plugin` : name
}
