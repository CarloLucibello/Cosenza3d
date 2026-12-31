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
