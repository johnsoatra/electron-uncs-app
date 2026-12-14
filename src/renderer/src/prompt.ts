const host = document.getElementById('host') as HTMLElement;
const what = document.getElementById('what') as HTMLElement;
const icons = document.querySelectorAll<HTMLElement>('.icon');
const answer = (choice: 'allow' | 'block' | 'dismiss'): void =>
  window.permissionPrompt.answer(choice);

window.permissionPrompt.onShow((origin, keys) => {
  host.textContent = `${origin} wants to`;
  what.textContent = `Use your ${keys.join(' and ')}`;
  icons.forEach((icon) => icon.toggleAttribute('hidden', !keys.includes(icon.dataset.key ?? '')));
});

document.getElementById('allow')?.addEventListener('click', () => answer('allow'));
document.getElementById('block')?.addEventListener('click', () => answer('block'));
document.getElementById('dismiss')?.addEventListener('click', () => answer('dismiss'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') answer('dismiss');
});
