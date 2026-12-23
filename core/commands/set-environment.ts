/**
 * Sets the environment variables that Astro and Vite read. The mode follows the
 * command, whatever `NODE_ENV` the process has, so a server that starts after a
 * build in the same process is not a production site. People run Moopress, not
 * Astro, so the usage reports of Astro and its notice of a new version stay off
 * unless they are asked for.
 *
 * @param mode - Mode of the command.
 */
export function setEnvironment(mode: 'development' | 'production'): void {
  process.env['NODE_ENV'] = mode
  process.env['ASTRO_DISABLE_UPDATE_CHECK'] ??= 'true'
  process.env['ASTRO_TELEMETRY_DISABLED'] ??= '1'
}
