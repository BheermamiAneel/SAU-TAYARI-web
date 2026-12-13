import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {markChunkReloadAttempt, shouldAutoReloadForChunkError} from './utils/lazyWithRetry.ts';

window.addEventListener('vite:preloadError', (event) => {
  if (shouldAutoReloadForChunkError()) {
    event.preventDefault();
    markChunkReloadAttempt();
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(<App />);
