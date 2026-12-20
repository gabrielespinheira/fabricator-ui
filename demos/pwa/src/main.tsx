import { mountExplorer } from "../../react/src/mount-explorer"
import { PwaPage } from "./pwa-page"
import {
  initInstallPromptCapture,
  readDisplayMode,
  registerPwaServiceWorker,
  startThemeColorSync,
} from "./pwa-runtime"
import "./styles.css"

initInstallPromptCapture()
startThemeColorSync()
void registerPwaServiceWorker()

const mode = readDisplayMode()

mountExplorer({
  name: "PWA",
  status: mode === "standalone" ? "PWA · Standalone" : "PWA · Browser",
  Services: PwaPage,
  servicesLabel: "PWA",
  servicesMobileTab: true,
  fullScreenBlocks: true,
})
