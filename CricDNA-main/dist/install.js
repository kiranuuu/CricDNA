'use strict';
(() => {
  const button = document.getElementById('installAppBtn');
  const dialog = document.getElementById('installAppDialog');
  let promptEvent = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const update = () => {
    button.hidden = standalone();
    if (standalone() && dialog.open) dialog.close();
  };
  update();
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    button.classList.add('ready');
    update();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    button.hidden = true;
    if (dialog.open) dialog.close();
  });
  const mm = matchMedia('(display-mode: standalone)');
  if (mm.addEventListener) mm.addEventListener('change', update);
  button.addEventListener('click', async () => {
    if (promptEvent) {
      const event = promptEvent;
      promptEvent = null;
      button.classList.remove('ready');
      try {
        await event.prompt();
        const result = await event.userChoice;
        if(result.outcome === 'accepted') return;
      } catch(err) {
        console.warn('CricDNA install prompt unavailable:', err);
      }
    }
    dialog.showModal();
  });
  document.getElementById('installDialogClose').addEventListener('click', () => dialog.close());
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', {scope:'/', updateViaCache:'none'})
        .catch(err => console.warn('CricDNA service worker registration unavailable:', err));
    });
  }
})();
