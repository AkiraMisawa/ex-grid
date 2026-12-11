import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Once, in the module that starts the application: the grid's stylesheet, then each product's you add.
import '@ex-grid/core/styles.css';
import './app.css';
import App from './App';

const app = document.getElementById('app');
if (app === null) {
    throw new Error('index.html holds no #app to draw in.');
}
createRoot(app).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
