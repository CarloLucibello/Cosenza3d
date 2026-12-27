import assert from 'node:assert/strict'
import test from 'node:test'
import { freeAfterUpload, onPhone, setPhone, side } from '../src/telefono.ts'
import { atlasLayout } from '../src/walk/shops.ts'

test('Su telefono le texture dipinte sono a metà lato, salvo dove si indica un altro lato', () => {
  setPhone(false)
  assert.equal(onPhone(), false)
  assert.deepEqual([side(1024), side(1024, 768)], [1024, 1024])
  setPhone(true)
  assert.deepEqual([side(1024), side(1024, 768)], [512, 768])
  setPhone(false)
})

test('Nell’atlante delle botteghe le insegne restano intere e le vetrine stanno sotto, senza sovrapporsi', () => {
  for (const [phone, height, window] of [[false, 1024, [512, 384]], [true, 448, [256, 192]]]) {
    setPhone(phone)
    const atlas = atlasLayout()
    assert.equal(atlas.height, height)
    const px = ([u, v, s, t]) => [u * 1024, (1 - t) * height, s * 1024, (1 - v) * height].map(Math.round)
    const boxes = []
    for (let cell = 0; cell < 8; cell++) {
      const [x0, y0, x1, y1] = px(atlas.sign(cell))
      assert.deepEqual([x1 - x0, y1 - y0], [512, 64], 'la scritta ha sempre 512 × 64 pixel')
      boxes.push([x0, y0, x1, y1])
    }
    for (let cell = 0; cell < 4; cell++) {
      const [x0, y0, x1, y1] = px(atlas.display(cell))
      assert.deepEqual([x1 - x0, y1 - y0], window)
      assert.ok(x0 >= 0 && x1 <= 1024 && y0 >= 256 && y1 <= height, 'la vetrina esce dall’atlante o entra nelle insegne')
      boxes.push([x0, y0, x1, y1])
    }
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1))
      assert.ok(a[2] <= b[0] + 1e-6 || b[2] <= a[0] + 1e-6 || a[3] <= b[1] + 1e-6 || b[3] <= a[1] + 1e-6, 'due celle si sovrappongono')
  }
  setPhone(false)
})

test('Dopo il primo invio alla GPU la tela non occupa più memoria', () => {
  const canvas = { width: 512, height: 512 }, texture = {}
  assert.equal(freeAfterUpload(texture, canvas), texture)
  assert.deepEqual([canvas.width, canvas.height], [512, 512])
  texture.onUpdate(texture)
  assert.deepEqual([canvas.width, canvas.height], [0, 0])
})
