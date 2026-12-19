const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const fr = document.documentElement.lang === 'fr';
const burger = $('#burger');
const nav = $('#menu');
function menu(open) {
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', open);
}
burger.onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click', e => {
  for (const dropdown of all('.dropdown[open]')) {
    if (!dropdown.contains(e.target) || e.target.closest('a')) dropdown.open = false;
  }
  if (!e.target.closest('nav,#burger') || e.target.closest('nav a')) menu(false);
});
const alternate = $('.lang a');
alternate.addEventListener('click', () => { alternate.hash = location.hash;
  if ($('.patch')) alternate.search='?tile='+$('.patch').selectedIndex;
  if ($('.regions')) alternate.search=location.search;
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('.legend[open]')) $('.legend').open = false;
  else if ($('.zoom')) $('.expand').click();
  else if ($('.dropdown[open]')) $('.dropdown[open]').open = false;
  else menu(false);
});
for (const button of all('[data-copy]')) {
  button.onclick = async () => {
    const pre = button.nextElementSibling;
    const label = button.querySelector('span');
    try {
      await navigator.clipboard.writeText(pre.textContent);
      label.textContent = fr ? 'Copié !' : 'Copied!';
    } catch {
      const selection = getSelection();
      selection.selectAllChildren(pre);
      const copied = document.execCommand('copy');
      label.textContent = copied ? (fr ? 'Copié !' : 'Copied!') : 'Ctrl + C';
    }
    setTimeout(() => label.textContent = fr ? 'Copier' : 'Copy', 2300);
  };
}
for (const button of all('[data-open]')) {
  const panel = document.getElementById(button.dataset.open);
  button.onclick = () => panel.showModal();
  panel.querySelector('.close').onclick = () => panel.close();
  panel.onclick = e => {
    if (e.target === panel && !panel.matches(':hover')) panel.close();
  };
}

function comparison(hero) {
  const scenes = all('.scene');
  const divider = $('.divider');
  const expand = $('.expand');
  const title = expand.getAttribute('aria-label');
  const small = matchMedia('(max-width: 760px)');
  const viewer = $('.viewer');
  let current = 0;
  let position = 68;
  let activePointer = null;
  let expanded = false;

  function move(value) {
    position = Math.min(100, Math.max(0, Math.round(value)));
    hero.style.setProperty('--split', position + '%');
    divider.setAttribute('aria-valuenow', position);
    const space = viewer.clientWidth;
    const left = position * space / 100;
    const right = space - left;
    const full = expanded || small.matches;
    $('.tags').hidden = left < (full ? 125 : Math.max(0.56 * space, 540))
      || right < (full ? 125 : 192 + space * 0.06);
  }
  function reset() {
    const full = expanded || small.matches;
    divider.setAttribute('aria-valuemin', full ? 0 : 55);
    divider.setAttribute('aria-valuemax', full ? 100 : 96);
    move(full ? 50 : 68);
  }
  reset();
  small.addEventListener('change', reset);
  function drag(e) {
    if (e.pointerId !== activePointer) return;
    const box = viewer.getBoundingClientRect();
    move((e.clientX - box.left) * 100 / box.width);
  }
  divider.onpointerdown = e => {
    if (e.button !== 0) return;
    activePointer = e.pointerId;
    divider.setPointerCapture(activePointer);
    hero.classList.add('moving');
  };
  divider.onpointermove = drag;
  divider.onlostpointercapture = () => {
    hero.classList.remove('moving');
    activePointer = null;
    if (!expanded && !small.matches) move(Math.max(55, Math.min(96,position)));
  };
  divider.onkeydown = e => {
    const low = expanded || small.matches ? 0 : 55;
    const high = expanded || small.matches ? 100 : 96;
    const v = {ArrowLeft:position-2, ArrowDown:position-2, ArrowRight:position+2,
      ArrowUp:position+2, Home:low, End:high}[e.key];
    if (v !== undefined) {
      e.preventDefault();
      move(Math.min(high,Math.max(low,v)));
    }
  };
  async function change(step) {
    current = (current + step + scenes.length) % scenes.length;
    const next = scenes[current];
    next.querySelectorAll('[data-src]').forEach(img => {
      img.src = img.dataset.src;
      delete img.dataset.src;
    });
    await Promise.all([...next.querySelectorAll('img')].map(img => img.decode()));
    if (next !== scenes[current]) return;
    scenes.forEach(scene => scene.hidden = scene !== next);
    $('.count').firstChild.textContent = '0' + (current+1) + ' ';
    $('.place span').textContent = next.dataset.place;
  }
  $('.prev').onclick = () => change(-1);
  $('.next').onclick = () => change(1);
  expand.onclick = () => {
    expanded = hero.classList.toggle('zoom');
    expand.setAttribute('aria-pressed',expanded);
    expand.setAttribute('aria-label', expanded ? (fr ? 'Réduire' : 'Collapse') : title);
    $('.legend').open = false;
    for (const block of all('header,main>section:not(.hero),footer,.skip')) block.inert = expanded;
    reset();
    if (expanded) divider.focus({preventScroll:true});
    else expand.focus({preventScroll:true});
  };
  const sections = ['datasets','models','papers','about'].map(id => document.getElementById(id));
  function activeSection() {
    const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight-3;
    const target = bottom ? 'about' : sections.filter(section => section.getBoundingClientRect().top <= 110).pop()?.id;
    nav.classList.toggle('tracking',!!target);
    for (const a of all('nav>a,nav summary')) {
      a.classList.toggle('active', !!target && (a.hash === '#'+target || (!a.hash && target==='datasets')));
    }
  }
  window.addEventListener('scroll',activeSection,{passive:true});
  activeSection();
}
if ($('.hero')) comparison($('.hero'));
