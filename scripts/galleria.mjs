import { griglia, settore } from './settori.mjs'

const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const localLink = l => `<a href="#${l.id}">${escape(l.nome)}</a>`

function photo(p) {
  return `<figure>
    <a href="${p.path}"><img src="${p.path}" loading="lazy" alt="${escape(p.direzione)}"></a>
    <figcaption>
      <b>${p.storica ? 'Archivio · ' : ''}${p.kind}</b> · ${p.date} · ${p.id}
      <p>${escape(p.direzione)} ${escape(p.nota)}</p>
      ${escape(p.autore ?? 'Autore ignoto')} · <a href="${escape(p.url)}">${escape(p.fonte)}</a>${p.licenza ? ' · ' + escape(p.licenza) : ''}
    </figcaption>
  </figure>`
}

function section(place, zone, cell) {
  const view = place.game ? `<a href="viste/${place.id}.jpg"><img src="viste/${place.id}.jpg" loading="lazy" alt="Vista di gioco"></a>
    <a href="${escape(place.game)}">Apri nel gioco</a> · ${place.shots.length === 1 ? '1 immagine' : place.shots.length + ' immagini'}` : 'Vista di gioco da individuare'
  return `<section id="${place.id}">
    <aside><a href="#indice">↑ Indice</a> · ${escape(zone)}
      <h2>${escape(place.nome)}</h2>
      ${view}
      ${cell?.tile && cell.tile !== place ? '<p>Settore · ' + localLink(cell.tile) + '</p>' : ''}
      ${cell?.tile === place && cell.places.length ? '<h3>Nel settore</h3>' + cell.places.map(localLink).join('<br>') : ''}
      <p><b>Sul posto</b> · ${escape(place.sopralluogo)}</p>
    </aside>
    <div>${place.shots.map(photo).join('\n')}</div>
  </section>`
}

function mosaic(cells) {
  const tiles = cells.map(({ key, tile, ground }) => {
    if (!tile) return '<span>' + key.toUpperCase() + '</span>'
    const title = escape(tile.nome) + ' · ' + ground.size + ' foto da terra'
    return `<a href="#${tile.id}" title="${title}" aria-label="${title}">
      <img src="${tile.shots[0].path}" alt="" loading="lazy" decoding="async">
      <span>${key.toUpperCase()} <strong>${ground.size}</strong></span></a>`
  })
  return `<div class="atlas"><div class="grid">${tiles.join('')}</div>
    <div><h2>Esplora la città</h2>
    <p>Il nord è in alto. Scegli un riquadro per confrontare la ripresa dall’alto con il gioco e trovare i luoghi fotografati nel settore.</p>
    <p>Il numero su ogni riquadro conta le foto locali frontali e di scorcio, una volta per settore. Gli scatti storici, i dettagli e le viste dall’alto sono esclusi.</p>
    <p><a href="#luoghi">Scegli per luogo ↓</a></p></div></div>`
}

export function render(groups, count) {
  const subjects = groups.filter(g => g.id !== 'atlante')
  const atlas = groups.find(g => g.id === 'atlante')
  const cells = griglia(subjects.flatMap(g => g.places))
  const byKey = new Map(cells.map(c => [c.key, c]))
  for (const tile of atlas?.places ?? []) byKey.get(tile.key).tile = tile
  const links = subjects.map(g => `<div><h2>${escape(g.name)}</h2>
    ${g.places.map(localLink).join('<br>')}</div>`)
  return `<!doctype html>
<html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cosenza3d · Confronti fotografici</title>
<style>
  body{max-width:1480px;margin:auto;padding:0 3vw;background:#f7f5ef;color:#192838;font:16px/1.5 system-ui,sans-serif}
  h1,h2{line-height:1.15;letter-spacing:-.03em;margin:.55em 0}
  h1{font-size:clamp(2rem,4vw,4rem)} h2{font-size:1.35rem}
  a{color:#006454;text-underline-offset:.18em} a:hover{color:#ae3e08}
  b{color:#913c0d;text-transform:uppercase;font-size:.8rem;letter-spacing:.06em}
  nav,section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:2vw;padding:2rem 0}
  section{grid-template-columns:1fr 1fr;border-top:1px solid #77847c;align-items:start;min-height:80vh}
  aside{position:sticky;top:1rem}
  img{display:block;width:100%;max-height:58vh;object-fit:contain;background:#e8e7e1;margin-bottom:.75rem}
  figure{margin:0 0 3rem} p{margin:.5rem 0} figcaption{overflow-wrap:anywhere}
  .atlas{display:grid;grid-template-columns:minmax(0,720px) minmax(260px,1fr);align-items:center;gap:4vw;margin:2rem 0}
  .grid{display:grid;grid-template-columns:repeat(8,1fr);gap:1px;background:#fff}
  .grid a,.grid>span{display:grid;place-items:center;position:relative;aspect-ratio:1/1.03;background:#e8e7e1}
  .grid img{position:absolute;height:100%;margin:0;object-fit:cover}
  .grid a span{position:absolute;bottom:0;left:0;padding:0 .25em;background:#09262ce0;color:white;font-size:clamp(.65rem,1.3vw,.88rem)}
  .grid strong{color:#ffe28d}
  .grid a:is(:hover,:focus-visible){outline:3px solid #ffc03a;z-index:1}
  @media(max-width:760px){section,.atlas{display:block}aside{position:static;margin-bottom:1.5rem}}
</style>
<header id="indice"><h1>Cosenza3d · Confronti fotografici</h1>
  <p>${count === 1 ? '1 immagine locale' : count + ' immagini locali'}. Scegli un luogo e apri le foto per vederle a piena risoluzione. L’inquadratura del gioco può differire da quella del fotografo.</p>
  ${atlas ? mosaic(cells) : ''}
  <nav id="luoghi">${links.join('\n')}</nav>
</header>
<main>${groups.flatMap(g => g.places.map(l => section(l, g.name, byKey.get(settore(l.punto))))).join('\n')}</main>
</html>`
}
