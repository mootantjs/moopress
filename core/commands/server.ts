/**
 * Settings of a server.
 */
export interface ServerOptions {
  /**
   * Whether the server listens on all addresses, not only on localhost.
   */
  host?: boolean

  /**
   * Whether the server opens the site in the browser.
   */
  open?: boolean

  /**
   * Port of the server. Default: 4321, or the next free one.
   */
  port?: number
}

/**
 * Running development or preview server.
 */
export interface Server {
  /**
   * Stops the server.
   */
  stop(): Promise<void>

  /**
   * Address of the home page, such as `http://localhost:4321/`.
   */
  url: string
}

/**
 * Builds the address of the home page of a server.
 *
 * @param port - Port the server listens on.
 * @param base - Path the site is served under.
 * @returns The address on localhost.
 */
export function getServerUrl(port: number, base: string): string {
  return `http://localhost:${port}${base}`
}
