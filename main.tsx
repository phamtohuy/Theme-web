import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import OfflineIndicator from './components/OfflineIndicator'
import ToastContainer from './components/Toast'
import './index.css'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <OfflineIndicator />
      <ToastContainer />
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

