import './styles.css';
import { startApp } from './app';
import { applyTheme, currentTheme, watchSystemTheme } from './theme/theme';

applyTheme(currentTheme());
watchSystemTheme();
startApp(document.getElementById('app')!);
