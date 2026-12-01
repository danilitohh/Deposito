import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './styles.css';

const accessParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
const accessToken = accessParams.get('access');

if (accessToken) {
  sessionStorage.setItem('deposito_access_token', accessToken);
  window.history.replaceState(
    {},
    document.title,
    window.location.pathname + window.location.search,
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <App />
    </HashRouter>
  </React.StrictMode>,
);
