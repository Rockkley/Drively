// Main menu navigation, graphics section and landscape lock.
export function createMainMenu({ extras, state, pause }) {
  const $ = id => document.getElementById(id);
  const root = $('start-overlay');
  const pages = root.querySelectorAll('[data-page]');
  const gfxPanel = document.querySelector('#pause-overlay [data-pane="gfx"]');
  const gfxHome = gfxPanel && gfxPanel.parentNode;
  const gfxNext = gfxPanel && gfxPanel.nextSibling;

  function show(name) {
    pages.forEach(p => p.classList.toggle('active', p.dataset.page === name));
    if (!gfxPanel) return;
    // One graphics panel shared by the menu and the pause screen
    if (name === 'gfx') { $('menu-gfx').append(gfxPanel); gfxPanel.classList.remove('hidden'); }
    else if (gfxPanel.parentNode !== gfxHome) { gfxHome.insertBefore(gfxPanel, gfxNext); gfxPanel.classList.add('hidden'); }
  }
  root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => show(b.dataset.go)));
  $('btn-start').addEventListener('click', () => show('home'));

  if (gfxPanel) {
    for (const [key, label] of [['ao', 'Ambient occlusion (тяжёлый)'], ['dof', 'Глубина резкости']]) {
      const row = document.createElement('button');
      row.className = 'fx-row';
      const paint = () => { row.textContent = `${label}: ${extras.options[key] ? 'вкл' : 'выкл'}`; };
      row.addEventListener('click', () => { extras.set(key, !extras.options[key]); paint(); });
      paint();
      gfxPanel.append(row);
    }
  }

  // Landscape only: lock where the platform allows it, otherwise cover the portrait view
  const lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
  $('btn-start').addEventListener('click', lock);
  const portrait = window.matchMedia('(orientation: portrait)');
  portrait.addEventListener('change', e => { if (e.matches && state.phase === 'playing') pause(); });
  show('home');
}
