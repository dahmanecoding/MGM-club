export const appDisplay = matchMedia('(display-mode: standalone)');
export const isApp = () => appDisplay.matches || navigator.standalone === true || new URLSearchParams(location.search).get('app') === '1';
let installPrompt;
const installButton = document.createElement('button');
installButton.type = 'button';
installButton.className = 'install-app';
installButton.textContent = 'Installa MGM';
document.querySelector('header').append(installButton);
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; });
window.addEventListener('appinstalled', () => { installPrompt = null; installButton.hidden = true; });
installButton.addEventListener('click', async () => {
  if (installPrompt) { await installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; return; }
  let help = document.querySelector('#install-help');
  if (!help) {
    help = document.createElement('dialog'); help.id = 'install-help';
    help.innerHTML = `<form method="dialog"><button class="install-close" aria-label="Chiudi istruzioni">×</button><h2>MGM, sempre con te.</h2><p>Su iPhone o iPad: apri il sito in Safari, tocca <strong>Condividi</strong>, poi <strong>Aggiungi alla schermata Home</strong> e attiva “Apri come app”.</p><p>Su Android: apri il menu del browser e scegli <strong>Installa app</strong> oppure <strong>Aggiungi a schermata Home</strong>.</p><a class="button" href="/?app=1#home">Esplora l’app</a><button class="button secondary">Ho capito</button></form>`;
    document.body.append(help);
  }
  help.showModal();
});
export function syncAppShell(route) {
  document.body.classList.toggle('app-mode', isApp());
  installButton.hidden = isApp();
  document.querySelectorAll('.app-nav a').forEach(a => {
    const active = a.dataset.route === route;
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
