import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: 'rgba(30, 34, 46, 0.95)',
            color: '#e2e8f0',
            border: '1px solid rgba(99, 179, 237, 0.2)',
            backdropFilter: 'blur(12px)',
            fontFamily: 'Inter, sans-serif',
          },
          success: {
            iconTheme: { primary: '#48bb78', secondary: '#1e222e' },
          },
          error: {
            iconTheme: { primary: '#fc8181', secondary: '#1e222e' },
          },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
);
