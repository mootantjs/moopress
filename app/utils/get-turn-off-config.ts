/**
 * Changes the example of `mootant.config.ts` so it turns one mutator off. A
 * mutator the example turns on gets `'off'` instead. Otherwise the mutator goes
 * into a new `mutators` field before `plugins`, which `getSetup` writes as
 * `plugins: {` with the plugin on the next line, so the presets of `extends`
 * still turn on the others.
 *
 * @param config - Contents of `mootant.config.ts` from `getSetup`.
 * @param id - Full id of the mutator, such as `react/effect-dependencies`.
 * @returns Contents of `mootant.config.ts` with the mutator turned off.
 */
export function getTurnOffConfig(config: string, id: string): string {
  let lines = config.split('\n')
  let setting = `    '${id}': `
  let enabled = lines.indexOf(`${setting}'on',`)
  if (enabled !== -1) {
    return lines.with(enabled, `${setting}'off',`).join('\n')
  }
  return lines
    .toSpliced(
      lines.indexOf('  plugins: {'),
      0,
      '  mutators: {',
      `${setting}'off',`,
      '  },',
    )
    .join('\n')
}
