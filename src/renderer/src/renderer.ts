const menuButton = document.getElementById('settings') as HTMLButtonElement;
const updateButton = document.getElementById('update') as HTMLButtonElement;
const updateLabel = document.getElementById('update-label') as HTMLSpanElement;

menuButton.addEventListener('click', () => {
  const { right, bottom } = menuButton.getBoundingClientRect();
  window.titleBar.openMenu(Math.round(right), Math.round(bottom));
});

window.titleBar.onMenuOpen((open) => menuButton.classList.toggle('open', open));

updateButton.addEventListener('click', () => window.updater.install());

window.updater.onState(({ status, version, percent }) => {
  updateButton.hidden = status === 'none';
  updateButton.disabled = status !== 'available';
  if (status === 'downloading') {
    updateLabel.textContent = `Updating ${percent}%`;
    updateButton.title = 'Downloading the update';
  } else if (status === 'installing') {
    updateLabel.textContent = 'Restarting…';
    updateButton.title = 'Installing the update';
  } else {
    updateLabel.textContent = 'Update';
    updateButton.title = `Update to v${version}`;
  }
});
