import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// les deux polices du site, livrées avec lui (français, anglais, arabe) : rien à télécharger ailleurs
import '@fontsource/lalezar/latin.css'
import '@fontsource/lalezar/latin-ext.css'
import '@fontsource/lalezar/arabic.css'
import '@fontsource-variable/readex-pro/wght.css'
import './index.css'
import './theme-sombre.css'
import './i18n/rtl.css'
import './components/pwa'
import './components/retourBoutons'
import App from './App.jsx'
import DefilementDoux from './components/DefilementDoux.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import { ToastProvider } from './components/Toast.jsx'
import { MessagingProvider } from './messaging/MessagingContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <MessagingProvider>
            <App />
            <DefilementDoux />
          </MessagingProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)