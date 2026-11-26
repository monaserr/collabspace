import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applySessionPolicy } from './api/session';
import './styles/tokens.css';
import './styles/base.css';
import './styles/mobile.css';

applySessionPolicy();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
