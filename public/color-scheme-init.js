// Dunkler Modus ohne Aufblitzen: Wahl (oder Geräteeinstellung) vor dem ersten Zeichnen setzen.
// Liegt als eigene Datei vor, weil die Content Security Policy (public/_headers) keine
// Inline-Skripte erlaubt. Die Farben selbst setzt später ThemeContext (applyTheme); hier nur
// Grund und Schema. Muss synchron im <head> stehen (kein defer/async/module).
try {
  var saved = localStorage.getItem('rom2028.colorScheme');
  var dark = saved === 'dark' || (saved !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) {
    var root = document.documentElement;
    root.dataset.scheme = 'dark';
    root.style.colorScheme = 'dark';
    root.style.setProperty('--c-canvas', '17 20 24');
    root.style.setProperty('--c-body', '211 217 224');
  }
} catch (e) {}
