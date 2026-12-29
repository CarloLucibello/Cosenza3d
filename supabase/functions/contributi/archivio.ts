import { AwsClient } from 'aws4fetch'

export type Archive = ReturnType<typeof archive>
export type Upload = { size: number, etag: string, head: Uint8Array }

const uploadSeconds = 900
const readSeconds = 300

export function archive({ endpoint, bucket, accessKeyId, secretAccessKey }: {
  endpoint: string, bucket: string, accessKeyId: string, secretAccessKey: string
}) {
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto', retries: 2 })
  const address = (key: string) => `${endpoint}/${bucket}/${key}`
  async function expect(response: Response, action: string, ...statuses: number[]) {
    if (statuses.includes(response.status)) return response
    await response.body?.cancel()
    throw new Error(`R2 ${action}: ${response.status}`)
  }
  return {
    // Type and size are part of the signature, so R2 rejects any other file.
    async uploadUrl(key: string, type: string, bytes: number) {
      const signed = await client.sign(`${address(key)}?X-Amz-Expires=${uploadSeconds}`, {
        method: 'PUT', headers: { 'content-type': type, 'content-length': String(bytes) },
        aws: { signQuery: true, allHeaders: true },
      })
      return signed.url
    },
    async readUrl(key: string) {
      const signed = await client.sign(`${address(key)}?X-Amz-Expires=${readSeconds}`, {
        method: 'GET', aws: { signQuery: true },
      })
      return signed.url
    },
    async inspect(key: string): Promise<Upload | null> {
      const response = await client.fetch(address(key), { headers: { range: 'bytes=0-15' } })
      if (response.status === 404 || response.status === 416) {
        await response.body?.cancel()
        return null
      }
      await expect(response, 'lettura', 206)
      return {
        size: Number(response.headers.get('content-range')?.split('/')[1]),
        etag: response.headers.get('etag') ?? '',
        head: new Uint8Array(await response.arrayBuffer()),
      }
    },
    async read(key: string, maxBytes: number) {
      const response = await client.fetch(address(key))
      if (response.status === 404) {
        await response.body?.cancel()
        return null
      }
      await expect(response, 'lettura', 200)
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes.length > maxBytes) throw new Error('R2 lettura: file troppo grande')
      return bytes
    },
    // The upload URL is still valid: the etag guarantees that the copy is the inspected file.
    async copy(from: string, to: string, etag: string) {
      const response = await client.fetch(address(to), {
        method: 'PUT', headers: { 'x-amz-copy-source': `/${bucket}/${from}`, 'x-amz-copy-source-if-match': etag },
      })
      await expect(response, 'copia', 200)
      if ((await response.text()).includes('<Error>')) throw new Error('R2 copia: non completata')
    },
    async remove(key: string) {
      const response = await client.fetch(address(key), { method: 'DELETE' })
      await expect(response, 'cancellazione', 204, 404)
    },
  }
}
