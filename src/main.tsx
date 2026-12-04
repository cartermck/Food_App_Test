import { render } from 'preact';
import { App } from './app';
import { registerOffline } from './offline';
// Font bundled with the site (no request to Google or anyone else).
import '@fontsource-variable/archivo/wdth.css';
import './styles.css';

render(<App />, document.getElementById('app')!);
registerOffline(() => window.dispatchEvent(new Event('prices-updated')));
