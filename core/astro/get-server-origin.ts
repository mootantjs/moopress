import type { Socket } from 'node:net'

/**
 * Finds the origin of a server on the address that a request came to, which the
 * server always reaches. An IPv4 address on a socket of IPv6 loses its IPv6
 * prefix.
 *
 * @param socket - Socket of the request.
 * @param socket.localAddress - Address of the server, unless the socket is
 *   closed.
 * @param socket.localPort - Number that the server listens on, such as 4321.
 * @returns Origin such as `http://127.0.0.1:4321`.
 */
export function getServerOrigin({
  localAddress = 'localhost',
  localPort,
}: Pick<Socket, 'localAddress' | 'localPort'>): string {
  let host = localAddress.replace(/^::f{4}:(?=[\d.]+$)/u, '')
  return `http://${host.includes(':') ? `[${host}]` : host}:${localPort}`
}
