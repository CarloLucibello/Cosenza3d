import * as THREE from 'three'
import type { Ground, Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, offset, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { poster } from '../ovest/insegne.ts'

// Lower pond of Parco Robinson, outline of OpenStreetMap (way 170678546).
const lake: P2[] = [[-1110.5, -3876.7], [-1112, -3874.7], [-1112.3, -3871.5], [-1110.3, -3863.7], [-1110.1, -3861], [-1111.6, -3857.6], [-1115.6, -3855.2], [-1117.2, -3851.8],
  [-1116.3, -3848.1], [-1112.7, -3844.5], [-1108.5, -3842.8], [-1099.4, -3840.2], [-1098, -3836.9], [-1097.2, -3832], [-1095.1, -3829.3], [-1088.5, -3828.2], [-1082, -3830],
  [-1081.1, -3833.1], [-1081.4, -3838.2], [-1087.6, -3841.7], [-1092.9, -3844.4], [-1093.3, -3847.5], [-1090.8, -3850.2], [-1085.6, -3850.4], [-1076.2, -3848.5],
  [-1065.9, -3847.4], [-1055.8, -3850.1], [-1052.2, -3854.5], [-1051.5, -3858.3], [-1053.5, -3862.6], [-1058.1, -3864.9], [-1069.4, -3862.6], [-1080.7, -3859.9],
  [-1082.5, -3861.4], [-1081.8, -3864.4], [-1075.7, -3868.1], [-1073.7, -3872.2], [-1074.2, -3875], [-1075.3, -3878.6], [-1078.8, -3879.4], [-1082.8, -3877.7],
  [-1089.2, -3875.4], [-1098.2, -3874.5], [-1106.1, -3876]]
const island: P2[] = [[-1105.2, -3861], [-1102.5, -3864], [-1098.6, -3864.2], [-1096.6, -3861], [-1097.4, -3857], [-1099.8, -3852.2], [-1101.8, -3851.4], [-1103.2, -3853.5], [-1105.2, -3857]]
// Upper pond, traced on the aerial view of 2025: it is not in OpenStreetMap.
const pond: P2[] = [[-834, -3983], [-822, -3979], [-815, -3975], [-814, -3970], [-817, -3963], [-820, -3957], [-824, -3953], [-833, -3952], [-844, -3954], [-850, -3958],
  [-855, -3961], [-850, -3964], [-844, -3971], [-839, -3977], [-836, -3982]]

const place: Place = {
  name: 'Parco Nicholas Green',
  replace: [],
  build(ground, _buildings, mobile) {
    const kit = new Kit(), obstacles: Obstacle[] = [], object = new THREE.Group()
    const materials = {
      water: mobile ? paint(0x2c4a3e, 'smooth') : new THREE.MeshPhongMaterial({ color: 0x26453a, specular: 0x54736c, shininess: 80 }),
      stone: paint(0xcfcabb), iron: paint(0x33383a, 'smooth'), wood: paint(0x9a5a34), red: paint(0xd32f27, 'smooth'),
      blue: paint(0x2f6f9f, 'smooth'), yellow: paint(0xe7b92c, 'smooth'), green: paint(0x4a7034)
    }
    const box = (m: string, f: Frame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, solid = false) => {
      const ring = f.rect(u0, u1, v0, v1)
      kit.walls(m, ring, y0, y1); kit.cap(m, ring, y1); kit.cap(m, ring, y0, [], true)
      if (solid) obstacles.push({ ring, top: y1 })
    }
    const bar = (m: string, a: P3, b: P3, size: number) => {
      const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), length = d.length()
      const g = new THREE.BoxGeometry(size, length, size)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
      kit.add(m, g)
    }
    const post = (m: string, [x, y0, z]: P3, y1: number, r: number) => {
      const g = new THREE.CylinderGeometry(r, r, y1 - y0, mobile ? 5 : 7)
      g.translate(x, (y0 + y1) / 2, z)
      kit.add(m, g)
    }
    /** Surface following the ground, `h` above it. */
    const mat = (m: string, f: Frame, u0: number, u1: number, v0: number, v1: number, h: number) => {
      const nu = Math.ceil((u1 - u0) / 1.5), nv = Math.ceil((v1 - v0) / 1.5)
      const p = (i: number, j: number): P3 => {
        const [x, z] = f.p2(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv)
        return [x, ground(x, z) + h, z]
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) kit.face(m, [0, 1, 0], p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1))
    }
    const base: Ground = (x, z) => ground(x, z) - 1

    // Lower pond: flat water inside a low white edge, with an island and a wooden footbridge.
    const level = 200.06, edge = offset(lake, .4)
    const deck = level + .42
    const walk = frame(-1095.4, -3841.85, 120)
    const gap = walk.rect(-6.2, 6.2, -.85, .85)
    kit.cap('water', lake, level, [island])
    kit.cap('stone', edge, level + .14, [lake])
    kit.walls('stone', edge, base, level + .14)
    kit.walls('stone', lake, level, level + .14, true)
    obstacles.push({ ring: edge, holes: [gap], top: level + .14 })
    kit.walls('stone', island, level, level + .3)
    kit.cap('green', island, level + .3)
    obstacles.push({ ring: island, top: level + .3 })
    for (const [x, z, r] of [[-1100.6, -3861.5, 1.3], [-1099.6, -3857.6, 1], [-1102, -3854.6, .8]]) {
      const shrub = new THREE.IcosahedronGeometry(r, mobile ? 0 : 1)
      shrub.translate(x, level + .25 + r * .7, z)
      kit.add('green', shrub)
      obstacles.push({ ring: frame(x, z, 0).rect(-r, r, -r, r), top: level + .25 + r * 1.7 })
    }
    box('wood', walk, -7.6, 7.6, -.8, .8, deck - .16, deck)
    obstacles.push({ ring: walk.rect(-7.6, 7.6, -.8, .8), top: deck, tread: true })
    for (const u of [-8.4, 7.6]) {
      box('wood', walk, u, u + .8, -.8, .8, ground(...walk.p2(u + .4, 0)) - .3, deck - .22)
      obstacles.push({ ring: walk.rect(u, u + .8, -.8, .8), top: deck - .22, tread: true })
    }
    for (const v of [-.8, .8]) {
      for (let u = -7.4; u <= 7.5; u += mobile ? 3.7 : 1.85) box('wood', walk, u - .07, u + .07, v - .07, v + .07, deck - .7, deck + .95)
      box('wood', walk, -7.5, 7.5, v - .06, v + .06, deck + .95, deck + 1.05)
      if (!mobile) box('wood', walk, -7.5, 7.5, v - .035, v + .035, deck + .48, deck + .56)
      obstacles.push({ ring: walk.rect(-7.5, 7.5, v - .07, v + .07), top: deck + 1.05 })
    }

    // Upper pond with the white path along its north-western side.
    const still = 195.05
    kit.cap('water', pond, still)
    kit.walls('stone', pond, base, still)
    obstacles.push({ ring: pond, top: still + .05 })
    const path: P2[] = [[-857, -3964], [-851, -3967], [-845, -3974], [-840, -3980], [-837, -3986], [-833.5, -3989], [-828, -3988], [-822, -3985], [-818, -3983.5]]
    // Short pieces, so that the ribbon follows the uneven bank without the ground showing through.
    const fine = path.slice(1).flatMap((b, i) => {
      const a = path[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
      return Array.from({ length: n }, (_, k): P2 => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])
    }).concat([path.at(-1)!])
    const sides = fine.map(([x, z], i): [P3, P3] => {
      const [a, b] = [fine[Math.max(0, i - 2)], fine[Math.min(fine.length - 1, i + 2)]], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const nx = (a[1] - b[1]) / l, nz = (b[0] - a[0]) / l
      const edgeAt = (s: number): P3 => [x + nx * s, ground(x + nx * s, z + nz * s) + .09, z + nz * s]
      return [edgeAt(.8), edgeAt(-.8)]
    })
    for (let i = 1; i < sides.length; i++) kit.face('stone', [0, 1, 0], sides[i - 1][0], sides[i][0], sides[i][1], sides[i - 1][1])

    // Iron lattice footbridge of the cycle path over the Campagnano, as in the drone photo.
    const span = frame(-756.55, -3981.9, -11.1), half = 20.4, road = 195.62, top = road + 1.65
    box('iron', span, -half, half, -2.05, 2.05, road - .42, road - .04)
    kit.cap('iron', span.rect(-half, half, -1.85, 1.85), road)
    kit.walls('iron', span.rect(-half, half, -1.85, 1.85), road - .04, road)
    obstacles.push({ ring: span.rect(-half, half, -2.05, 2.05), top: road, overhead: true })
    for (const v of [-2.05, 2.05]) {
      bar('iron', span.p3(-half, top, v), span.p3(half, top, v), .24)
      const panels = mobile ? 10 : 24, step = 2 * half / panels
      for (let i = 0; i <= panels; i++) {
        const u = -half + i * step
        if (mobile || i % 3 === 0) bar('iron', span.p3(u, road - .1, v), span.p3(u, top, v), .14)
        // Diagonals two panels long, so that they cross into a dense lattice.
        if (i + (mobile ? 1 : 2) > panels) continue
        const next = u + step * (mobile ? 1 : 2)
        bar('iron', span.p3(u, road, v), span.p3(next, top, v), .07)
        bar('iron', span.p3(u, top, v), span.p3(next, road, v), .07)
      }
      obstacles.push({ ring: span.rect(-half, half, v - .12, v + .12), top: top + .12, overhead: true })
    }
    for (const u of [-12.5, 12.5]) box('stone', span, u - .7, u + .7, -2.2, 2.2, base(...span.p2(u, 0)), road - .42, true)

    // Accessible wooden castle with red posts and blue gable roofs, on a north-west to south-east axis.
    const castle = frame(-819, -3794, 135)
    const soil = ground(-819, -3794)
    const floorAt = (u: number) => soil + (u < -1 ? .08 + .62 * (u + 6) / 5 : .7)
    const boards = (a: [number, number], b: [number, number]) => {
      const [u0, v0] = a, [u1, v1] = b, length = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(length / 2.4))
      const p = (t: number, h: number) => castle.p3(u0 + (u1 - u0) * t, floorAt(u0 + (u1 - u0) * t) + h, v0 + (v1 - v0) * t)
      const out = castle.p2((v1 - v0) / length, -(u1 - u0) / length), o = castle.p2(0, 0)
      const normal: P3 = [out[0] - o[0], 0, out[1] - o[1]]
      for (const s of [1, -1]) kit.face('wood', [normal[0] * s, 0, normal[2] * s], p(0, .1), p(1, .1), p(1, .95), p(0, .95))
      for (const h of [.1, 1]) bar('red', p(0, h), p(1, h), .09)
      for (let i = 0; i <= n; i++) post('red', p(i / n, -1), floorAt(u0 + (u1 - u0) * i / n) + 1.45, .11)
    }
    const slab = (u0: number, u1: number, v0: number, v1: number) => {
      const c = [castle.p3(u0, floorAt(u0), v0), castle.p3(u1, floorAt(u1), v0), castle.p3(u1, floorAt(u1), v1), castle.p3(u0, floorAt(u0), v1)]
      kit.face('red', [0, 1, 0], ...c)
      kit.face('iron', [0, -1, 0], ...c.map(([x, y, z]): P3 => [x, y - .07, z]))
    }
    slab(-6, -1, -.9, .9); slab(-1, 4, -.9, .9); slab(.3, 2.3, .9, 4.2)
    boards([-6, -.9], [-1, -.9]); boards([-1, -.9], [4, -.9]); boards([-6, .9], [-1, .9]); boards([-1, .9], [.3, .9]); boards([2.3, .9], [4, .9])
    boards([.3, .9], [.3, 4.2]); boards([2.3, .9], [2.3, 4.2]); boards([.3, 4.2], [2.3, 4.2])
    obstacles.push({ ring: castle.rect(-6, 4, -1, 1), top: soil + 1.8 }, { ring: castle.rect(.2, 2.4, 1, 4.3), top: soil + 1.8 })
    for (const [u0, v0, h] of [[4, -1, 1.15], [-1.4, -3.1, .95]]) {
      const u1 = u0 + 2, v1 = v0 + 2, y = soil + h
      box('wood', castle, u0, u1, v0, v1, y - .1, y)
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) post('red', castle.p3(u, soil - .3, v), y + 1.65, .11)
      for (const v of [v0, v1]) {
        const [a, b] = [castle.p3(u0, y + .08, v), castle.p3(u1, y + .08, v)], c = castle.p3(u1, y + .95, v), d = castle.p3(u0, y + .95, v)
        for (const side of [castle.p3(0, 0, 1), castle.p3(0, 0, -1)]) {
          const o = castle.p3(0, 0, 0)
          kit.face('wood', [side[0] - o[0], 0, side[2] - o[2]], a, b, c, d)
        }
        bar('red', d, c, .09)
      }
      // Gable roof with the ridge along the walkway.
      const mid = (v0 + v1) / 2, eave = y + 1.65, ridge = y + 2.35
      for (const v of [v0 - .25, v1 + .25]) {
        const c = [castle.p3(u0 - .2, eave, v), castle.p3(u1 + .2, eave, v), castle.p3(u1 + .2, ridge, mid), castle.p3(u0 - .2, ridge, mid)]
        kit.face('blue', [0, 1, 0], ...c)
        kit.face('blue', [0, -1, 0], ...c)
      }
      for (const u of [u0, u1]) for (const s of [1, -1]) {
        const o = castle.p3(0, 0, 0), a = castle.p3(s, 0, 0)
        kit.face('red', [a[0] - o[0], 0, a[2] - o[2]], castle.p3(u, eave, v0), castle.p3(u, eave, v1), castle.p3(u, ridge, mid))
      }
      obstacles.push({ ring: castle.rect(u0, u1, v0, v1), top: soil + h + 2.35 })
    }

    // Newer play set with yellow and blue slides on a red rubber mat.
    const toy = frame(-861, -3808, 20), ty = ground(-861, -3808)
    mat('wood', toy, -4, 4.5, -3.5, 3.5, .06)
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) post('green', toy.p3(u, ty - .3, v), ty + 2.7, .09)
    box('wood', toy, -1.05, 1.05, -1.05, 1.05, ty + 1.15, ty + 1.3)
    for (const v of [-1.05, 1]) box('green', toy, -1, 1, v, v + .05, ty + 1.35, ty + 2)
    for (const v of [-1.3, 1.3]) {
      const c = [toy.p3(-1.3, ty + 2.6, v), toy.p3(1.3, ty + 2.6, v), toy.p3(1.3, ty + 3.3, 0), toy.p3(-1.3, ty + 3.3, 0)]
      kit.face(v < 0 ? 'red' : 'blue', [0, 1, 0], ...c)
      kit.face(v < 0 ? 'red' : 'blue', [0, -1, 0], ...c)
    }
    const chute = (m: string, u0: number, u1: number, y0: number, y1: number) => {
      const c = [toy.p3(u0, y0, -.4), toy.p3(u0, y0, .4), toy.p3(u1, y1, .4), toy.p3(u1, y1, -.4)]
      kit.face(m, [0, 1, 0], ...c)
      kit.face(m, [0, -1, 0], ...c)
      for (const v of [-.4, .4]) bar(m, toy.p3(u0, y0 + .12, v), toy.p3(u1, y1 + .12, v), .08)
    }
    chute('yellow', 1.05, 3.7, ty + 1.3, ty + .25)
    chute('blue', -1.05, -2.7, ty + 1.3, ty + .08)
    obstacles.push({ ring: toy.rect(-1.1, 1.1, -1.1, 1.1), top: ty + 3.3 }, { ring: toy.rect(1.1, 3.8, -.45, .45), top: ty + 1.4 },
      { ring: toy.rect(-2.8, -1.1, -.45, .45), top: ty + 1.4 })

    // Swings on two timber trestles.
    const swing = frame(-833, -3803, 60), sy = ground(-833, -3803)
    for (const u of [-2.2, 2.2]) for (const v of [-1, 1]) bar('wood', swing.p3(u, sy - .1, v), swing.p3(u, sy + 2.3, 0), .14)
    bar('wood', swing.p3(-2.35, sy + 2.3, 0), swing.p3(2.35, sy + 2.3, 0), .16)
    for (const u of [-.9, .9]) {
      for (const s of [-.25, .25]) bar('iron', swing.p3(u + s, sy + 2.3, 0), swing.p3(u + s, sy + .55, 0), .035)
      box('red', swing, u - .28, u + .28, -.12, .12, sy + .5, sy + .55)
    }
    obstacles.push({ ring: swing.rect(-2.4, 2.4, -1.05, 1.05), top: sy + 2.4 })

    // Large dark planter on a ring bench, cast iron drinking fountain, lamp posts and recycling bins.
    const [bx, bz] = castle.p2(-3.2, -4.6), by = ground(bx, bz)
    post('iron', [bx, by - .1, bz], by + .45, 1.45)
    post('iron', [bx, by + .45, bz], by + 1.25, .6)
    post('green', [bx, by + 1.25, bz], by + 1.5, .75)
    obstacles.push({ ring: frame(bx, bz, 0).rect(-1.05, 1.05, -1.05, 1.05), top: by + 1.5 })
    const tap = ground(-765.3, -3797), fountain = frame(-765.3, -3797, 0)
    post('iron', [-765.3, tap - .2, -3797], tap + 1.05, .13)
    post('iron', [-765.3, tap + 1.05, -3797], tap + 1.25, .2)
    box('stone', fountain, -.4, .4, -.4, .4, tap - .2, tap + .09)
    obstacles.push({ ring: fountain.rect(-.2, .2, -.2, .2), top: tap + 1.25 })
    for (const [x, z] of [[-827, -3799], [-812, -3799], [-852, -3803], [-806, -3783]]) {
      const y = ground(x, z)
      post('iron', [x, y - .3, z], y + 4.3, .07)
      const head = new THREE.CylinderGeometry(.3, .09, .45, 6)
      head.translate(x, y + 4.5, z)
      kit.add('iron', head)
      obstacles.push({ ring: frame(x, z, 0).rect(-.1, .1, -.1, .1), top: y + 4.7 })
    }
    const bins = frame(-809.5, -3787.5, 135), rubbish = ground(-809.5, -3787.5)
    for (const [i, m] of (['red', 'yellow', 'green'] as const).entries()) box(m, bins, i * .65, i * .65 + .55, -.25, .25, rubbish - .1, rubbish + 1, true)

    // Benches near the play area and the ponds: their exact places are estimates.
    for (const [x, z, azimuth] of [[-828, -3784, 135], [-846, -3800, 60], [-808, -3802, 135], [-775, -3801, 90], [-843, -3987, 45], [-1062, -3869, 100], [-1109, -3838, 30]]) {
      const f = frame(x, z, azimuth), y = ground(x, z)
      box('wood', f, -.9, .9, -.25, .25, y + .42, y + .5)
      box('wood', f, -.9, .9, .22, .3, y + .6, y + .95)
      for (const u of [-.75, .75]) box('iron', f, u - .05, u + .05, -.22, .3, y - .1, y + .42)
      obstacles.push({ ring: f.rect(-.9, .9, -.25, .3), top: y + .95 })
    }

    // Board of the International Day of the Roma, placed on 8 April 2025.
    const sx = -812.6, sz = -3785, y = ground(sx, sz), board = frame(sx, sz, 45)
    post('green', [sx, y - .3, sz], y + 1.45, .035)
    box('stone', board, -.025, .025, -.46, .46, y + 1.3, y + 2.5)
    obstacles.push({ ring: board.rect(-.06, .06, -.46, .46), top: y + 2.5 })
    for (const s of [1, -1]) {
      const [px, pz] = board.p2(s * .035, 0), [ox, oz] = board.p2(s, 0)
      poster(object, [px, pz], [ox - sx, oz - sz], y + 1.9, .9, 1.18, 'roma', '#f4f2ea', (g, w, h) => {
        const flag = h * .5
        g.fillStyle = '#2a62b8'; g.fillRect(0, 0, w, flag / 2)
        g.fillStyle = '#2e8b3a'; g.fillRect(0, flag / 2, w, flag / 2)
        g.strokeStyle = '#c4261d'; g.lineWidth = w * .025
        g.beginPath(); g.arc(w / 2, flag / 2, flag * .3, 0, 7); g.stroke()
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 8, dx = Math.cos(a) * flag * .3, dy = Math.sin(a) * flag * .3
          g.beginPath(); g.moveTo(w / 2 - dx, flag / 2 - dy); g.lineTo(w / 2 + dx, flag / 2 + dy); g.stroke()
        }
        g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillStyle = '#1d4f95'; g.font = 'bold ' + Math.floor(h * .085) + 'px sans-serif'
        g.fillText('COSENZA 8 APRILE', w / 2, h * .59, w * .94)
        g.fillText('ROMANÒ DIVÈS', w / 2, h * .69, w * .94)
        g.fillStyle = '#b3261e'; g.font = 'bold ' + Math.floor(h * .06) + 'px sans-serif'
        g.fillText('Giornata internazionale', w / 2, h * .8, w * .94)
        g.fillText('del popolo rom', w / 2, h * .87, w * .94)
      })
    }

    const built = kit.build(materials)
    object.add(...built.children)
    return { object, obstacles }
  }
}

export default place
