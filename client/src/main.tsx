import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { SocketProvider } from './contexts/SocketContext.tsx';
import { StreetViewProvider } from './contexts/StreetViewContext.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SocketProvider>
      <StreetViewProvider>
        <App />
      </StreetViewProvider>
    </SocketProvider>
  </StrictMode>
);
