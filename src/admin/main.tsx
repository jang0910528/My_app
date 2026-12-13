import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AuthProvider } from '../lib/auth'
import AdminApp from './AdminApp'
import '../index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <AdminApp />
      </AuthProvider>
    </HashRouter>
  </StrictMode>,
)
