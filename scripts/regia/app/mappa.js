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

/** A map to drag and zoom. `scegli(id)` picks a building, `scegliVia(nome)` a street. */
export function creaMappa(tela, { punto, edificio, scegli, scegliVia }) {
  const ctx = tela.getContext('2d'), acceso = { edificio, vie: new Set(), via: null }, dita = new Map()
  let mappa, centro = punto ?? [-550, -1300], scala = punto ? 1.6 : scegliVia ? .32 : .25, chiesto, mosso = 0, chiusa = false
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
    for (const b of mappa.edifici) {
      if (b.box[2] < x0 || b.box[0] > x1 || b.box[3] < z0 || b.box[1] > z1) continue
      const mio = acceso.edificio && (b.id === acceso.edificio || b.id.split(':')[0] === acceso.edificio)
      ctx.fillStyle = mio ? '#0c6b58' : '#bfcac4'
      ctx.fill(b.path, 'evenodd')
      if (scala > .8) { ctx.lineWidth = .8 / scala; ctx.strokeStyle = '#96a49d'; ctx.stroke(b.path) }
    }
    if (acceso.via && mappa.vie.has(acceso.via)) { ctx.strokeStyle = '#0c6b58'; ctx.lineWidth = Math.max(6, 5 / scala); ctx.stroke(mappa.vie.get(acceso.via).path) }
    ctx.setTransform(d, 0, 0, d, 0, 0)
    if (punto) { ctx.beginPath(); ctx.arc((punto[0] - x0) * scala, (punto[1] - z0) * scala, 7, 0, 7); ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#14201e'; ctx.lineWidth = 2.5; ctx.fill(); ctx.stroke() }
    ctx.font = '700 12px Manrope, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#ffffffd9'
    ctx.fillStyle = '#33443f'
    const scritte = [], nomi = [...acceso.via ? [acceso.via] : [], ...acceso.vie].flatMap(v => { const via = mappa.vie.get(v); return via ? [[v, ...mezzo(via)]] : [] })
    for (const [nome, x, z] of [...nomi, ...scala > .5 ? mappa.luoghi : []]) {
      const px = (x - x0) * scala, py = (z - z0) * scala, m = ctx.measureText(nome).width / 2 + 6
      if (px < m || px > w - m || py < 12 || py > h - 6 || scritte.some(([a, b, c]) => Math.abs(b - py) < 18 && Math.abs(a - px) < m + c)) continue
      ctx.strokeText(nome, px, py)
      ctx.fillText(nome, px, py)
      scritte.push([px, py, m])
    }
  }
  const mezzo = ({ tratti }) => { const lungo = tratti.reduce((a, b) => b.length > a.length ? b : a); return lungo[lungo.length >> 1] }
  const inquadra = ([x0, z0, x1, z1], massima = 1.6) => {
    centro = [(x0 + x1) / 2, (z0 + z1) / 2]
    scala = Math.max(.12, Math.min(massima, tela.clientWidth * .8 / Math.max(40, x1 - x0), tela.clientHeight * .8 / Math.max(40, z1 - z0)))
    ridisegna()
  }
  const zoom = (e, fattore) => { const p = suMappa(e); scala = Math.max(.1, Math.min(6, scala * fattore)); const q = suMappa(e); centro = [centro[0] + p[0] - q[0], centro[1] + p[1] - q[1]]; ridisegna() }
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
    } else {
      const b = mappa.edifici.find(b => p[0] >= b.box[0] && p[0] <= b.box[2] && p[1] >= b.box[1] && p[1] <= b.box[3] && (ctx.setTransform(1, 0, 0, 1, 0, 0), ctx.isPointInPath(b.path, ...p, 'evenodd')))
      if (b) scegli?.(b.id)
    }
  }
  const misura = new ResizeObserver(ridisegna)
  misura.observe(tela)
  carica().then(m => {
    mappa = m
    const b = edificio && m.edifici.find(b => b.id === edificio || b.id.split(':')[0] === edificio)
    if (b && !punto) inquadra(b.box, 1.4)
    ridisegna()
  }, () => {})
  return {
    evidenzia(nuovo) { Object.assign(acceso, nuovo); ridisegna() },
    inquadraVia(nome) { const v = mappa?.vie.get(nome); if (v) inquadra(v.box, 1) },
    chiudi() { chiusa = true; misura.disconnect() },
  }
}
