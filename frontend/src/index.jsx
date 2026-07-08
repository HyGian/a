/**
 * @description Điểm vào chính của ứng dụng Firewall Monitor.
 * Render React app vào DOM với BrowserRouter và AuthProvider bao bọc toàn bộ ứng dụng.
 * @module index
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './contexts/AuthContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
