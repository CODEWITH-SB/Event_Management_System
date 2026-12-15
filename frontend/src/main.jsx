import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppDataProvider } from './context/AppDataContext';
import { NotificationProvider } from './context/NotificationContext';
import App from './App';
import './styles/variables.css';
import './styles/global.css';
import './styles/layout.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <NotificationProvider>
        <AppDataProvider>
          <App />
        </AppDataProvider>
      </NotificationProvider>
    </BrowserRouter>
  </StrictMode>
);
