import React from 'react';
import ReactDOM from 'react-dom/client';
import type { MotorLabAPI } from '../preload/index';
import { App } from './App';
import './styles/tokens.css';

declare global {
  interface Window {
    motorlab?: MotorLabAPI;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
