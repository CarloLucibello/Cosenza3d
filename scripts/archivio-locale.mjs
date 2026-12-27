import { AwsClient } from 'aws4fetch'
import { mkdir, writeFile } from 'node:fs/promises'

const endpoint = 'http://127.0.0.1:54380'
const bucket = 'cosenza3d-test'
const accessKeyId = 'cosenza3d-test'
const secretAccessKey = 'solo-per-questo-collaudo-locale'
const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'us-east-1', retries: 0 })
const address = endpoint + '/' + bucket
const created = await client.fetch(address, { method: 'PUT' })
if (!created.ok) throw new Error(await created.text())
const configured = await client.fetch(address + '?cors', { method: 'PUT', body: `
  <CORSConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
    <CORSRule><AllowedOrigin>http://localhost:5173</AllowedOrigin><AllowedMethod>GET</AllowedMethod><AllowedMethod>PUT</AllowedMethod>
      <AllowedHeader>content-type</AllowedHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule>
  </CORSConfiguration>` })
if (!configured.ok) throw new Error(await configured.text())
await mkdir('.cache', { recursive: true })
await writeFile('.cache/r2-local.env', [
  'R2_ENDPOINT=' + endpoint, 'R2_BUCKET=' + bucket,
  'R2_ACCESS_KEY_ID=' + accessKeyId, 'R2_SECRET_ACCESS_KEY=' + secretAccessKey, '',
].join('\n'), { mode: 0o600 })
console.log('Bucket S3 locale pronto')
