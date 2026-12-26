import { createRoot } from 'react-dom/client'
import JourneyApp from './journey/app'
import { WalkProvider } from './save/WalkGuide'

createRoot(document.getElementById('root')!).render(
  <WalkProvider>
    <JourneyApp />
  </WalkProvider>,
)
