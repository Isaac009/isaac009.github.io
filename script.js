const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
  navigation.classList.remove('is-open');
}
menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('is-open', open);
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
matchMedia('(min-width: 621px)').addEventListener('change', closeMenu);

const lenses = {
  plan: 'Turn complex goals into useful subgoals and executable actions.',
  collaborate: 'Coordinate autonomous agents with people in shared environments.',
  adapt: 'Use feedback and reliability signals to guide better decisions.'
};
document.querySelectorAll('.lens-selector button').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.lens-selector button').forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    document.querySelector('.orbit-graphic').dataset.lens = button.dataset.lens;
    document.querySelector('#lens-description').textContent = lenses[button.dataset.lens];
  });
});

const publications = [...document.querySelectorAll('.publication')];
document.querySelectorAll('[data-filter]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    publications.forEach(item => {
      item.hidden = button.dataset.filter !== 'all' && item.dataset.category !== button.dataset.filter;
    });
    const count = publications.filter(item => !item.hidden).length;
    document.querySelector('.publication-count').textContent = `${count} publication${count === 1 ? '' : 's'}`;
  });
});

document.querySelector('#copy-email').addEventListener('click', async () => {
  const button = document.querySelector('#copy-email');
  const status = document.querySelector('#copy-status');
  try {
    await navigator.clipboard.writeText('isaactnicholaus@gmail.com');
    status.textContent = 'Email address copied.';
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = 'Copy email'; }, 2500);
  } catch {
    status.textContent = 'Select the email address above to copy it, or click it to open your email app.';
  }
});
