import { chromium } from 'playwright-core'

// CHROME_PATH points to any Chromium build when Google Chrome is not installed.
export function launch() {
  const executablePath=process.env.CHROME_PATH
  // Enabling the Vulkan compositor too makes headless Linux lose the WebGL context.
  const args=process.platform==='linux'?['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']:[]
  return chromium.launch({headless:true,args,
    ...executablePath?{executablePath}:{channel:process.env.CHROME_CHANNEL||'chrome'}})
}
