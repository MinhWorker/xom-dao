import type { IncomingMessage } from 'node:http';

/**
 * The address a request comes from. Render is behind Cloudflare, which sets `CF-Connecting-IP`;
 * `X-Forwarded-For` is not read because a client can put its own addresses in it.
 */
export function clientIp(req: IncomingMessage): string {
  const header = req.headers['cf-connecting-ip'];
  return (typeof header === 'string' && header) || req.socket.remoteAddress || '';
}
