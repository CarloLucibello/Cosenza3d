import type { P3 } from '../kit.ts'
import { arto, blocco, fuse, insieme, mossa, patina, scolpisci, togli, uovo, type Campo } from '../figura.ts'

// Bernardino Telesio seated with pen and book, 2.55 m high. +Z is his front, +X the right of who looks at him, the origin the middle of the slab.
// Read on the photographs of 1 May 2022 and 8 March 2026: outlines from the front and from his right, depths estimated.
const { sin, cos, hypot, atan2, max, min, abs, PI } = Math
const soft = (a: number, b: number, v: number) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

function testa(): Campo {
  // Head in its own frame, bowed and turned a little to his right.
  const c: P3 = [-.05, 2.27, -.1], g = .3, t = -.14, cg = cos(g), sg = sin(g), ct = cos(t), st = sin(t)
  const cranio = fuse(.05, uovo([0, .06, -.03], [.165, .2, .2]), uovo([0, -.07, .035], [.118, .175, .14]))
  const barba = mossa(fuse(.04, uovo([0, -.2, .1], [.095, .1, .085]), uovo([0, -.125, .125], [.085, .05, .055]), arto([-.1, -.03, .03], [-.075, -.17, .07], .04, .05), arto([.1, -.03, .03], [.075, -.17, .07], .04, .05)),
    (x, y, z) => .006 * sin(120 * x + 5 * sin(26 * y) + 30 * z) + .004 * sin(55 * x - 40 * y))
  const naso = fuse(.018, arto([0, .04, .165], [0, -.055, .208], .017, .026), uovo([0, -.062, .19], [.034, .02, .025]))
  const ciglia = fuse(.02, arto([-.1, .052, .13], [-.025, .046, .172], .02, .022), arto([.1, .052, .13], [.025, .046, .172], .02, .022))
  const zigomi = fuse(.03, uovo([-.075, -.035, .125], [.045, .035, .04]), uovo([.075, -.035, .125], [.045, .035, .04]))
  const occhi = insieme(uovo([-.058, .012, .168], [.034, .022, .028]), uovo([.058, .012, .168], [.034, .022, .028]))
  const palpebre = insieme(uovo([-.058, .008, .142], [.027, .016, .02]), uovo([.058, .008, .142], [.027, .016, .02]))
  const bocca = arto([-.035, -.135, .182], [.035, -.135, .182], .007)
  const orecchie = insieme(uovo([-.17, -.01, -.015], [.022, .055, .035], [0, .35, 0]), uovo([.17, -.01, -.015], [.022, .055, .035], [0, -.35, 0]))
  const volto = fuse(.022, cranio, naso, ciglia, zigomi, barba), inciso = togli(togli(volto, occhi, .02), bocca, .01)
  const capelli = mossa(uovo([0, .085, -.045], [.174, .19, .2]), (x, y, z) => .006 * sin(60 * x + 5 * sin(30 * z)) * sin(45 * y + 20 * z))
  const tutto = fuse(.012, inciso, palpebre, orecchie), riga = (x: number, z: number) => .095 + .25 * abs(x) * 0 - .55 * max(0, .1 - z)
  return (x, y, z) => {
    const [px, py, pz] = [x - c[0], y - c[1], z - c[2]], a = ct * px - st * pz, w = st * px + ct * pz, u = cg * py + sg * w, v = -sg * py + cg * w
    const d = tutto(a, u, v)
    // The hair stops at the hairline and leaves a small step on the forehead.
    return u > riga(a, v) ? min(d, capelli(a, u, v)) : d
  }
}

/** Ruff: a pleated disc, lower in front, that opens from the neck. */
function gorgiera(): Campo {
  const c: P3 = [-.04, 2.04, -.17], g = .42, cg = cos(g), sg = sin(g)
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2], u = cg * py + sg * pz, v = -sg * py + cg * pz, r = hypot(px, v), a = atan2(px, v)
    if (r > .5 || abs(u) > .3) return max(r - .42, abs(u) - .2)
    const piega = sin(17 * a + 1.2 * sin(3 * a)), alto = -.42 * (r - .1) + .032 * piega * soft(.1, .34, r), R = .33 + .035 * cos(a) + .018 * piega
    return max(abs(u - alto) - .018 - .012 * soft(.2, .33, r), r - R, .08 - r) * .62
  }
}

function corpo(): Campo {
  const pieghe: Campo = (x, y, z) => {
    // Long folds of the gown: upright on the chest, falling from the knees below, hanging from the arms.
    const a = atan2(x, z + .32), petto = soft(1.05, 1.35, y) * (.013 * sin(19 * a + 2.2 * sin(3 * y)) + .008 * sin(37 * a - 4 * y))
    const gambe = (1 - soft(.92, 1.12, y)) * soft(.1, .25, z) * (.02 * sin(24 * x + 5 * sin(2.4 * y + 3 * x)) + .009 * sin(43 * x + 6 * y))
    const maniche = soft(.42, .55, abs(x)) * soft(.9, 1.2, y) * .013 * sin(26 * y + 9 * z + 5 * x)
    return petto + gambe + maniche + .004 * sin(60 * x + 20 * y) * sin(50 * z)
  }
  const busto = fuse(.12, arto([0, 1, -.34], [0, 1.72, -.3], .33, .31, .8), arto([-.33, 1.83, -.3], [.33, 1.83, -.3], .15, .16), arto([0, 1.75, -.25], [-.03, 2.08, -.2], .16, .12))
  const cosce = fuse(.08, arto([-.2, 1, -.25], [-.27, 1.0, .36], .22, .185), arto([.2, 1, -.25], [.25, 1.02, .4], .22, .185))
  // The hem is cut level: wide mouths of cloth over the shoes.
  const gonna = fuse(.1, arto([-.27, .98, .38], [-.29, .12, .46], .18, .215), arto([.25, 1, .42], [.29, .14, .57], .18, .225), blocco([0, .62, .22], [.3, .46, .24], .1), arto([0, .95, .35], [.02, .3, .5], .07, .1))
  const veste: Campo = (x, y, z) => max(gonna(x, y, z), .235 + .02 * sin(16 * x + 9 * z) - y)
  const braccioD = fuse(.09, arto([-.36, 1.8, -.28], [-.6, 1.34, -.08], .16, .15), arto([-.6, 1.3, -.06], [-.6, 1.42, .2], .13, .085), arto([-.62, 1.22, -.04], [-.63, 1.03, 0], .12, .07))
  const braccioS = fuse(.09, arto([.37, 1.8, -.28], [.52, 1.32, -.06], .17, .16), arto([.52, 1.28, -.04], [.3, 1.26, .24], .13, .08), arto([.53, 1.4, -.2], [.58, .98, -.16], .14, .1))
  const mantello = fuse(.1, arto([-.48, 1.5, -.42], [-.42, .92, -.42], .13, .14), arto([.5, 1.5, -.42], [.47, .95, -.42], .13, .14))
  const panno = mossa(fuse(.07, busto, cosce, veste, braccioD, braccioS, mantello), pieghe)
  // The gown is open on the doublet, between two broad facings.
  const scollo: Campo = (x, y, z) => { const w = .125 * soft(1.14, 1.8, y) + .012; return max(abs(x + .01) - w, 1.16 - y, y - 1.95, -.1 - z) }
  const farsetto = mossa(arto([-.01, 1.05, -.3], [-.02, 1.75, -.27], .3, .28, .8), (x, y) => .006 * sin(42 * y) - .012 * (abs(x + .015) < .008 ? 1 : 0))
  const risvolti = fuse(.02, arto([-.17, 1.82, -.03], [-.045, 1.2, .03], .045, .035, .6), arto([.15, 1.82, -.03], [.03, 1.2, .03], .045, .035, .6))
  return fuse(.015, togli(panno, scollo, .02), farsetto, risvolti)
}

function mani(): Campo {
  const dita = (p: P3[], r: number) => fuse(.006, ...p.slice(1).map((q, i) => arto(p[i], q, r, r * .92)))
  const pugno = fuse(.01, uovo([-.6, 1.5, .24], [.05, .075, .06]), ...[0, 1, 2, 3].map(i => dita([[-.635, 1.555 - i * .037, .25 - i * .004], [-.615, 1.56 - i * .037, .322 - i * .006], [-.555, 1.545 - i * .036, .318 - i * .008], [-.548, 1.535 - i * .035, .27]], .0185 - i * .001)), dita([[-.56, 1.51, .24], [-.54, 1.56, .29], [-.57, 1.6, .325]], .02))
  const posata = fuse(.025, uovo([.21, 1.28, .33], [.085, .04, .07], [0, .5, .15]), ...[0, 1, 2, 3].map(i => dita([[.17 + i * .012, 1.285, .37 - i * .03], [.1 + i * .008, 1.29, .4 - i * .034], [.045 + i * .008, 1.265, .41 - i * .036]], .0175)), dita([[.2, 1.29, .39], [.15, 1.285, .45], [.1, 1.265, .46]], .019))
  const polso = (c: P3, a: P3): Campo => (x, y, z) => { const [px, py, pz] = [x - c[0], y - c[1], z - c[2]], h = px * a[0] + py * a[1] + pz * a[2], r = hypot(px - h * a[0], py - h * a[1], pz - h * a[2]), g = atan2(py - h * a[1], px - h * a[0] + pz - h * a[2]); return max(r - .095 - .016 * sin(9 * g), .05 - r, abs(h - .02 * sin(9 * g)) - .028) * .7 }
  return insieme(pugno, posata, polso([-.6, 1.43, .2], [.05, .6, .8]), polso([.29, 1.27, .26], [-.8, .05, .6]))
}

const libro = (): Campo => {
  const giro: P3 = [.34, .1, -.06], fogli = blocco([-.04, 1.235, .36], [.2, .04, .15], .008, giro)
  return fuse(.004, mossa(fogli, (x, y) => .003 * sin(260 * y)), blocco([-.04, 1.197, .36], [.215, .008, .165], .004, giro), blocco([-.04, 1.276, .36], [.215, .006, .165], .004, giro))
}

function scranno(): Campo {
  const fianco = (s: number) => fuse(.02, blocco([s * .56, .5, -.22], [.11, .5, .46], .03), blocco([s * .56, 1.02, -.22], [.13, .05, .49], .02), blocco([s * .56, .1, -.2], [.13, .1, .5], .02))
  const colonnina = fuse(.015, arto([-.58, 1.05, .1], [-.58, 1.28, .1], .085, .075), blocco([-.58, 1.31, .1], [.12, .035, .12], .02), blocco([-.58, 1.09, .1], [.12, .03, .12], .02))
  return insieme(fianco(-1), fianco(1), blocco([0, .4, -.3], [.5, .4, .4], .02), blocco([0, .85, -.68], [.6, .85, .07], .04), colonnina)
}

const piedi = (): Campo => insieme(
  mossa(fuse(.05, uovo([-.17, .1, .5], [.085, .1, .14]), uovo([-.2, .06, .68], [.075, .06, .13], [0, .2, 0])), (x, y) => .004 * sin(70 * y)),
  mossa(fuse(.05, uovo([.2, .11, .6], [.085, .11, .14]), uovo([.18, .065, .8], [.078, .06, .14], [0, -.1, 0])), (x, y) => .004 * sin(70 * y)),
  blocco([0, .02, -.02], [.72, .035, .82], .01))

/** The bronze, as geometries in the frame described above. */
export function telesio(mobile: boolean) {
  const vesti = fuse(.012, corpo(), scranno()), capo = insieme(testa(), arto([-.045, 2.0, -.17], [-.045, 2.2, -.13], .1, .105)), collo = gorgiera(), m = insieme(mani(), libro()), p = piedi(), tutto = insieme(vesti, capo, collo, m, p)
  const pezzi = mobile
    ? [scolpisci(insieme(vesti, m, p), [-.85, -.06, -.85], [.8, 2.05, 1.02], .055, 1100, .02), scolpisci(insieme(capo, collo), [-.48, 1.6, -.6], [.42, 2.62, .35], .035, 520, .012)]
    : [scolpisci(vesti, [-.85, -.06, -.85], [.8, 2.15, .85], .024, 11000), scolpisci(capo, [-.32, 1.9, -.42], [.24, 2.6, .24], .0105, 5200, .0015), scolpisci(collo, [-.5, 1.6, -.62], [.42, 2.3, .32], .014, 4200, .002),
      scolpisci(m, [-.8, 1.12, .02], [.46, 1.7, .6], .011, 5200, .0015), scolpisci(p, [-.76, -.04, -.88], [.76, .3, 1], .02, 900)]
  return pezzi.map(g => patina(g, tutto, 0x4d5b56, 0x1a211f, 0x7d9a90, .75))
}
