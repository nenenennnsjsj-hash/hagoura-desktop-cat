import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './App';
import { getCatAPI } from '../pet/browser-fallback';

getCatAPI(); // installs the browser shim when not running under Electron
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
