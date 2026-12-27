import assert from 'node:assert/strict'
import test from 'node:test'
import { deviceInfo } from '../src/prestazioni.ts'

const android = 'Mozilla/5.0 (Linux; Android 10; K) Chrome/150.0.0.0 Mobile Safari/537.36'

test('Su Android il modello e le versioni vengono dai dati forniti dal browser', async () => {
  const userAgentData = {
    platform: 'Android',
    async getHighEntropyValues() {
      return {
        model: 'Pixel 10a', platformVersion: '17.0.0',
        fullVersionList: [
          { brand: 'Chromium', version: '150.0.1.1' },
          { brand: 'Not A Brand', version: '99' },
          { brand: 'Google Chrome', version: '150.0.1.2' },
        ],
      }
    },
  }
  assert.deepEqual(await deviceInfo({ userAgent: android, userAgentData }), {
    model: 'Pixel 10a', system: 'Android 17', browser: 'Chrome 150.0.1.2',
  })
})

test('Se Chrome nasconde il modello, il riepilogo evita i valori fittizi Android 10 e K', async () => {
  const denied = { platform: 'Android', async getHighEntropyValues() { throw new Error('Accesso negato') } }
  for (const userAgentData of [undefined, denied]) {
    assert.deepEqual(await deviceInfo({ userAgent: android, userAgentData }), {
      model: 'Non disponibile', system: 'Android', browser: 'Chrome 150',
    })
  }
})

test('Safari riporta iPhone senza inventare la generazione del telefono', async () => {
  const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Version/18.5 Mobile/15E148 Safari/604.1'
  assert.deepEqual(await deviceInfo({ userAgent }), { model: 'iPhone', system: 'iOS 18.5', browser: 'Safari 18.5' })
})
