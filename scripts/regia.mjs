// The maintainer's app. Guide in docs/regia.md.
import { parseArgs } from 'node:util'
import { avvia } from './regia/server.mjs'

const { values: { porta } } = parseArgs({ options: { porta: { type: 'string', default: '4390' } } })
try {
  const { indirizzo, chiudi } = await avvia({ porta: +porta })
  console.log(`Regia di Cosenza3d\n\n  ${indirizzo}\n\nCtrl+C per chiudere. Le letture riprendono da dove erano.`)
  for (const segnale of ['SIGINT', 'SIGTERM']) process.once(segnale, () => void chiudi().finally(() => process.exit(0)))
} catch (e) { console.error(e.message); process.exitCode = 1 }
