import '@fontsource-variable/inter'
import '@fontsource-variable/newsreader'
import '@fontsource/unifrakturmaguntia/latin-400.css'
import './styles/tokens.css'
import './styles/base.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { PlayerProvider } from './features/player/PlayerProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PlayerProvider>
      <App />
    </PlayerProvider>
  </StrictMode>,
)
