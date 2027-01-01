// Writes the walls of src/ that come from the records in docs/riferimenti/facciate/.
import { elenco, esportaFile, leggi } from './archivio.mjs'

for (const scheda of elenco().map(id => leggi(id)).filter(s => s.uscita)) console.log(esportaFile(scheda) ? 'uguale' : 'scritto', scheda.uscita)
