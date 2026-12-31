import type { P3 } from '../kit.ts'
import { arto, blocco, fuse, insieme, mossa, patina, scolpisci, togli, uovo, type Campo } from '../figura.ts'

// Giuseppe Pacchioni's Italy, 2.8 m high, with the flag gathered along its pole and the right forearm lost.
// +Z is her front, +X the right of who looks at her. Read on the photograph of 8 March 2026, depths estimated.
const { sin, cos, hypot, atan2, max, min, abs } = Math
const soft = (a: number, b: number, v: number) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

function testa(): Campo {
  const c: P3 = [-.03, 2.53, .02]
  const viso = fuse(.03, uovo([0, .02, -.01], [.118, .15, .14]), uovo([0, -.1, .035], [.078, .085, .085]))
  const naso = fuse(.012, arto([0, .02, .125], [0, -.045, .152], .011, .017), arto([-.075, .032, .1], [-.02, .034, .125], .012, .012), arto([.075, .032, .1], [.02, .034, .125], .012, .012))
  const occhi = insieme(uovo([-.045, .006, .125], [.026, .015, .02]), uovo([.045, .006, .125], [.026, .015, .02])), pupille = insieme(uovo([-.045, .004, .108], [.02, .011, .014]), uovo([.045, .004, .108], [.02, .011, .014]))
  const labbra = insieme(uovo([0, -.092, .122], [.03, .008, .012]), uovo([0, -.108, .12], [.024, .008, .012]))
  const onde: Campo = (x, y, z) => .016 * sin(48 * y + 22 * abs(x) + 6 * sin(20 * z)) + .007 * sin(90 * x + 30 * z)
  const chioma = mossa(togli(fuse(.05, uovo([0, .075, -.035], [.155, .14, .165]), uovo([-.125, -.02, -.02], [.055, .13, .08]), uovo([.125, -.02, -.02], [.055, .13, .08]), uovo([0, -.03, -.12], [.13, .15, .09])), uovo([0, -.03, .13], [.09, .12, .09]), .03), onde)
  const riccioli = insieme(...[-1, 1].flatMap(s => [0, 1].map((i): Campo => {
    const x0 = s * (.12 + .03 * i), z0 = .02 - .05 * i
    return (x, y, z) => { const t = max(0, min(1, (-.05 - y) / .36)), a = 24 * t + i * 2 + s, q = hypot(x - x0 - s * .05 * t - .02 * cos(a), z - z0 - .02 * sin(a)) - .03 * (1 - .5 * t); return max(q, y + .05, -.41 - y) * .7 }
  })))
  const stella: Campo = (x, y, z) => { const px = x, py = y - .265, a = atan2(px, py), q = hypot(px, py), k = Math.PI * 2 / 5, b = abs(((a % k) + k * 1.5) % k - k / 2); return max(q * cos(b) + q * sin(b) * .72 - .042, abs(z - .05) - .02) * .7 }
  const tutto = insieme(fuse(.012, togli(viso, occhi, .012), naso, pupille, labbra), chioma, riccioli, stella)
  const g = .06, cg = cos(g), sg = sin(g)
  return (x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2]; return tutto(px, cg * py + sg * pz, -sg * py + cg * pz) }
}

function corpo(): Campo {
  const pieghe: Campo = (x, y, z) => {
    const a = atan2(x + .03, z), sotto = 1 - soft(1.62, 1.72, y), giu = soft(.3, 1.4, y)
    // Straight folds from the girdle, pulled across the bent knee, breaking on the ground.
    const lunghe = sotto * (.02 + .012 * (1 - giu)) * sin(15 * a + 3.2 * sin(1.7 * y + a) + 2 * (1 - giu) * a), fini = sotto * .009 * sin(34 * a - 7 * y)
    const tirate = soft(.55, .9, y) * (1 - soft(1.1, 1.4, y)) * soft(-.05, .15, z) * .014 * sin(26 * (y - .8 * x))
    const petto = soft(1.72, 1.8, y) * (1 - soft(2.12, 2.2, y)) * .011 * sin(34 * (y - .9 * x) + 2 * sin(9 * x))
    return lunghe + fini + tirate + petto + (1 - soft(.05, .35, y)) * .02 * sin(17 * a + 9 * y)
  }
  const busto = fuse(.07, arto([0, 1.74, .0], [0, 2.0, .01], .185, .215, .75), arto([-.2, 2.1, -.01], [.2, 2.1, -.01], .105, .105), uovo([-.105, 1.96, .13], [.09, .09, .085]), uovo([.11, 1.96, .13], [.09, .09, .085]), arto([0, 2.1, 0], [-.025, 2.42, 0], .085, .07))
  const gonna = fuse(.12, arto([0, 1.68, 0], [-.02, 1.35, 0], .175, .26, .8), arto([-.1, 1.4, 0], [-.17, .16, .0], .22, .24), arto([.08, 1.35, .02], [.12, .85, .17], .2, .165), arto([.12, .85, .17], [.1, .16, .1], .165, .23), blocco([-.02, .1, .02], [.3, .1, .22], .08))
  const veste = mossa(fuse(.05, gonna, busto), (x, y, z) => pieghe(x, y, z) * (y < 1.72 || x > -.24 + .55 * (y - 1.75) ? 1 : 0))
  const cintura = mossa(arto([-.0, 1.69, .0], [.0, 1.705, .0], .2, .2, .78), (x, y) => .008 * sin(90 * y)), taglio: Campo = (_x, y) => abs(y - 1.697) - .034
  const cinta: Campo = (x, y, z) => max(cintura(x, y, z), taglio(x, y, z))
  // The mantle slides from the left shoulder under the bare breast and winds round the stump of the arm.
  const manto = mossa(fuse(.05, arto([.2, 2.14, .1], [-.08, 1.86, .2], .055, .07), arto([-.08, 1.86, .2], [-.42, 1.62, .12], .075, .075), uovo([-.5, 1.64, .08], [.11, .1, .11])), (x, y, z) => .014 * sin(44 * (y - .75 * x)) + .005 * sin(80 * z))
  const braccioD = fuse(.03, arto([-.3, 2.08, 0], [-.44, 1.68, .05], .095, .085), arto([-.44, 1.62, .07], [-.52, 1.4, .12], .08, .068))
  const braccioS = fuse(.04, arto([.3, 2.1, -.02], [.68, 2.2, .02], .1, .078), arto([.68, 2.2, .03], [.44, 2.62, .1], .078, .048))
  const mano = fuse(.02, uovo([.4, 2.7, .12], [.045, .07, .035]), ...[0, 1, 2, 3].map(i => arto([.38 + i * .004, 2.75 - i * .032, .15], [.3, 2.765 - i * .034, .165], .018, .014)))
  const coda = mossa(fuse(.05, arto([-.28, 1.5, .1], [-.3, .3, -.02], .05, .09), arto([-.33, 1.42, .13], [-.3, 1.18, .13], .05, .02)), (x, y) => .008 * sin(60 * x + 4 * y))
  return insieme(fuse(.025, veste, manto), cinta, braccioD, braccioS, mano, coda)
}

function bandiera(): Campo {
  const asta = insieme(arto([.4, .04, .12], [.375, 3.3, .1], .024, .024), arto([.375, 3.3, .1], [.374, 3.56, .1], .04, .008), arto([.375, 3.26, .1], [.375, 3.29, .1], .05, .05))
  // Cloth gathered at the top, wrapped round the pole and hanging in two fringed tails.
  const tela: Campo = (x, y, z) => {
    const t = max(0, min(1, (3.2 - y) / 2.35)), cx = .385 + .1 * t + .035 * sin(3 * y), w = .045 + .215 * soft(0, .85, t) - .06 * soft(.9, 1, t) - .05 * Math.exp(-(((y - 2.72) / .1) ** 2)), h = .05 + .07 * t
    const px = (x - cx) / w, pz = (z - .1) / h, a = atan2(px, pz), q = hypot(px, pz) - 1 - .17 * sin(9 * a + 2.2 * sin(2 * y) + 3 * t) - .05 * sin(21 * a - 5 * y)
    const orlo = y - (.72 + .5 * soft(.05, -.25, x - .47) + .02 * sin(60 * x))
    return max(q * min(w, h) * .55, -orlo, y - 3.24)
  }
  return insieme(asta, tela)
}

const piedi = (): Campo => insieme(fuse(.03, uovo([.16, .05, .24], [.05, .05, .11]), ...[0, 1, 2, 3, 4].map(i => uovo([.125 + i * .02, .03, .35 - i * .007], [.012, .014, .025]))), uovo([-.2, .04, .2], [.045, .04, .08]), blocco([0, -.02, .02], [.46, .035, .38], .01), arto([-.02, .05, .3], [.12, .04, .3], .022, .022))

/** The marble, as geometries in the frame described above. */
export function italia(mobile: boolean) {
  const c = corpo(), t = testa(), b = bandiera(), p = piedi(), tutto = insieme(c, t, b, p)
  const pezzi = mobile
    ? [scolpisci(insieme(c, b, p), [-.68, -.06, -.36], [.86, 3.6, .48], .05, 1000, .02), scolpisci(t, [-.3, 2.05, -.24], [.26, 2.88, .26], .032, 260, .012)]
    : [scolpisci(insieme(c, p), [-.68, -.06, -.4], [.8, 2.86, .5], .021, 10500), scolpisci(t, [-.32, 2.05, -.26], [.28, 2.9, .28], .0105, 5200, .0015), scolpisci(b, [.05, 0, -.16], [.84, 3.62, .36], .017, 6000)]
  return pezzi.map(g => patina(g, tutto, 0xe6e1d3, 0x8f8878, 0xf1eee4, .8))
}
