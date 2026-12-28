import { chromium } from 'playwright-core'

const ci=!!process.env.CI

// CHROME_PATH points to any Chromium build when Google Chrome is not installed.
function options() {
  const executablePath=process.env.CHROME_PATH
  // Enabling the Vulkan compositor too makes headless Linux lose the WebGL context.
  // On macOS Chrome starts GoogleUpdater, which inherits its output and keeps close() waiting.
  // Hosted CI runners have no GPU: WebGL then runs on SwiftShader, which Chrome only allows when asked.
  const linux=ci?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']:['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']
  const args=process.platform==='linux'?linux:['--disable-updater-scheduler']
  return {headless:true,args,
    ...executablePath?{executablePath}:{channel:process.env.CHROME_CHANNEL||'chrome'}}
}

// SwiftShader on two shared cores draws the game a few times a minute, and every action waits for a frame.
const patient=context=>(context.setDefaultTimeout(180000),context)

// The pages still open when a check closes the browser are the ones that failed: keep a picture of each.
function keepOpenPages(owner,pages) {
  const close=owner.close.bind(owner)
  owner.close=async ()=>{
    for (const page of pages())
      await page.screenshot({path:`.cache/collaudo/${new URL(page.url()).pathname.replace(/\W+/g,'-')}-${Date.now()}.png`}).catch(()=>{})
    return close()
  }
  return owner
}

export async function launch() {
  const browser=await chromium.launch(options())
  if (!ci) return browser
  const newContext=browser.newContext.bind(browser)
  browser.newContext=async settings=>patient(await newContext(settings))
  return keepOpenPages(browser,()=>browser.contexts().flatMap(context=>context.pages()))
}

// Headless Chrome on macOS denies fullscreen in the isolated contexts of launch(), not in a temporary profile.
export async function launchProfile(context) {
  const profile=await chromium.launchPersistentContext('',{...options(),...context})
  return ci?keepOpenPages(patient(profile),()=>profile.pages()):profile
}
