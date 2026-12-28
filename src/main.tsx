import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

const isBlockyProto =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('proto') === 'blocky';

const ProtoBlockyApp = isBlockyProto ? lazy(() => import('./proto/ProtoBlockyApp')) : null;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {ProtoBlockyApp ? (
      <Suspense fallback={null}>
        <ProtoBlockyApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
