import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../src/styles/index.css'
import App from '../../src/App.tsx'
import { startAppZoom } from '../../src/core/appZoom'

import { startDesktopPermissions } from '../../src/core/desktopPermissions'
import { startPageFullscreen } from '../../src/core/pageFullscreen'

startAppZoom()
startDesktopPermissions()
startPageFullscreen()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
