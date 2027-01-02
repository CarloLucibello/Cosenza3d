// Small, fictitious EXIF fixture with a rotated photo, date, GPS, azimuth and author.
export function withExif(jpeg, time = '', direction = false) {
  const tiff = Buffer.alloc(270)
  tiff.write('II', 0)
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  function ifd(offset, entries) {
    tiff.writeUInt16LE(entries.length, offset)
    entries.forEach(([tag, type, count, value], i) => {
      const at = offset + 2 + i * 12
      tiff.writeUInt16LE(tag, at)
      tiff.writeUInt16LE(type, at + 2)
      tiff.writeUInt32LE(count, at + 4)
      tiff.writeUInt32LE(value, at + 8)
    })
  }
  ifd(8, [[0x112, 3, 1, 6], [0x13b, 2, 17, 190], [0x8769, 4, 1, 62], [0x8825, 4, 1, 92]])
  const tags = [[0xa405, 3, 1, 26]]
  if (time) tags.unshift([0x9003, 2, 20, 170])
  ifd(62, tags)
  const gps = [[1, 2, 2, 78], [2, 5, 3, 214], [3, 2, 2, 69], [4, 5, 3, 238]]
  if (direction) gps.push([16, 2, 2, 77], [17, 5, 1, 262])
  ifd(92, gps)
  tiff.write(time + '\0', 170)
  tiff.write('Artista di prova\0', 190)
  const rationals = [39, 1, 18, 1, 30, 1, 16, 1, 15, 1, 0, 1, 1234, 10]
  rationals.forEach((value, i) => tiff.writeUInt32LE(value, 214 + 4 * i))
  const app = Buffer.concat([Buffer.from('Exif\0\0'), tiff])
  const header = Buffer.alloc(4)
  header.writeUInt16BE(0xffe1, 0)
  header.writeUInt16BE(app.length + 2, 2)
  return Buffer.concat([jpeg.subarray(0, 2), header, app, jpeg.subarray(2)])
}

// A camera that shows a canvas, so that each shot can be told apart by the draft.
export function fakeCamera(jpeg = false) {
  // Chromium can send an empty hardware reading while the test is driving the compass.
  for (const type of ['deviceorientation', 'deviceorientationabsolute']) {
    window.addEventListener(type, event => { if (event.isTrusted) event.stopImmediatePropagation() })
  }
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#dbcb94'
  ctx.fillRect(0, 0, 480, 320)
  ctx.fillStyle = '#284950'
  for (let x = 20; x < 450; x += 50) ctx.fillRect(x, 100, 25, 100)
  window.newFrame = i => {
    document.querySelector('#finder').requestVideoFrameCallback(() => { window.presented = i })
    ctx.fillStyle = 'rgb(' + i * 40 + ',65,90)'
    ctx.fillRect(0, 0, 110, 110)
  }
  navigator.mediaDevices.getUserMedia = async () => {
    window.fakeCamera = canvas.captureStream()
    requestAnimationFrame(() => ctx.fillRect(0, 0, 2, 2))
    return window.fakeCamera
  }
  if (jpeg) return canvas.toDataURL('image/jpeg').split(',')[1]
}

export async function frame(page, i) {
  await page.evaluate(i => window.newFrame(i), i)
  await page.waitForFunction(i => window.presented === i, i)
}

export async function shoot(page, count = 1) {
  await page.locator('#open-camera').click()
  await page.locator('#shutter:enabled').waitFor()
  for (let i = 1; i <= count; i++) {
    await frame(page, i)
    await page.locator('#shutter').click()
    await page.locator('#camera-count', { hasText: i + ' foto in bozza' }).waitFor()
  }
  await page.getByRole('button', { name: 'Fine', exact: true }).click()
  await page.locator('#camera:not([open])').waitFor({ state: 'attached' })
}
