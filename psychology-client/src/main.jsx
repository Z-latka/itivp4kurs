import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import './index.css'
import App from './App.jsx'
import AuthProvider from './auth/AuthProvider.jsx'
import ToastProvider from './toast/ToastProvider.jsx'
import SocketProvider from './socket/SocketProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <SocketProvider>
          <HashRouter>
            <App />
          </HashRouter>
        </SocketProvider>
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
)
