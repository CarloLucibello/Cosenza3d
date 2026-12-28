import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseEnv, promisify } from 'node:util'
import { informativa } from '../src/site/impostazioni-raccolta.ts'

const run = promisify(execFile)
const path = name => fileURLToPath(new URL('../' + name, import.meta.url))
const day = ago => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)

test('la bozza dell’informativa è completa e promette la durata effettiva dei backup', () => {
  const dati = informativa(parseEnv(readFileSync(path('docs/informativa.env'), 'utf8')))
  assert.ok(dati)
  const giorni = Number(/^giorni=(\d+)$/m.exec(readFileSync(path('scripts/raccolta/copia-giornaliera.sh'), 'utf8'))[1])
  assert.equal(Number(/altri (\d+) giorni/.exec(dati.conservazione)[1]), giorni + 2)
})

test('la copia giornaliera elimina i vecchi backup solo se tutto è riuscito', async t => {
  const root = mkdtempSync(join(tmpdir(), 'cosenza-backup-'))
  t.after(() => rmSync(root, { recursive: true }))
  const bin = join(root, 'bin'), folder = join(root, 'copie'), log = join(root, 'comandi')
  mkdirSync(bin)
  const command = (name, body) => {
    writeFileSync(join(bin, name), `#!/bin/bash\necho "${name} $*" >> "${log}"\n${body}\n`)
    chmodSync(join(bin, name), 0o755)
  }
  command('pg_dump', 'for a; do [[ $a == --file=* ]] && echo dati > "${a#--file=}"; done; exit 0')
  command('pg_restore', '')
  command('gh', '')
  const old = [`database/raccolta-${day(40)}-043000.dump`, `eliminate/${day(40)}`]
  const recent = [`database/raccolta-${day(20)}-043000.dump`, `eliminate/${day(20)}`]
  mkdirSync(join(folder, 'database'), { recursive: true })
  for (const [dump, deleted] of [old, recent]) {
    writeFileSync(join(folder, dump), 'dati')
    mkdirSync(join(folder, deleted, 'originali'), { recursive: true })
  }
  const copy = () => run('bash', [path('scripts/raccolta/copia-giornaliera.sh')], { env: {
    ...process.env, PATH: bin + ':' + process.env.PATH, BACKUP_CARTELLA: folder, PGSERVICE: 'prova',
    R2_ENDPOINT: 'http://127.0.0.1:1', R2_BUCKET: 'prova', R2_ACCESS_KEY_ID: 'prova', R2_SECRET_ACCESS_KEY: 'segreto-di-prova',
  } })

  command('rclone', 'exit 7')
  await assert.rejects(copy)
  for (const file of [...old, ...recent]) assert.ok(existsSync(join(folder, file)), file)
  assert.doesNotMatch(readFileSync(log, 'utf8'), /^gh /m)

  // A second copy within the same second would find the same name.
  const today = readdirSync(join(folder, 'database')).filter(name => !recent[0].endsWith(name) && !old[0].endsWith(name))
  for (const name of today) rmSync(join(folder, 'database', name))
  command('rclone', '')
  writeFileSync(log, '')
  await copy()
  for (const file of old) assert.ok(!existsSync(join(folder, file)), file)
  for (const file of recent) assert.ok(existsSync(join(folder, file)), file)
  assert.ok(readdirSync(join(folder, 'database')).some(name => name.startsWith('raccolta-' + new Date().getFullYear())))
  const commands = readFileSync(log, 'utf8')
  assert.deepEqual(commands.trim().split('\n').map(line => line.split(' ')[0]), ['pg_dump', 'pg_restore', 'rclone', 'rclone', 'gh'])
  assert.doesNotMatch(commands, /segreto-di-prova/)
})

test('il controllo distingue raccolta spenta, attiva, ferma e backup vecchio', async t => {
  let database = { status: 401, body: { code: '42501' } }
  const server = createServer((request, response) => {
    const { status, body } = request.url.startsWith('/rest/v1/') ? database : { status: 405, body: {} }
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
  }).listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => server.close())
  const check = async env => {
    const result = await run(process.execPath, [path('scripts/raccolta/controlla.mjs')], { env: { RACCOLTA_ATTESA: '0', ...env } })
      .catch(error => error)
    return { code: result.code ?? 0, output: result.stdout }
  }
  const active = { VITE_SUPABASE_URL: `http://127.0.0.1:${server.address().port}/`, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_prova' }
  const hoursAgo = hours => new Date(Date.now() - hours * 3_600_000).toISOString()

  assert.match((await check({})).output, /::notice::/)
  const unregistered = await check(active)
  assert.equal(unregistered.code, 0)
  assert.match(unregistered.output, /::warning::Backup/)
  assert.equal((await check({ ...active, RACCOLTA_ULTIMO_BACKUP: hoursAgo(20) })).code, 0)
  for (const backup of [hoursAgo(60), 'illeggibile']) {
    const stale = await check({ ...active, RACCOLTA_ULTIMO_BACKUP: backup })
    assert.equal(stale.code, 1)
    assert.match(stale.output, /::error::Backup/)
  }
  database = { status: 540, body: {} }
  const paused = await check(active)
  assert.equal(paused.code, 1)
  assert.match(paused.output, /::error::Database: risposta 540/)
})
