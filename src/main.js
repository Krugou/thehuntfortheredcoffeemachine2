import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/bowlby-one/400.css';
import './style.css';
import {Game} from './game/game.js';

const game = new Game(document.getElementById('view'));
game.boot();
if (import.meta.env.DEV) window.hunt = game;
