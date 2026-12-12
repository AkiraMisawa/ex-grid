import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
// Once, in the module that starts the application: Mantine's stylesheet first, then the grid's, then the Wrapper's,
// which maps the grid's Visual Tokens onto the theme. Each product you add goes the same way.
import '@mantine/core/styles.css';
import '@ex-grid/core/styles.css';
import '@ex-grid/mantine/styles.css';
import './app.css';
import App from './App';

const app = document.getElementById('app');
if (app === null) {
    throw new Error('index.html holds no #app to draw in.');
}
createRoot(app).render(
    <StrictMode>
        <MantineProvider defaultColorScheme="auto">
            <App />
        </MantineProvider>
    </StrictMode>,
);
