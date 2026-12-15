const items = Array.from(document.querySelectorAll<HTMLButtonElement>('.item'));

const focusAt = (index: number): void => {
  items[(index + items.length) % items.length].focus();
};

window.permissionsMenu.onState((state) => {
  items.forEach((item) => {
    const key = item.dataset.key;
    if (!key) return;
    item.classList.toggle('on', state[key]);
    item.setAttribute('aria-checked', String(state[key]));
  });
});

items.forEach((item) => {
  item.addEventListener('mouseenter', () => item.focus());
  item.addEventListener('mouseleave', () => item.blur());
  item.addEventListener('click', () => {
    const key = item.dataset.key;
    if (key) window.permissionsMenu.toggle(key);
    else window.permissionsMenu.reset();
  });
});

(document.getElementById('close') as HTMLButtonElement)?.addEventListener('click', () =>
  window.permissionsMenu.close(),
);

document.addEventListener('keydown', (event) => {
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  if (event.key === 'ArrowDown') focusAt(index + 1);
  else if (event.key === 'ArrowUp') focusAt(index < 0 ? -1 : index - 1);
  else if (event.key === 'Escape') window.permissionsMenu.close();
  else return;
  event.preventDefault();
});

const clearFocus = (): void => (document.activeElement as HTMLElement | null)?.blur();

window.addEventListener('blur', clearFocus);

document.addEventListener('visibilitychange', clearFocus);
