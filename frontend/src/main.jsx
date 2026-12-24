import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import '@fontsource-variable/inter';
import './index.css';
import App from './App';
import { applyStoredTheme } from './lib/theme';

applyStoredTheme();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      <Toaster position="bottom-center" containerStyle={{ bottom: 'calc(var(--bottom-nav) + 12px)' }}
        toastOptions={{ className: 'toast', duration: 2000 }} />
    </BrowserRouter>
  </StrictMode>,
);
