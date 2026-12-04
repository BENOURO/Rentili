import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './theme-sombre.css'
import './i18n/rtl.css'
import './components/pwa'
import './components/retourBoutons'
import App from './App.jsx'
import Mouvement from './components/Mouvement.jsx'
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
            <Mouvement />
          </MessagingProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)