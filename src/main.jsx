import '@fontsource/lexend/400.css';
import '@fontsource/lexend/500.css';
import '@fontsource/lexend/600.css';
import '@fontsource/lexend/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// Picu pemuatan font bobot 400 lebih awal sebelum Blockly mengukur teks SVG
try {
  document.fonts?.load?.("400 14pt 'Lexend'");
  document.fonts?.load?.("500 15px 'Lexend'");
} catch {
  /* abaikan */
}

createRoot(document.getElementById('root')).render(<App />);
