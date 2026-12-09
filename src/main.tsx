import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import 'tdesign-react/es/style/index.css';
import './styles.css';
import ApprovalsPage from './pages/ApprovalsPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/sales/approvals" element={<ApprovalsPage />} />
        <Route path="*" element={<Navigate to="/sales/approvals" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
