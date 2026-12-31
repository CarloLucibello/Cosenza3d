import type { Builder, Kind, V3 } from './build.ts'
import type { G, Solid } from './church.ts'
import { panel } from './church.ts'
import type { Ring } from './plan.ts'

// The east end: volumes and roofs from the 1 m LiDAR, openings from six photographs. See docs/places/duomo-testata.md.
// Heights above the landing of the portals (251.65 m). u is negative towards Corso Telesio, v grows towards the apse.
const PIETRA: [number, number, number] = [1.22, 1.27, 1.36], CONCI = 0xd8cdb6, RAME = 0x755a42, MATTONE = 0xa3705a, BUIO = 0x2b2623, LEGNO = 0x4c3527, FERRO = 0x2f2c29, INTONACO = 0xd4b18f, CHIARO = 0xe6cba4
const CALCARE: [number, number, number] = [1.06, 1.22, 1.45]
type Wall = { at: [number, number], t: [number, number], n: [number, number] }
/** A wall from `a` to `b`, left to right seen from outside; `along` is measured from its middle. */
const muro = (a: [number, number], b: [number, number]): Wall & { l: number } => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t, n: [-t[1], t[0]], l }
}
const punto = ({ at, t, n }: Wall, s: number, y: number, d: number): V3 => [at[0] + t[0] * s + n[0] * d, y, at[1] + t[1] * s + n[1] * d]
const liste = (n: number, da = 0, a = Math.PI) => Array.from({ length: n + 1 }, (_, i) => da + (a - da) * i / n)

export function testata(b: Builder, g: G, phone: boolean): Solid[] {
  const sasso: Kind = phone ? 'stone' : 'pietrame', scuro: [number, number, number] = phone ? [.62, .53, .42] : PIETRA, near = !phone, n = phone ? 6 : 14
  const ground = (u: number, v: number) => g(u, v) - .8, tegole: [number, number, number] = [.66, .59, .53]
  const lastra = (kind: Kind, w: Wall, pts: [number, number][], d: number, tint: number | [number, number, number]) => b.poly(kind, [w.n[0], 0, w.n[1]], pts.map(([s, y]) => punto(w, s, y, d)), tint)
  const blocco = (kind: Kind, w: Wall, s0: number, s1: number, y0: number, y1: number, d: number, tint: number | [number, number, number]) => {
    lastra(kind, w, [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], d, tint)
    for (const [s, q] of [[s0, -1], [s1, 1]]) b.poly(kind, [w.t[0] * q, 0, w.t[1] * q], [punto(w, s, y0, 0), punto(w, s, y0, d), punto(w, s, y1, d), punto(w, s, y1, 0)], tint)
    b.poly(kind, [0, 1, 0], [punto(w, s0, y1, 0), punto(w, s1, y1, 0), punto(w, s1, y1, d), punto(w, s0, y1, d)], tint)
    b.poly(kind, [0, -1, 0], [punto(w, s0, y0, 0), punto(w, s1, y0, 0), punto(w, s1, y0, d), punto(w, s0, y0, d)], tint)
  }
  /** Arch of voussoirs or bricks round an opening. */
  const ghiera = (kind: Kind, w: Wall, s: number, y: number, r: number, largo: number, d: number, tint: number, ry = r) => {
    for (let i = 0; i < n; i++) {
      const [a, c] = [i, i + 1].map(q => Math.PI * q / n), p = (q: number, k: number): [number, number] => [s + (r + k) * Math.cos(q), y + (ry + k) * Math.sin(q)]
      lastra(kind, w, [p(a, 0), p(a, largo), p(c, largo), p(c, 0)], d, tint)
    }
  }
  /** Window in a deep splay: a pale reveal, then the dark pane with its bars. */
  const finestra = (w: Wall, s: number, y: number, larga: number, alta: number, freccia: number, telaio = LEGNO, sbieco = .22) => {
    const giro = (k: number, d: number) => [[s - larga / 2 - k, y - (k ? .1 : 0)], [s + larga / 2 + k, y - (k ? .1 : 0)], ...liste(n).map((a): [number, number] => [s + (larga / 2 + k) * Math.cos(a), y + alta - freccia + (freccia + k) * Math.sin(a)])].map(([q, h]) => punto(w, q, h, d))
    b.poly('wall', [w.n[0], 0, w.n[1]], giro(sbieco, .02), CONCI); b.poly('dark', [w.n[0], 0, w.n[1]], giro(0, .035), BUIO)
    if (!near) return
    for (const q of [-larga / 2 + .05, 0, larga / 2 - .05]) lastra('dark', w, [[s + q - .045, y], [s + q + .045, y], [s + q + .045, y + alta - freccia], [s + q - .045, y + alta - freccia]], .05, telaio)
    for (const h of [.05, alta * .36, alta * .7]) lastra('dark', w, [[s - larga / 2, y + h - .04], [s + larga / 2, y + h - .04], [s + larga / 2, y + h + .04], [s - larga / 2, y + h + .04]], .055, telaio)
  }
  /** Niche splayed through the wall round a window with a low arch: stone jambs on the wall, dark reveal, pane at the bottom. */
  const strombo = (w: Wall, s: number, y: number, larga: number, alta: number) => {
    const giro = (h: number, k: number, d: number, su: number, giu = 0): V3[] => [[s - h - k, y - giu], [s + h + k, y - giu], ...liste(n).map((a): [number, number] => [s + (h + k) * Math.cos(a), y + su + k + (.32 + k * .3) * Math.sin(a)])].map(([q, e]) => punto(w, q, e, d))
    b.poly('stone', [w.n[0], 0, w.n[1]], giro(larga / 2, .32, .02, alta), [1.06, 1.2, 1.45]); b.poly('wall', [w.n[0], 0, w.n[1]], giro(larga / 2, 0, .03, alta), 0x85796a)
    lastra('wall', w, [[s - larga / 2, y], [s + larga / 2, y], [s + larga * .3, y + .25], [s - larga * .3, y + .25]], .035, 0xb7aa93)
    for (const q of [-1, 1]) lastra('wall', w, [[s + q * larga / 2, y], [s + q * larga * .3, y + .25], [s + q * larga * .3, y + alta - .35], [s + q * larga / 2, y + alta]], .034, q < 0 ? 0xb3a68e : 0x786d5e)
    b.poly('dark', [w.n[0], 0, w.n[1]], giro(larga * .3, 0, .04, alta - .75).map(([u, e, v]) => [u, Math.max(e, y + .25), v]), BUIO)
    if (near) for (const q of [-1, 0, 1]) lastra('dark', w, [[s + q * larga * .28 - .035, y + .25], [s + q * larga * .28 + .035, y + .25], [s + q * larga * .28 + .035, y + alta - .6], [s + q * larga * .28 - .035, y + alta - .6]], .05, LEGNO)
    if (near) for (const h of [.28, alta * .35, alta * .62]) lastra('dark', w, [[s - larga * .3, y + h], [s + larga * .3, y + h], [s + larga * .3, y + h + .07], [s - larga * .3, y + h + .07]], .055, LEGNO)
  }
  const inferriata = (w: Wall, s: number, y: number, larga: number, alta: number, passo: number, d: number) => {
    for (let q = -larga / 2; q <= larga / 2 + .01; q += passo) lastra('dark', w, [[s + q - .016, y], [s + q + .016, y], [s + q + .016, y + alta], [s + q - .016, y + alta]], d, FERRO)
    for (let h = 0; h <= alta + .01; h += passo * 1.6) lastra('dark', w, [[s - larga / 2, y + h - .014], [s + larga / 2, y + h - .014], [s + larga / 2, y + h + .014], [s - larga / 2, y + h + .014]], d + .01, FERRO)
  }
  const nicchia = (w: Wall, s: number, y: number, l: number, h: number, arco: number) => {
    const giro = (k: number) => [[s - l / 2 + k, y], [s + l / 2 - k, y], ...arco ? liste(n).map((a): [number, number] => [s + (l / 2 - k) * Math.cos(a), y + h - arco + (arco - k) * Math.sin(a)]) : [[s + l / 2 - k, y + h - k], [s - l / 2 + k, y + h - k]]] as [number, number][]
    lastra(sasso, w, giro(0), .012, phone ? [.34, .29, .23] : [.44, .43, .44]); lastra(sasso, w, giro(.09).map(([x, e]) => [x + .05, e - .02]), .02, phone ? [.55, .47, .38] : [.98, .95, .98])
  }
  const buca = (w: Wall, s: number, y: number) => { if (near) lastra('dark', w, [[s - .1, y - .11], [s + .1, y - .11], [s + .1, y + .11], [s - .1, y + .11]], .02, BUIO) }
  const falda = (...p: V3[]) => b.poly('roof', [0, 1, 0], p, tegole)
  /** Eave from `a` to `c`, whose wall stands `largo` metres behind it: boarded underside, gutter, rounded ends of the tiles. */
  const gronda = (a: V3, c: V3, largo = .5, canale = false) => {
    const l = Math.hypot(c[0] - a[0], c[2] - a[2]), t = [(c[0] - a[0]) / l, (c[2] - a[2]) / l], out = [-t[1], t[0]], m = Math.round(l / .24), q = (i: number, y: number, d: number): V3 => [a[0] + t[0] * i * l + out[0] * d, a[1] + y, a[2] + t[1] * i * l + out[1] * d]
    b.poly('dark', [0, -1, 0], [q(0, -.05, .02), q(1, -.05, .02), q(1, -.05, -largo - .1), q(0, -.05, -largo - .1)], 0x6b5743)
    if (canale) { b.poly('dark', [out[0], 0, out[1]], [q(0, -.13, .12), q(1, -.13, .12), q(1, .02, .12), q(0, .02, .12)], RAME); b.poly('dark', [0, -1, 0], [q(0, -.13, .12), q(1, -.13, .12), q(1, -.13, -.02), q(0, -.13, -.02)], 0x5c3d2a) }
    if (near) for (let i = 0; i < m; i++) {
      const p = (v: number, y: number) => q((i + v) / m, y, .03), giro = [p(.08, -.04), p(.92, -.04), p(.92, .09), p(.5, .15), p(.08, .09)]
      for (const s of [1, -1]) b.poly('roof', [out[0] * s, 0, out[1] * s], giro, s > 0 ? [.6, .53, .47] : [.4, .36, .32])
    }
  }
  const pluviale = (u: number, v: number, y0: number, y1: number) => { if (near) { b.box('dark', [u - .045, u + .045], [y0, y1], [v - .045, v + .045], RAME); for (let y = y0 + 2; y < y1; y += 2.6) b.box('dark', [u - .06, u + .06], [y, y + .06], [v - .06, v + .06], 0x54412f) } }
  /** Weathered ashlar: some blocks still stand out of the core, others have gone. */
  const rovina = (w: Wall, s0: number, s1: number, y0: number, y1: number, seme: number, salvo?: (s: number, y: number) => boolean) => {
    if (!near) return
    let k = seme; const caso = () => { k = (k * 16807) % 2147483647; return k / 2147483647 }
    for (let y = y0, h = .36; y < y1 - .2; y += h, h = .27 + caso() * .16) for (let s = s0 - caso() * .5; s < s1;) {
      const l = .35 + caso() * .6, a = Math.max(s0, s), c = Math.min(s1, s + l), z = caso(), k = .7 + caso() * .42, giallo = caso() ** 2 * .36
      if (z > .42 && c - a > .15 && !salvo?.((a + c) / 2, y)) blocco('stone', w, a + .01, c - .01, y, Math.min(y1, y + h - .015), .015 + (z - .42) ** 2 * .3, [CALCARE[0] * k, CALCARE[1] * k * (1 - giallo * .5), CALCARE[2] * k * (1 - giallo)])
      s += l
    }
  }

  // Drum of the crossing, a square with its corners cut, opened by four arches on slender columns in each side.
  const T = { u: -2.25, v: 16.75, m: 6.15, taglio: 1.42, base: 14.5, zoccolo: 19.75, fascia: 19.95, imposta: 22.05, cornice: 24.3, gronda: 24.95, vertice: 28.1 }
  const pianta = (m: number, c: number): [number, number][] => ([[1, -1, 0], [1, -1, 1], [-1, -1, 1], [-1, -1, 0], [-1, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, 0]] as const).map(([x, y, lato]) => [T.u + x * (m - (lato ? c : 0)), T.v + y * (m - (lato ? 0 : c))])
  b.walls('stone', [[-8.4, 10], [4, 10], [4, 22.9], [-8.4, 22.9]], () => 9, () => 17.7, [.86, .82, .75]); b.cap('roof', [[-8.4, 10], [4, 10], [4, 22.9], [-8.4, 22.9]], 17.7, tegole)
  const giro = pianta(T.m, T.taglio), facce = giro.map((p, i) => muro(giro[(i + 7) % 8], p))
  for (const [i, w] of facce.entries()) {
    const l = w.l, principale = i % 2 === 0, lato = l / 2
    lastra('wall', w, [[-lato, T.base], [lato, T.base], [lato, T.gronda], [-lato, T.gronda]], 0, INTONACO)
    blocco('wall', w, -lato - .05, lato + .05, T.zoccolo - .2, T.zoccolo, .1, 0xb28e6d)
    lastra('wall', w, [[-lato, 23.42], [lato, 23.42], [lato, 23.52], [-lato, 23.52]], .03, 0xc09c7a)
    if (principale) {
      const campo = 3.13, passo = 1.41, r = .47
      // The field is set back: pale edges at its head and sides stand for the thickness of the wall.
      lastra('wall', w, [[-campo, T.fascia], [campo, T.fascia], [campo, 23.3], [-campo, 23.3]], .012, CHIARO)
      lastra('wall', w, [[-campo + .05, T.fascia], [campo - .05, T.fascia], [campo - .05, 23.2], [-campo + .05, 23.2]], .02, 0xcfa883)
      for (let k = 0; k < 4; k++) {
        const s = (k - 1.5) * passo, m = near ? 7 : 3
        // Pointed arches: two arcs struck beyond the middle.
        const mezzo = Array.from({ length: m }, (_, q): [number, number] => { const a = q / (m - 1) * Math.acos(.16); return [-.19 * r + 1.19 * r * Math.cos(a), T.imposta + 1.19 * r * Math.sin(a)] })
        const arco: [number, number][] = [[r, T.fascia], ...mezzo, ...mezzo.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y]), [-r, T.fascia]]
        if (near) lastra('wall', w, arco.map(([x, y]): [number, number] => [s + x * 1.17, y > T.imposta ? y + .09 : y]), .03, CHIARO)
        lastra('dark', w, arco.map(([x, y]): [number, number] => [s + x, y]), .04, BUIO)
      }
      for (let k = 0; k < 5; k++) {
        const s = (k - 2) * passo
        colonnina(b, w, s, T.fascia, T.imposta, near)
        lastra('dark', w, liste(near ? 12 : 6, 0, 2 * Math.PI).slice(0, -1).map((a): [number, number] => [s + .16 * Math.cos(a), 22.95 + .16 * Math.sin(a)]), .04, BUIO)
      }
    }
    // Cornice of little hanging arches under a plain band.
    blocco('wall', w, -lato - .2, lato + .2, T.cornice + .42, T.gronda, .46, CHIARO)
    const m = phone ? Math.round(l / .9) : Math.round(l / .29)
    for (let k = 0; k <= m; k++) { const s = -lato + k * l / m; blocco('wall', w, s - .055, s + .055, T.cornice, T.cornice + .42, .3, CHIARO) }
    if (near) for (let k = 0; k < m; k++) { const s = -lato + (k + .5) * l / m; lastra('wall', w, [[s - .09, T.cornice + .05], [s + .09, T.cornice + .05], [s + .09, T.cornice + .4], [s - .09, T.cornice + .4]], .02, 0x8c6a48) }
  }
  const orlo = pianta(T.m + .62, T.taglio + .25)
  orlo.forEach((p, i) => { const q = orlo[(i + 1) % 8]; falda([p[0], T.gronda, p[1]], [q[0], T.gronda, q[1]], [T.u, T.vertice, T.v]); gronda([p[0], T.gronda - .06, p[1]], [q[0], T.gronda - .06, q[1]], .6) })
  b.box('dark', [T.u - .025, T.u + .025], [T.vertice - .1, T.vertice + 1.7], [T.v - .025, T.v + .025], FERRO)
  for (const [y, w] of [[1.05, .55], [1.35, .35]]) b.box('dark', [T.u - w / 2, T.u + w / 2], [T.vertice + y, T.vertice + y + .05], [T.v - .025, T.v + .025], FERRO)

  // Transept towards the Corso, with the rose window in its gable.
  const X0 = -13.8, X1 = T.u - 4, Z0 = 9.3, Z1 = 21, ALTO = 17.2, COLMO = 20.6, meta = (Z0 + Z1) / 2, OMBRA: [number, number, number] = [.66, .7, .74]
  b.walls('stone', [[X0, Z1], [X0, Z0], [X1, Z0]], ground, () => ALTO, OMBRA, { closed: false }); b.walls('stone', [[X1, Z1], [X0, Z1]], ground, () => ALTO, CALCARE, { closed: false })
  b.poly('stone', [-1, 0, 0], [[X0, ALTO, Z0], [X0, ALTO, Z1], [X0, COLMO, meta]], OMBRA)
  const k0 = (COLMO - ALTO) / (Z1 - meta), basso = ALTO - .5 * k0
  for (const s of [-1, 1]) {
    const v = meta + s * (Z1 - meta + .5), orlo: [V3, V3] = [[X0 - .3, basso, v], [X1, basso, v]]
    falda(...orlo, [X1, COLMO, meta], [X0 - .3, COLMO, meta]); if (s > 0) gronda(orlo[0], orlo[1], .5, true); else gronda(orlo[1], orlo[0])
    b.poly('roof', [-1, 0, 0], [[X0 - .3, basso - .16, v], [X0 - .3, COLMO - .16, meta], [X0 - .3, COLMO, meta], [X0 - .3, basso, v]], [.6, .5, .44]); b.poly('dark', [0, -1, 0], [[X0 - .3, basso - .1, v], [X0 - .3, COLMO - .1, meta], [X0, COLMO - .1, meta], [X0, basso - .1, v]], 0x6b5743)
  }
  pluviale(X0 - .08, Z1 - .15, ground(X0, Z1), basso)
  const ovest = muro([X0, Z0], [X0, Z1])
  rosone(b, ovest, .1, 14.9, near)
  blocco('stone', ovest, -ovest.l / 2, ovest.l / 2, 12.3, 12.55, .14, [.9, 1, 1.15])
  for (const s of [-3.4, 3.3]) panel(b, 'dark', ovest.at, ovest.t, ovest.n, s, .3, 9.8, 11.8, .3, .04, BUIO)
  const est = muro([X0, Z1], [-8.6, Z1]), conci = est.l / 2
  rovina(est, -conci, conci, 11.2, ALTO - .3, 11, (s, y) => Math.abs(s + .3) < .75 && y > 12.4 && y < 16)
  ghiera('stone', est, -.3, 14.9, .42, .3, .06, CONCI); finestra(est, -.3, 12.75, .78, 2.55, .39, 0x6f7f86, .26)

  // Small pointed-window apse of the old church: ashlar under a stone half dome.
  const C: [number, number] = [-11.3, Z1 - .1], mezzo = (r: number, m: number): [number, number][] => liste(m).map(a => [C[0] - r * Math.cos(a), C[1] + r * Math.sin(a)]), abside = mezzo(2.5, phone ? 4 : 8)
  for (let i = 1; i < abside.length; i++) {
    const w = muro(abside[i - 1], abside[i]), tinta: [number, number, number] = [.8, .86, .98]
    b.poly('stone', [w.n[0], 0, w.n[1]], [punto(w, -w.l / 2, ground(...abside[i - 1]), 0), punto(w, w.l / 2, ground(...abside[i]), 0), punto(w, w.l / 2, 10.3, 0), punto(w, -w.l / 2, 10.3, 0)], tinta)
    rovina(w, -w.l / 2, w.l / 2, 4.6, 10, 31 * i, i === 4 || i === 5 ? (s, y) => y > 6.6 && y < 9.5 : undefined)
    blocco('stone', w, -w.l / 2 - .05, w.l / 2 + .05, 10.05, 10.36, .2, [1, 1.12, 1.3])
    const su = mezzo(1.5, phone ? 4 : 8), orlo = mezzo(2.68, phone ? 4 : 8), cima: V3 = [C[0], 11.95, C[1]], cupola: [number, number, number] = [.62, .68, .84]
    b.poly('stone', [w.n[0], 1, w.n[1]], [[orlo[i - 1][0], 10.36, orlo[i - 1][1]], [orlo[i][0], 10.36, orlo[i][1]], [su[i][0], 11.55, su[i][1]], [su[i - 1][0], 11.55, su[i - 1][1]]], cupola)
    b.poly('stone', [w.n[0], 3, w.n[1]], [[su[i - 1][0], 11.55, su[i - 1][1]], [su[i][0], 11.55, su[i][1]], cima], cupola)
  }
  const mira = muro([C[0] - 1, C[1] + 2.42], [C[0] + 1, C[1] + 2.42]), ogiva = (l: number, su: number, giu: number): [number, number][] => [[-l, 7 - giu], [l, 7 - giu], [l, 8.4], [l * .86, 8.4 + l * .8], [l * .5, 8.4 + l * 1.45], [0, 8.4 + l * 1.75 + su], [-l * .5, 8.4 + l * 1.45], [-l * .86, 8.4 + l * .8], [-l, 8.4]]
  lastra('stone', mira, ogiva(.7, .1, .3), .1, [1.05, 1.18, 1.36]); lastra('stone', mira, ogiva(.52, .05, .1), .13, [.75, .8, .9]); lastra('stone', mira, ogiva(.42, .03, 0), .16, [1, 1.12, 1.3]); lastra('dark', mira, ogiva(.29, 0, -.12), .19, BUIO)
  if (near) { inferriata(mira, 0, 7.12, .54, 1.7, .11, .2); for (const s of [-1, 1]) { colonnina(b, { ...mira, at: [mira.at[0], mira.at[1] + .16] }, s * .6, 5.9, 8.4, true); blocco('stone', mira, s * .6 - .14, s * .6 + .14, 5.75, 5.9, .3, [1, 1.12, 1.3]) } }

  // Choir: tall polygon in rubble with quoins and one splayed window in each free side.
  const coro: [number, number][] = [[2.9, 22.9], [2.9, 28.2], [.45, 33.45], [-6.45, 33.1], [-8.75, 27.2], [-8.75, 22.9]], CORO = 18.05, crinale: [V3, V3] = [[-2.9, 20.35, 22.9], [-2.9, 20.35, 28.4]]
  const CORO1: [number, number, number] = phone ? [.66, .62, .56] : [1.22, 1.33, 1.5]
  b.walls(sasso, coro, ground, () => CORO, CORO1, { closed: false })
  const largo = coro.map(([u, v], i): V3 => { const c: [number, number] = [-2.9, 28], l = Math.hypot(u - c[0], v - c[1]), q = i === 0 || i === 5 ? 0 : .6; return [u + (i === 0 ? .6 : i === 5 ? -.6 : (u - c[0]) / l * q), CORO - .15, v + (i === 0 || i === 5 ? 0 : (v - c[1]) / l * q)] })
  falda(largo[0], largo[1], crinale[1], crinale[0]); for (let i = 1; i < 4; i++) falda(largo[i], largo[i + 1], crinale[1]); falda(largo[4], largo[5], crinale[0], crinale[1])
  for (let i = 1; i < 6; i++) gronda(largo[i], largo[i - 1], .6, true)
  pluviale(-6.62, 33.3, ground(-6.6, 33.4), CORO - .2)
  const lati = [0, 1, 2, 3, 4].map(i => muro(coro[i + 1], coro[i]))
  for (const [i, w] of lati.entries()) {
    for (const s of [-1, 1]) if (!(i === 0 && s > 0)) blocco('stone', w, s > 0 ? w.l / 2 - .42 : -w.l / 2, s > 0 ? w.l / 2 : -w.l / 2 + .42, i > 2 ? 2 : 8, CORO - .25, .04, [.95, 1.06, 1.22])
    strombo(w, i === 4 ? -.6 : i === 2 ? .3 : 0, 13.7, 2, 3)
  }
  if (near) blocco('stone', lati[3], 1.2, 2.05, 7.6, 8.2, .05, [1.25, 1.42, 1.75])
  lastra('dark', lati[4], [[1.1, 9.6], [1.7, 9.6], [1.7, 12.2], [1.1, 12.2]], .02, 0x6b5f50)
  // Stair turret in the corner between choir and transept.
  const TU = -8.6, TV = 22.9
  const torre: [number, number][] = liste(phone ? 7 : 16, 0, 2 * Math.PI).slice(0, -1).map(a => [TU + 1.3 * Math.cos(a), TV + 1.3 * Math.sin(a)])
  b.walls(sasso, torre, ground, () => 19, phone ? [.5, .43, .34] : [.76, .78, .86])
  torre.forEach((p, i) => { const q = torre[(i + 1) % torre.length], f = (r: [number, number]): V3 => [TU + (r[0] - TU) * 1.13, 18.95, TV + (r[1] - TV) * 1.13]; falda(f(p), f(q), [TU, 19.5, TV]) })
  // Stump of the wall that once continued from the little apse.
  const moncone: Ring = [[-10.4, 22.5], [-8.7, 22.5], [-8.7, 24.6], [-10.4, 24.6]]
  b.walls('stone', moncone, ground, () => 11, [.8, .86, .98]); b.cap('stone', moncone, 11, [.6, .66, .7])
  for (const [i, w] of [muro([-10.4, 22.5], [-10.4, 24.6]), muro([-10.4, 24.6], [-8.7, 24.6])].entries()) { rovina(w, -w.l / 2, w.l / 2, 4.4, 11.1, 77 + i); if (near) for (const [a, h] of [[-.8, .2], [-.15, .4], [.35, .12]]) blocco('stone', w, a, a + .6, 10.9, 11 + h, -.05, CALCARE) }
  // Sacristy: a gabled block, flush with the street on its left.
  const S0 = -9.3, S1 = -.83, F = 45.25, B = 38, GR = 13.2, AP = 14.86, asse = (S0 + S1) / 2
  b.walls(sasso, [[S0, B], [S1, B], [S1, F], [S0, F]], ground, () => GR, scuro)
  b.poly(sasso, [0, 0, 1], [[S0, GR, F], [S1, GR, F], [asse, AP, F]], scuro); b.poly(sasso, [0, 0, -1], [[S0, GR, B], [S1, GR, B], [asse, AP, B]], scuro)
  for (const [u, s] of [[S0, -1], [S1, 1]]) { const e = u + s * .4, y = GR - .4 * (AP - GR) / (asse - S0); falda([e, y, B - .1], [e, y, F + .35], [asse, AP + .08, F + .35], [asse, AP + .08, B - .1]); if (s < 0) gronda([e, y - .05, B - .1], [e, y - .05, F + .35]); b.poly('roof', [0, 0, 1], [[e, y - .16, F + .35], [asse, AP - .08, F + .35], [asse, AP + .08, F + .35], [e, y, F + .35]], [.75, .7, .65]) }
  // Verge tiles: a course of brick, then a row of tiles along each slope, over the street and over the court.
  for (const [z, q] of [[F, 1], [B, -1]]) for (const s of [-1, 1]) {
    const e = asse + s * (asse - S0 + .4), y = GR - .4 * (AP - GR) / (asse - S0), l = Math.hypot(e - asse, AP - y), m = phone ? 1 : Math.round(l / .34)
    b.poly('dark', [0, 0, q], [[e, y - .26, z + q * .1], [asse, AP - .18, z + q * .1], [asse, AP - .06, z + q * .1], [e, y - .14, z + q * .1]], 0x9a6148)
    for (let i = 0; i < m; i++) {
      const p = (t: number, h: number, d: number): V3 => [e + (asse - e) * (i + t) / m, y + (AP - y) * (i + t) / m + h, z + q * d]
      b.poly('roof', [0, 0, q], [p(0, -.12, .36), p(1, -.12, .36), p(1, .02, .36), p(.5, .12, .36), p(0, .05, .36)], [.7 + .1 * Math.sin(i * 5), .6 + .1 * Math.sin(i * 5), .52])
      b.poly('roof', [0, -1, 0], [p(0, -.12, .36), p(1, -.12, .36), p(1, -.14, .1), p(0, -.14, .1)], [.5, .44, .4])
      b.poly('roof', [-s, 1, 0], [p(0, .05, .36), p(.5, .12, .36), p(.5, .12, -.1), p(0, .05, -.1)], tegole); b.poly('roof', [s, 1, 0], [p(.5, .12, .36), p(1, .02, .36), p(1, .02, -.1), p(.5, .12, -.1)], tegole)
    }
  }
  const fronte = muro([S0, F], [S1, F]), fianco = muro([S0, B], [S0, F])
  const sx = (u: number) => u - asse
  finestra(fronte, sx(-5.2), 10.32, 1.66, 2.3, .12, LEGNO, .02); ghiera('dark', fronte, sx(-5.2), 12.5, .86, .32, .03, MATTONE, .12)
  // Openings walled up long ago: a shallow recess with its own arch.
  nicchia(fronte, sx(-7.2), 11.42, .6, 1.6, 0); nicchia(fronte, sx(-7.88), 6.97, 1.37, 2.46, .68); nicchia(fronte, sx(-7.88), 3.4, 1.26, 2.66, 0)
  if (near) for (let y = 2, i = 0; y < 12.6; y += .17, i++) if (Math.sin(i * 12.9) > -.55) blocco('dark', fronte, sx(S1) - (i % 2 ? .34 : .18), sx(S1) + .02, y, y + .12, .025, i % 3 ? 0x97705a : 0xa67a60)
  for (const [u, y] of [[-6.95, 12.4], [-4, 12.35], [-6.7, 8.1], [-4.1, 8.1], [-6.55, 6.2]]) buca(fronte, sx(u), y)
  const acuta: [number, number][] = [[-.25, 2.55], [.25, 2.55], [.25, 3.67], [.15, 3.9], [0, 4.04], [-.15, 3.9], [-.25, 3.67]]
  lastra('stone', fronte, acuta.map(([s, y]): [number, number] => [-.1 + s * (y > 3.8 ? 1.7 : 2.05), y + (y > 3.7 ? .3 : y > 3 ? .12 : -.06)]), .03, CONCI); lastra('dark', fronte, acuta.map(([s, y]): [number, number] => [-.1 + s, y]), .05, BUIO)
  if (near) inferriata(fronte, -.1, 2.55, .46, 1.3, .12, .06)
  const m = (d: number) => d - fianco.l / 2
  finestra(fianco, m(3.75), 10.3, 1.66, 2.15, .12, LEGNO, .02); ghiera('dark', fianco, m(3.75), 12.32, .86, .32, .03, MATTONE, .12)
  panel(b, 'wall', fianco.at, fianco.t, fianco.n, m(1.25), .46, 6.95, 8.7, .46, .02, 0x96866c); ghiera('dark', fianco, m(1.25), 8.24, .46, .24, .04, MATTONE)
  panel(b, 'dark', fianco.at, fianco.t, fianco.n, m(2.9), .47, 7.05, 8.7, 0, .02, BUIO); panel(b, 'dark', fianco.at, fianco.t, fianco.n, m(6), .23, 7.65, 8.95, .23, .02, 0x6c5b48); ghiera('dark', fianco, m(6), 8.72, .23, .2, .04, MATTONE)
  const suolo = g(S0 - .5, 41.8), porta = Math.max(1.5, suolo)
  panel(b, 'dark', fianco.at, fianco.t, fianco.n, m(3.9), .9, porta, porta + 2.7, 0, .03, BUIO)
  if (near) {
    inferriata(fianco, m(2.9), 7.05, .92, 1.65, .13, .04); inferriata(fianco, m(3.9), porta, 1.8, 2.75, .16, .22)
    blocco('stone', fianco, m(5.05), m(5.85), 5.55, 6.2, .07, 0xc9c3b2); lastra('wall', fianco, [[m(5.45) - .16, 6.1], [m(5.45) + .16, 6.1], [m(5.45) + .16, 5.85], [m(5.45), 5.7], [m(5.45) - .16, 5.85]], .1, 0xb5ae9c)
  }
  // Battered buttress at the corner towards the court.
  const sp: V3[] = [[S0 - 1.5, 0, B - .9], [S0 - 1.5, 0, B + 2.1], [S0, 0, B + 2.1], [S0, 0, B - .9]].map(([u, , v]) => [u, ground(u, v), v]), cima = (u: number, v: number): V3 => [u, 5.8, v], su: V3[] = [cima(S0 - .75, B + .1), cima(S0 - .75, B + 2), cima(S0, B + 2), cima(S0, B + .1)]
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, out: V3[] = [[-1, .2, 0], [0, .1, 1], [1, 0, 0], [0, .1, -1]]; b.poly(sasso, out[i], [sp[i], sp[j], su[j], su[i]], phone ? [.55, .48, .4] : [1.02, 1.04, 1.1]) }
  b.poly('stone', [0, 1, 0], su, [.8, .76, .68])

  // The great wall beside it, all that is left of a taller building, with its coping of tiles.
  const G0 = -.83, G1 = 9.87, G2 = 10.96, V = 44.85, TOP = 15.1, grande = muro([G0, V], [G1, V]), q = (u: number) => u - (G0 + G1) / 2, retro: Ring = [[G0, 35.4], [2.9, 35.4], [2.9, 29.6], [G1, 29.6], [G1, V - .7], [G0, V - .7]], CR = 4.5, tetto = (u: number) => 14.85 - (u < CR ? .26 : .38) * Math.abs(u - CR)
  b.walls(sasso, [[G0, V - .7], [G1, V - .7], [G1, V], [G0, V]], ground, () => TOP, scuro); b.walls(sasso, [[G1, V - .7], [G2, V - .7], [G2, V - .05], [G1, V - .05]], ground, () => 14.25, scuro)
  b.walls(sasso, retro, ground, u => tetto(u), scuro); b.poly(sasso, [0, 0, -1], [[2.9, tetto(2.9), 29.6], [G1, tetto(G1), 29.6], [CR, tetto(CR), 29.6]], scuro)
  b.poly(sasso, [0, 0, -1], [[G0, tetto(G0), 35.4], [2.9, tetto(G0), 35.4], [2.9, tetto(2.9), 35.4]], scuro)
  for (const [u0, u1, v0] of [[G0 - .2, 2.9, 35.2], [2.9, CR, 29.4], [CR, G1 + .3, 29.4]]) falda([u0, tetto(u0) + .04, v0], [u1, tetto(u1) + .04, v0], [u1, tetto(u1) + .04, V - .6], [u0, tetto(u0) + .04, V - .6])
  for (const [a, c, y] of [[G0 - .05, G1 + .1, TOP], [G1 + .1, G2 + .1, 14.25]]) { for (const d of [[V + .22, V - .35], [V - .95, V - .35]]) falda([a, y, d[0]], [c, y, d[0]], [c, y + .2, d[1]], [a, y + .2, d[1]]); gronda([a, y - .08, V + .22], [c, y - .08, V + .22]) }
  // Repairs in brick, lintels and beam holes, as they stand in the photograph.
  const rosso: [number, number, number, number][] = [[-.8, .9, 12.9, 13.4], [-.6, .5, 13.9, 14.2], [.3, 2.4, 13.15, 13.4], [1.1, 2.5, 14.15, 14.3], [3.9, 4.7, 12.7, 12.95], [5.6, 7.4, 14.5, 14.65], [9.1, 9.85, 14.4, 14.9], [8.9, 9.8, 12.1, 13.6], [6.4, 7.2, 11.7, 12.2], [5.1, 5.5, 11.9, 12.2], [-.75, -.1, 10, 11.6], [.9, 1.5, 10.2, 11.3]]
  for (const [a, c, y0, y1] of near ? rosso : []) for (let y = y0, i = 0; y < y1; y += .11, i++) for (let u = a + (i % 2) * .13; u < c; u += .3) if (Math.sin(u * 37 + i * 11) > -.35) blocco('dark', grande, q(u), q(Math.min(c, u + .26)), y, y + .075, .018, [0xa5674a, 0xb07355, 0x91583f][(i * 7 + Math.round(u * 5) + 30) % 3])
  for (const [u, y, w, h] of [[2.38, 14.52, 1, .6], [8.28, 14.5, 1.43, .6]]) nicchia(grande, q(u), y, w, h, 0)
  nicchia(grande, q(.42), 10.16, .93, 1.05, 0); lastra('dark', grande, [[q(-.1), 11.21], [q(1), 11.21], [q(1), 11.3], [q(-.1), 11.3]], .03, 0x5b4433)
  panel(b, 'dark', grande.at, grande.t, grande.n, q(.43), .24, 8.92, 9.79, 0, .03, BUIO)
  for (const [u, y] of [[.17, 14.26], [1.47, 14.24], [3.67, 14.33], [5, 14.25], [6.26, 14.25], [7.36, 14.28], [.24, 13.7], [3.1, 13.37], [5, 12.97], [8.47, 12.88], [2.34, 12.04], [7.93, 11.87], [3.42, 10.96], [2.3, 8.95], [4.41, 8.8], [6.59, 8.77], [.51, 5.75], [1.74, 4.62], [5.78, 4.68], [8.52, 5.63], [.51, 3.18], [5.9, 3.37], [7.48, 3.18], [8.62, 3.27], [5.9, 2.28], [8.21, 1.75]]) buca(grande, q(u), y)
  ghiera('dark', grande, q(7.4), 12.83, .42, .32, .025, MATTONE)
  panel(b, 'dark', grande.at, grande.t, grande.n, q(6.63), .77, 4.98, 7.7, .77, .02, 0xb0765a); ghiera('dark', grande, q(6.63), 6.93, .77, .22, .035, MATTONE)
  if (near) for (let y = 5.05; y < 7.6; y += .1) lastra('dark', grande, [[q(6.63) - .74, y], [q(6.63) + .74, y], [q(6.63) + .74, y + .015], [q(6.63) - .74, y + .015]], .024, 0x8d5f4a)
  blocco(sasso, grande, q(G1) - .55, q(G1) + .05, ground(G1, V + .3), 7.2, .45, scuro)

  // Rooms north of the choir, under lower roofs.
  const nord: Ring = [[2.9, 22], [12.85, 21.78], [12.1, 29.6], [2.9, 29.6]], piove = (u: number) => 12.9 - .29 * (u - 2.9)
  b.walls('stone', nord, ground, piove, [.86, .8, .7]); falda([2.9, piove(2.9), 21.8], [13.1, piove(13.1), 21.6], [12.4, piove(12.4), 29.9], [2.9, piove(2.9), 29.9])

  return [
    { ring: pianta(T.m + .5, T.taglio), top: T.vertice }, { ring: [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], top: COLMO },
    { ring: [[-13.95, Z1], ...mezzo(2.65, 6), [-8.6, Z1]], top: 12.4 }, { ring: coro.map(([u, v]) => [u * 1.03, v]), top: 20.4 }, { ring: liste(8, 0, 2 * Math.PI).slice(0, -1).map((a): [number, number] => [TU + 1.35 * Math.cos(a), TV + 1.35 * Math.sin(a)]), top: 19.5 }, { ring: moncone, top: 11.2 },
    { ring: [[S0 - .1, B], [S1, B], [S1, F + .1], [S0 - .1, F + .1]], top: AP }, { ring: [[S0 - 1.4, B - .8], [S0, B - .8], [S0, B + 2.1], [S0 - 1.4, B + 2.1]], top: 5.8 },
    { ring: [[G0, V - .7], [G1, V - .7], [G1, V + .1], [G0, V + .1]], top: TOP + .2 }, { ring: retro, top: 14.9 }, { ring: [[G1, V - .8], [G2, V - .8], [G2, V + .1], [G1, V + .1]], top: 14.4 },
    { ring: nord, top: 12.9 },
  ]
}

/** Slender column with its capital and base, standing before the wall. */
function colonnina(b: Builder, w: Wall, s: number, y0: number, y1: number, near: boolean) {
  const profilo: [number, number][] = near ? [[.15, 0], [.15, .1], [.125, .13], [.125, .17], [.09, .22], [.085, y1 - y0 - .42], [.11, y1 - y0 - .4], [.1, y1 - y0 - .36], [.17, y1 - y0 - .12], [.21, y1 - y0 - .1], [.21, y1 - y0]] : [[.12, 0], [.09, .2], [.09, y1 - y0 - .4], [.2, y1 - y0]]
  const lati = near ? 8 : 4, p = (i: number, [r, y]: [number, number]): V3 => { const a = Math.PI * i / lati; return punto(w, s - r * Math.cos(a), y0 + y, .02 + r * Math.sin(a)) }
  for (let j = 1; j < profilo.length; j++) for (let i = 0; i < lati; i++) { const a = Math.PI * (i + .5) / lati, x = -Math.cos(a), d = Math.sin(a); b.poly('wall', [w.t[0] * x + w.n[0] * d, 0, w.t[1] * x + w.n[1] * d], [p(i, profilo[j - 1]), p(i + 1, profilo[j - 1]), p(i + 1, profilo[j]), p(i, profilo[j])], profilo[j][1] > y1 - y0 - .3 && j < profilo.length - 1 ? 0xd3c6ac : 0xe9e0cd) }
}

/** Rose window: stepped rings of stone round a wheel of eight columns. */
function rosone(b: Builder, w: Wall, s: number, y: number, near: boolean) {
  const m = near ? 32 : 14, cerchio = (r: number, d: number) => liste(m, 0, 2 * Math.PI).slice(0, -1).map(a => punto(w, s + r * Math.cos(a), y + r * Math.sin(a), d)), out: V3 = [w.n[0], 0, w.n[1]]
  const giri: [number, number][] = [[1.95, 0], [1.95, .16], [1.7, .2], [1.62, .1], [1.42, .1], [1.36, .02], [1.18, -.06 + .08]]
  for (let j = 1; j < giri.length; j++) {
    const [a, c] = [cerchio(...giri[j - 1]), cerchio(...giri[j])]
    for (let i = 0; i < m; i++) { const q = (i + 1) % m, k = j % 2 ? .95 : .82; b.poly('wall', j === 1 ? [a[i][0] - punto(w, s, y, 0)[0], a[i][1] - y, a[i][2] - punto(w, s, y, 0)[2]] : out, [a[i], a[q], c[q], c[i]], [k * .72, k * .64, k * .5]) }
  }
  b.poly('dark', out, cerchio(1.18, .015), BUIO)
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, p = (r: number, e: number) => punto(w, s + r * Math.cos(a) - e * Math.sin(a), y + r * Math.sin(a) + e * Math.cos(a), .05)
    b.poly('wall', out, [p(.24, -.045), p(1.14, -.045), p(1.14, .045), p(.24, .045)], CONCI)
    if (near) b.poly('wall', out, liste(6, -Math.PI / 2, Math.PI / 2).flatMap(t => [punto(w, s + (.93 + .2 * Math.cos(t)) * Math.cos(a + Math.PI / 8) - .3 * Math.sin(t) * Math.sin(a + Math.PI / 8), y + (.93 + .2 * Math.cos(t)) * Math.sin(a + Math.PI / 8) + .3 * Math.sin(t) * Math.cos(a + Math.PI / 8), .04)]), 0x8d7c64)
  }
  b.poly('wall', out, cerchio(.27, .06), CONCI)
}
