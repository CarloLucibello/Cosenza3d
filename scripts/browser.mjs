import { chromium } from 'playwright-core'

// CHROME_PATH points to any Chromium build when Google Chrome is not installed.
function options() {
  const executablePath=process.env.CHROME_PATH
  // Enabling the Vulkan compositor too makes headless Linux lose the WebGL context.
  // On macOS Chrome starts GoogleUpdater, which inherits its output and keeps close() waiting.
  const args=process.platform==='linux'?['--use-angle=vulkan','--enable-gpu','--ignore-gpu-blocklist']:['--disable-updater-scheduler']
  return {headless:true,args,
    ...executablePath?{executablePath}:{channel:process.env.CHROME_CHANNEL||'chrome'}}
}

export const launch=()=>chromium.launch(options())

// Headless Chrome on macOS denies fullscreen in the isolated contexts of launch(), not in a temporary profile.
export const launchProfile=context=>chromium.launchPersistentContext('',{...options(),...context})
