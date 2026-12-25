import basicSsl from '@vitejs/plugin-basic-ssl';
import {execFileSync} from 'node:child_process';
import {defineConfig} from 'vite';
import pwa from './pwa-plugin.js';

/** The latest commit, for "Last update" on the title screen. */
function update() {
	try {
		const [date, text] = execFileSync('git', ['log', '-1', '--format=%cI%n%s'], {encoding: 'utf8'}).trim().split('\n');
		return {date, text};
	} catch { return null; }
}

export default defineConfig({
	// Relative base: the same build works on GitHub Pages' sub-path and on localhost.
	base: './',
	build: {target: 'es2022', chunkSizeWarningLimit: 1200},
	define: {__UPDATE__: JSON.stringify(update())},
	plugins: [pwa(), ...(process.env.USE_SSL === 'true' ? [basicSsl()] : [])],
});
