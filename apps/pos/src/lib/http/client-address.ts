/**
 * The rate-limit key for a request. The address is used for nothing else and is never
 * logged (NFR-7).
 *
 * The proxy in front appends the real client to `X-Forwarded-For`, so the trustworthy
 * entry is counted from the right: `trustedProxyHops` = 1 behind Caddy. The leftmost
 * entry is whatever the client chose to send and is never used. With 0 hops (local
 * development, no proxy) every request shares the constant key `local`.
 */
export const LOCAL_CLIENT_KEY = 'local';
const UNKNOWN_CLIENT_KEY = 'unknown';

function normaliseAddress(raw: string): string {
  let address = raw.trim().toLowerCase();
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(address);
  if (bracketed) {
    address = bracketed[1];
  } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(address)) {
    address = address.slice(0, address.lastIndexOf(':'));
  }
  const mappedIpv4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(address);
  if (mappedIpv4) {
    return mappedIpv4[1];
  }
  return address.includes(':') ? ipv6Prefix64(address) : address;
}

/** One household or device usually holds a whole /64, so that is the unit to limit. */
function ipv6Prefix64(address: string): string {
  const [head, tail = ''] = address.split('::');
  const headGroups = head === '' ? [] : head.split(':');
  const tailGroups = tail === '' ? [] : tail.split(':');
  const missing = Math.max(0, 8 - headGroups.length - tailGroups.length);
  const groups = address.includes('::')
    ? [...headGroups, ...Array<string>(missing).fill('0'), ...tailGroups]
    : headGroups;
  const prefix = groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, ''));
  return `${prefix.join(':')}::/64`;
}

export function clientAddressKey(headers: Headers, trustedProxyHops: number): string {
  if (trustedProxyHops <= 0) {
    return LOCAL_CLIENT_KEY;
  }
  const entries = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  const entry = entries[entries.length - trustedProxyHops];
  return entry ? normaliseAddress(entry) : UNKNOWN_CLIENT_KEY;
}
