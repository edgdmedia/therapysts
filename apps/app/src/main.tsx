import React from 'react';
import ReactDOM from 'react-dom/client';
import { ToastProvider } from '@therapysts/ui';
import { App } from './App';
// First, so the browser's one-time install offer is caught (lib/install.ts).
import './lib/install';
import { UpdatePrompt } from './components/pwa/UpdatePrompt';
import { OfflineBanner } from './components/pwa/OfflineBanner';
// The design system's faces (Figtree, Fraunces), before the tokens that name them.
import '@therapysts/ui/src/brand/therapysts/fonts.css';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ToastProvider>
      <App />
      <OfflineBanner />
      <UpdatePrompt />
    </ToastProvider>
  </React.StrictMode>
);
