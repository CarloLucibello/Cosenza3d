import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

/** Include the code actually loaded by Node in each cache key. */
export const sorgente = nome => relative(root, fileURLToPath(import.meta.resolve('#city3d/' + nome)))

export const coordinate = ['dati/coordinate.json', 'src/coordinate.ts', sorgente('geo/utm')]
