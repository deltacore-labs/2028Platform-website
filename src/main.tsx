import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './index.css'
import App from './App'
import { applyTheme, loadSettings } from './theme/themes'

// Gespeichertes Design vor dem ersten Rendern setzen, damit nichts aufblitzt.
const { theme, accent } = loadSettings()
applyTheme(theme, accent)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
