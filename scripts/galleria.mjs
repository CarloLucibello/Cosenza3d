const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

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

function section(place, zone) {
  const view = place.game ? `<a href="viste/${place.id}.jpg"><img src="viste/${place.id}.jpg" loading="lazy" alt="Vista di gioco"></a>
    <a href="${escape(place.game)}">Apri nel gioco</a> · ${place.shots.length === 1 ? '1 immagine' : place.shots.length + ' immagini'}` : 'Vista di gioco da individuare'
  return `<section id="${place.id}">
    <aside><a href="#indice">↑ Indice</a> · ${escape(zone)}
      <h2>${escape(place.nome)}</h2>
      ${view}
      <p><b>Sul posto</b> · ${escape(place.sopralluogo)}</p>
    </aside>
    <div>${place.shots.map(photo).join('\n')}</div>
  </section>`
}

export function render(groups, count) {
  const links = groups.map(g => `<div><h2>${escape(g.name)}</h2>
    ${g.places.map(l => `<a href="#${l.id}">${escape(l.nome)}</a>`).join('<br>')}</div>`)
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
  @media(max-width:760px){section{display:block}aside{position:static;margin-bottom:1.5rem}}
</style>
<header id="indice"><h1>Cosenza3d · Confronti fotografici</h1>
  <p>${count === 1 ? '1 immagine locale' : count + ' immagini locali'}. Scegli un luogo e apri le foto per vederle a piena risoluzione. L’inquadratura del gioco può differire da quella del fotografo.</p>
  <nav>${links.join('\n')}</nav>
</header>
<main>${groups.flatMap(g => g.places.map(l => section(l, g.name))).join('\n')}</main>
</html>`
}
