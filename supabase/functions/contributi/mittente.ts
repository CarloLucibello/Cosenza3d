// A home or mobile connection usually controls a whole IPv6 /64.
export function network(ip: string | null) {
  const address = ip?.trim().toLowerCase() ?? ''
  if (!address.includes(':')) return address || 'sconosciuta'
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address)
  if (mapped) return mapped[1]
  const [head, tail] = address.split('::')
  const start = head ? head.split(':') : [], end = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length)
  return [...start, ...Array(zeros).fill('0'), ...end].slice(0, 4).map(part => part.replace(/^0+(?=.)/, '')).join(':') + '::/64'
}

export async function senderKey(ip: string | null, secret: string) {
  const text = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = await crypto.subtle.sign('HMAC', key, text.encode('mittente:' + network(ip)))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
