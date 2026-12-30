# Materiali fotografici per gli isolati

> I comandi e le pagine citati qui esistevano fino al [commit f2e91d0](https://github.com/CarloLucibello/Cosenza3d/tree/f2e91d0). Oggi c’è la [Regia](../regia.md).

Riunisci in una ricetta JSON i ritagli di una foto pubblica del [catalogo](../riferimenti/README.md). Ogni superficie genera una propria tavola WebP. La foto viene verificata e decodificata una volta per ricetta.

```sh
npm run riferimenti -- --scarica seta-fronti
node scripts/materiali/isolati.mjs percorso/ricetta.json
```

L'output va in `.cache/materiali/<id>/`. Per ogni superficie il JPEG di verifica mostra i campioni in verde e le esclusioni in rosso. Apri il WebP per controllare uniformità, grana e colore. `campioni.json` registra i campioni scelti, il digest, la provenienza e la licenza. Conserva tali crediti e le trasformazioni applicate se usi una tavola nel gioco. L'attribuzione dell'intonaco di Seta è in [public/data/README.txt](../../public/data/README.txt).

Scegli `ritaglio` in pixel della foto originale, come `[x, y, larghezza, altezza]`. Ogni maschera usa coordinate locali al ritaglio, nel formato `[x sinistra, x destra, y alto sinistra, y basso sinistra, y alto destra, y basso destra]`. Escludi angoli, aperture, ombre nette e ostacoli. Per cercare ritagli simili indica un `seme` di almeno 4 px per lato e il `numero` massimo di campioni. Controlla la proposta. Per fissare i campioni approvati, copia la lista in `maschere` e togli `seme` e `numero`. La griglia riusa i campioni disponibili fino a riempire tutti i tasselli. Il `colore` è il riferimento sRGB su cui la tavola compensa la luce e bilancia la grana.

Il comando accetta CC0, pubblico dominio dichiarato, CC BY e CC BY-SA registrati nel catalogo. Gli scatti di controllo nei manifesti [dei fronti](fronti.json) e degli isolati, le licenze ignote e le immagini con digest diverso vengono rifiutati. Usa le foto della raccolta privata nel loro archivio autorizzato.

## Esempio dal Lungocrati de Seta

```json
{
  "id": "seta-anteprima",
  "zona": "rive-e-fondovalle",
  "foto": "seta-fronti",
  "sha256": "10df17404c4b6174130034e85aee3f43ab7178300369240a23bfec3a51b3f7a2",
  "superfici": [
    {
      "id": "intonaco",
      "ritaglio": [487, 461, 200, 190],
      "seme": [7, 28, 97, 145, 97, 145],
      "numero": 6,
      "escludi": [
        [0, 5, 0, 189, 0, 189], [30, 60, 0, 189, 0, 189],
        [62, 102, 0, 189, 0, 189], [146, 180, 0, 189, 0, 189],
        [99, 135, 0, 47, 0, 47], [176, 199, 57, 90, 57, 90]
      ],
      "colore": [218, 218, 218],
      "griglia": {"colonne": 8, "righe": 4, "larghezza": 24, "altezza": 48, "spostamenti": [0, 1, 4, 1]},
      "velatura": 0.36
    },
    {
      "id": "intonaco-destro",
      "ritaglio": [598, 526, 24, 51],
      "maschere": [[1, 22, 1, 49, 1, 49]],
      "colore": [216, 212, 204],
      "griglia": {"colonne": 1, "righe": 1, "larghezza": 24, "altezza": 48, "bordo": 1}
    }
  ]
}
```

Le dimensioni della griglia sono in pixel per tassello. `bordo` duplica i pixel sui margini. `spostamenti` indica la rotazione orizzontale in tasselli di ciascuna riga. `velatura` miscela il risultato con il colore medio in proporzione da 0 a 1. I tre parametri sono facoltativi.

Il comando storico `node scripts/seta.mjs` rigenera `public/data/seta.webp` dalla ricetta dell'intonaco e resta il punto d'ingresso per l'asset del gioco.
