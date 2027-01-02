// Entry point. Styles first, then the game bootstrap; modules declare their own dependencies.
import './styles/base.css';
import './styles/ui.css';
import './styles/overlays.css';
import './styles/menu.css';
import './main.js';

// Debug handle for the browser console, dev server only
if (import.meta.env.DEV) {
  Promise.all([import('./core/state.js'), import('./world/terrain.js')])
    .then(([{ state }, { terrain }]) => { window.drively = { state, terrain }; });
}
