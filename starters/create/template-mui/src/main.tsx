import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider, createTheme } from '@mui/material/styles';
// Once, in the module that starts the application: the grid's stylesheet, then the Wrapper's, which reads the
// theme's CSS variables. Each product you add goes the same way.
import '@ex-grid/core/styles.css';
import '@ex-grid/mui/styles.css';
import './app.css';
import App from './App';

// The Wrapper reads the theme's colours as CSS variables, so the theme is made with them: a theme without is
// refused by name. Both schemes, following the system's.
const theme = createTheme({ cssVariables: true, colorSchemes: { light: true, dark: true } });

const app = document.getElementById('app');
if (app === null) {
    throw new Error('index.html holds no #app to draw in.');
}
createRoot(app).render(
    <StrictMode>
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <App />
        </ThemeProvider>
    </StrictMode>,
);
