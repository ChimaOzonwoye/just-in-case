import { render } from 'preact';
import { App } from './App';
import './style.css';

render(<App />, document.getElementById('app')!);

// Earlier versions kept answers here. Nothing reads them now.
globalThis.indexedDB?.deleteDatabase('just-in-case');

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Offline use is not available:', error);
  });
}
