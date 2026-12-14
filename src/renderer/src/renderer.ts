const menuButton = document.getElementById('permissions') as HTMLButtonElement;

menuButton.addEventListener('click', () => {
  const { right, bottom } = menuButton.getBoundingClientRect();
  window.titleBar.openMenu(Math.round(right), Math.round(bottom));
});

window.titleBar.onMenuOpen((open) => menuButton.classList.toggle('open', open));
