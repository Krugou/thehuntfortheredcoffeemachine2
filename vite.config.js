import basicSsl from '@vitejs/plugin-basic-ssl';
import {defineConfig} from 'vite';

export default defineConfig({
	// Relative base: the same build works on GitHub Pages' sub-path and on localhost.
	base: './',
	build: {target: 'es2022', chunkSizeWarningLimit: 1200},
	plugins: process.env.USE_SSL === 'true' ? [basicSsl()] : [],
});
