import { api } from './base.js'

let dati
const carica = () => dati ??= api('mappa').then(d => ({
  edifici: d.buildings.map(([id, path, x0, z0, x1, z1]) => ({ id, path: new Path2D(path), box: [x0, z0, x1, z1] })),
  strade: d.roads.map(({ path, width }) => ({ path: new Path2D(path), width })), fiumi: d.rivers.map(({ path, width }) => ({ path: new Path2D(path), width })), luoghi: d.labels,
  vie: new Map(d.vie.map(({ nome, tratti }) => {
    const path = new Path2D()
    for (const t of tratti) t.forEach(([x, z], i) => i ? path.lineTo(x, z) : path.moveTo(x, z))
    const xs = tratti.flat().map(p => p[0]), zs = tratti.flat().map(p => p[1])
    return [nome, { nome, tratti, path, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }]
  })),
})).catch(e => { dati = null; throw e })

function distanza([x, z], tratti) {
  let best = Infinity
  for (const t of tratti) for (let i = 1; i < t.length; i++) {
    const [ax, az] = t[i - 1], [bx, bz] = t[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz
    const k = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0
    best = Math.min(best, Math.hypot(x - ax - k * dx, z - az - k * dz))
  }
  return best
}

// A long street may cross the whole map without a single vertex on screen.
function trattoVisibile(inizio, fine, limiti) {
  let da = 0, a = 1
  for (let asse = 0; asse < 2; asse++) {
    const p = inizio[asse], d = fine[asse] - p, min = limiti[asse], max = limiti[asse + 2]
    if (!d) {
      if (p < min || p > max) return
      continue
    }
    const u = (min - p) / d, v = (max - p) / d
    da = Math.max(da, Math.min(u, v))
    a = Math.min(a, Math.max(u, v))
    if (da >= a) return
  }
  const mezzo = (da + a) / 2, dx = fine[0] - inizio[0], dz = fine[1] - inizio[1]
  return { x: inizio[0] + mezzo * dx, z: inizio[1] + mezzo * dz, angolo: Math.atan(dz / dx), lunghezza: (a - da) * Math.hypot(dx, dz) }
}

function nomiVie(vie, limiti, scala, scelta) {
  const [x0, z0, x1, z1] = limiti, nomi = []
  for (const via of vie.values()) {
    const [sx, alto, dx, basso] = via.box
    if (dx < x0 || sx > x1 || basso < z0 || alto > z1) continue
    for (const t of via.tratti) for (let i = 1; i < t.length; i++) {
      const tratto = trattoVisibile(t[i - 1], t[i], limiti)
      if (tratto?.lunghezza && (via.nome === scelta || tratto.lunghezza * scala > 30)) nomi.push({ nome: via.nome, ...tratto })
    }
  }
  return nomi.sort((a, b) => (b.nome === scelta) - (a.nome === scelta) || b.lunghezza - a.lunghezza)
}

function disegnaScatto(ctx, { da, a, vista }, scala) {
  const lungo = t => da.map((v, i) => v + t * (a[i] - v))
  const linea = (p, q, colore, spessore) => {
    ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q)
    ctx.lineWidth = spessore / scala; ctx.strokeStyle = colore; ctx.stroke()
  }
  if (vista) {
    ctx.fillStyle = '#008eae38'
    for (const i of new Set(vista.celle.map(k => Math.floor(k / 6)))) {
      ctx.beginPath(); ctx.moveTo(...vista.da); ctx.lineTo(...lungo(i / 10)); ctx.lineTo(...lungo((i + 1) / 10)); ctx.fill()
    }
    ctx.setLineDash([5 / scala, 4 / scala])
    linea(vista.da, vista.mira, '#006479', 2)
    ctx.setLineDash([])
    ctx.beginPath(); ctx.arc(...vista.da, 8 / scala, 0, 2 * Math.PI)
    ctx.fillStyle = '#ffc93c'; ctx.fill(); ctx.lineWidth = 2.5 / scala; ctx.strokeStyle = '#14201e'; ctx.stroke()
  }
  linea(da, a, '#fff', 9)
  linea(da, a, '#0c6b58', 5)
}

/** The walls of the fronts to rebuild, those of the chosen one on top. */
function disegnaMuri(ctx, muri, scala) {
  for (const { da, a, scelto } of muri.toSorted((m, n) => !!m.scelto - !!n.scelto)) {
    ctx.beginPath(); ctx.moveTo(...da); ctx.lineTo(...a)
    for (const [colore, spessore] of scelto ? [['#14201e', 11], ['#ffc93c', 7]] : [['#0c6b58', 5]]) { ctx.lineWidth = spessore / scala; ctx.strokeStyle = colore; ctx.stroke() }
  }
}

const mostra = (p, { id }) => id === p.id || id.split(':')[0] === p.id
/** Colour of the nth building of a photo, the same as its outline and its row. */
const tinta = i => getComputedStyle(document.documentElement).getPropertyValue('--tinta-' + i % 8)

/**
 * A map to drag and zoom. `scegli(id)` picks a building, `scegliVia(nome)` a street. `palazzi` are the buildings of the photo,
 * `{ id, segno, numero, scelto }`: coloured when they are chosen, outlined when they are only proposed.
 */
export function creaMappa(tela, { punto, palazzi = [], scegli, scegliVia }) {
  const ctx = tela.getContext('2d'), acceso = { palazzi, vie: new Set(), via: null }, dita = new Map()
  const origine = punto ?? [-550, -1300], scalaIniziale = punto ? 1.6 : scegliVia ? .32 : .25
  let mappa, centro = origine, scala = scalaIniziale, chiesto, mosso = 0, chiusa = false
  const ridisegna = () => { chiesto ??= requestAnimationFrame(() => { chiesto = undefined; disegna() }) }
  const suMappa = e => { const r = tela.getBoundingClientRect(); return [centro[0] + (e.clientX - r.left - r.width / 2) / scala, centro[1] + (e.clientY - r.top - r.height / 2) / scala] }
  function disegna() {
    const { clientWidth: w, clientHeight: h } = tela, d = devicePixelRatio
    if (!mappa || !w || chiusa) return
    if (tela.width !== Math.round(w * d) || tela.height !== Math.round(h * d)) [tela.width, tela.height] = [Math.round(w * d), Math.round(h * d)]
    const [x0, z0, x1, z1] = [centro[0] - w / 2 / scala, centro[1] - h / 2 / scala, centro[0] + w / 2 / scala, centro[1] + h / 2 / scala]
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, tela.width, tela.height)
    ctx.setTransform(scala * d, 0, 0, scala * d, -x0 * scala * d, -z0 * scala * d)
    ctx.lineCap = ctx.lineJoin = 'round'
    for (const [lista, colore] of [[mappa.fiumi, '#a5cbd6'], [mappa.strade, '#fff']]) for (const l of lista) { ctx.strokeStyle = colore; ctx.lineWidth = Math.max(l.width, 1 / scala); ctx.stroke(l.path) }
    for (const via of acceso.vie) { ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = Math.max(9, 5 / scala); ctx.stroke(mappa.vie.get(via)?.path ?? new Path2D()) }
    const scritte = [], segni = [], usati = new Set()
    for (const b of mappa.edifici) {
      if (b.box[2] < x0 || b.box[0] > x1 || b.box[3] < z0 || b.box[1] > z1) continue
      const mio = acceso.palazzi.find(p => mostra(p, b))
      ctx.fillStyle = mio?.scelto ? tinta(mio.numero) : '#bfcac4'
      ctx.fill(b.path, 'evenodd')
      if (mio) {
        segni.push({ ...mio, x: ((b.box[0] + b.box[2]) / 2 - x0) * scala, y: ((b.box[1] + b.box[3]) / 2 - z0) * scala })
        scritte.push({ ...segni.at(-1), dx: 10, dy: 10 })
        ctx.lineWidth = 2 / scala; ctx.strokeStyle = '#14201e'; ctx.setLineDash(mio.scelto ? [] : [4 / scala, 3 / scala]); ctx.stroke(b.path); ctx.setLineDash([])
      } else if (scala > .8) { ctx.lineWidth = .8 / scala; ctx.strokeStyle = '#96a49d'; ctx.stroke(b.path) }
    }
    if (acceso.via && mappa.vie.has(acceso.via)) {
      ctx.strokeStyle = scegliVia ? '#0c6b58' : '#ffc93c'
      ctx.lineWidth = scegliVia ? Math.max(6, 5 / scala) : 6 / scala
      ctx.stroke(mappa.vie.get(acceso.via).path)
    }
    if (acceso.muri) disegnaMuri(ctx, acceso.muri, scala)
    const scatto = acceso.scatto
    if (scatto) {
      disegnaScatto(ctx, scatto, scala)
      for (const [x, z] of [scatto.da, scatto.a, scatto.vista?.da].filter(Boolean)) {
        scritte.push({ x: (x - x0) * scala, y: (z - z0) * scala, dx: 12, dy: 12 })
      }
    }
    ctx.setTransform(d, 0, 0, d, 0, 0)
    if (punto) {
      const x = (punto[0] - x0) * scala, y = (punto[1] - z0) * scala
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#14201e'; ctx.lineWidth = 2.5; ctx.fill(); ctx.stroke()
      scritte.push({ x, y, dx: 9, dy: 9 })
    }
    ctx.font = '700 12px Manrope, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#ffffffd9'
    ctx.fillStyle = '#33443f'
    function scrivi(nome, x, z, angolo = 0) {
      const px = (x - x0) * scala, py = (z - z0) * scala
      if (usati.has(nome) || px < 0 || px > w || py < 0 || py > h) return
      const meta = ctx.measureText(nome).width / 2, dx = Math.abs(Math.cos(angolo)) * meta + 11, dy = Math.abs(Math.sin(angolo)) * meta + 11
      if (px < dx || px > w - dx || py < dy || py > h - dy) return
      if (scritte.some(r => Math.abs(r.x - px) < dx + r.dx && Math.abs(r.y - py) < dy + r.dy)) return
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(angolo)
      ctx.strokeText(nome, 0, 0)
      ctx.fillText(nome, 0, 0)
      ctx.restore()
      scritte.push({ x: px, y: py, dx, dy })
      usati.add(nome)
    }
    if (scegliVia) {
      for (const nome of [acceso.via, ...acceso.vie]) {
        const via = mappa.vie.get(nome)
        if (via) scrivi(nome, ...mezzo(via))
      }
    } else {
      for (const { nome, x, z, angolo } of nomiVie(mappa.vie, [x0, z0, x1, z1], scala, acceso.via)) {
        scrivi(nome, x, z, nome.startsWith('Piazza ') ? 0 : angolo)
      }
    }
    if (scala > .5) for (const luogo of mappa.luoghi) scrivi(...luogo)
    for (const { x, y, segno, numero, scelto } of segni) {
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 7)
      ctx.fillStyle = scelto ? tinta(numero) : '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#14201e'; ctx.stroke()
      ctx.fillStyle = '#14201e'; ctx.fillText(segno, x, y + .5)
    }
    if (scegli) tela.setAttribute('aria-description', [...usati].join(', '))
  }
  const mezzo = ({ tratti }) => { const lungo = tratti.reduce((a, b) => b.length > a.length ? b : a); return lungo[lungo.length >> 1] }
  const inquadra = ([x0, z0, x1, z1], massima = 1.6) => {
    centro = [(x0 + x1) / 2, (z0 + z1) / 2]
    scala = Math.max(.12, Math.min(massima, tela.clientWidth * .8 / Math.max(40, x1 - x0), tela.clientHeight * .8 / Math.max(40, z1 - z0)))
    ridisegna()
  }
  const zoom = (e, fattore) => {
    const p = e && suMappa(e)
    scala = Math.max(.1, Math.min(6, scala * fattore))
    if (p) { const q = suMappa(e); centro = [centro[0] + p[0] - q[0], centro[1] + p[1] - q[1]] }
    ridisegna()
  }
  tela.onwheel = e => { e.preventDefault(); zoom(e, Math.exp(-e.deltaY * .0015)) }
  tela.onpointerdown = e => { tela.setPointerCapture(e.pointerId); dita.set(e.pointerId, e); mosso = dita.size > 1 ? 99 : 0 }
  tela.onpointermove = e => {
    const prima = dita.get(e.pointerId)
    if (!prima) return
    const altro = [...dita.values()].find(d => d.pointerId !== e.pointerId), passo = [e.clientX - prima.clientX, e.clientY - prima.clientY]
    mosso += Math.hypot(...passo)
    if (altro) zoom({ clientX: (e.clientX + altro.clientX) / 2, clientY: (e.clientY + altro.clientY) / 2 }, Math.hypot(e.clientX - altro.clientX, e.clientY - altro.clientY) / Math.max(1, Math.hypot(prima.clientX - altro.clientX, prima.clientY - altro.clientY)))
    centro = centro.map((c, i) => c - passo[i] / scala / dita.size)
    dita.set(e.pointerId, e)
    ridisegna()
  }
  tela.onpointercancel = e => dita.delete(e.pointerId)
  tela.onpointerup = e => {
    if (!dita.delete(e.pointerId) || mosso > 6 || !mappa) return
    const p = suMappa(e)
    if (scegliVia) {
      const [via, d] = [...mappa.vie.values()].map(v => [v, distanza(p, v.tratti)]).reduce((a, b) => b[1] < a[1] ? b : a)
      if (d < Math.max(12, 14 / scala)) scegliVia(via.nome)
    } else if (scegli) {
      const b = mappa.edifici.find(b => p[0] >= b.box[0] && p[0] <= b.box[2] && p[1] >= b.box[1] && p[1] <= b.box[3] && (ctx.setTransform(1, 0, 0, 1, 0, 0), ctx.isPointInPath(b.path, ...p, 'evenodd')))
      if (b) scegli?.(b.id)
    }
  }
  const misura = new ResizeObserver(ridisegna)
  misura.observe(tela)
  function ricentra() {
    const scelti = acceso.palazzi.filter(p => p.scelto), suoi = scelti.length ? scelti : acceso.palazzi
    const box = suoi.length ? mappa?.edifici.filter(b => suoi.some(p => mostra(p, b))).map(b => b.box) : []
    if (box?.length) inquadra([0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...box.map(b => b[i]))), 1.4)
    else { centro = origine; scala = scalaIniziale; ridisegna() }
  }
  const nomi = carica().then(m => {
    mappa = m
    if (acceso.palazzi.length) ricentra()
    else ridisegna()
    return [...m.vie.keys()]
  }, () => [])
  return {
    evidenzia(nuovo) { Object.assign(acceso, nuovo); ridisegna() },
    inquadraScatto({ da, a }, vista) {
      acceso.scatto = { da, a, vista }
      const punti = [da, a, vista?.da].filter(Boolean), x = punti.map(p => p[0]), z = punti.map(p => p[1])
      inquadra([Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)], 6)
    },
    inquadraVia(nome) {
      const v = mappa?.vie.get(nome)
      const contesto = Math.min(tela.clientWidth, tela.clientHeight) / 220
      if (v) inquadra(v.box, scegliVia ? 1 : Math.min(2, contesto))
    },
    inquadraMuri(muri) {
      const punti = muri.flatMap(m => [m.da, m.a]), x = punti.map(p => p[0]), z = punti.map(p => p[1])
      if (punti.length) inquadra([Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)], 3)
    },
    zoom: fattore => zoom(null, fattore),
    ricentra,
    nomi,
    chiudi() { chiusa = true; misura.disconnect() },
  }
}
