const $ = (id) => document.getElementById(id);
let phrases = [];
let index = 0;
let reversed = false;
let revealed = false;

function render() {
  const item = phrases[index];
  const source = reversed ? 'sr' : 'en';
  const target = reversed ? 'en' : 'sr';
  $('source-language').textContent = reversed ? 'SRPSKI' : 'ENGLESKI';
  $('target-language').textContent = revealed ? (reversed ? 'ENGLESKI' : 'SRPSKI') : '';
  $('phrase').textContent = item?.[source] || 'Fraze nisu dostupne.';
  $('phrase').lang = item && !reversed ? 'en' : 'sr-Latn';
  $('translation').textContent = item?.[target] || '';
  $('translation').lang = reversed ? 'en' : 'sr-Latn';
  $('translation').hidden = !revealed;
  $('placeholder').hidden = !item || revealed;
  $('reveal').textContent = revealed ? 'Sakrij prevod' : 'Prikaži prevod';
  $('reveal').setAttribute('aria-expanded', String(revealed));
  $('switch').setAttribute('aria-checked', String(reversed));
  $('direction-en').classList.toggle('selected', !reversed);
  $('direction-sr').classList.toggle('selected', reversed);
  $('counter').textContent = `${item ? index + 1 : 0} / ${phrases.length}`;
  $('switch').disabled = !item;
  $('reveal').disabled = !item;
  $('previous').disabled = !item || index === 0;
  $('next').disabled = !item || phrases.length < 2;
  $('next').textContent = item && index === phrases.length - 1 ? 'Od početka ↻' : 'Sledeća →';
  const percent = item ? Math.round((index + 1) / phrases.length * 100) : 0;
  $('progress').style.width = `${percent}%`;
  $('progress').parentElement.setAttribute('aria-valuenow', String(percent));
}

function setPhrases(data) {
  if (!Array.isArray(data) || !data.length || !data.every(item => item && typeof item.en === 'string' && item.en.trim() && typeof item.sr === 'string' && item.sr.trim())) {
    throw new Error('JSON mora sadržati niz objekata sa nepraznim poljima en i sr.');
  }
  phrases = data;
  index = 0;
  revealed = false;
  render();
}

function next() {
  if (phrases.length < 2) return;
  index = (index + 1) % phrases.length;
  revealed = false;
  render();
}

function previous() {
  if (index === 0) return;
  index--;
  revealed = false;
  render();
}

function toggleTranslation() {
  if (!phrases.length) return;
  revealed = !revealed;
  render();
}

$('reveal').addEventListener('click', toggleTranslation);
$('next').addEventListener('click', next);
$('previous').addEventListener('click', previous);
$('switch').addEventListener('click', () => {
  reversed = !reversed;
  revealed = false;
  render();
});

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
  if (event.target.closest('input, button, textarea, select, [contenteditable]')) return;
  if (event.key === 'ArrowRight') { event.preventDefault(); next(); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); previous(); }
  if (event.code === 'Space') { event.preventDefault(); toggleTranslation(); }
});

async function init() {
  try {
    if (location.protocol === 'file:') {
      setPhrases(JSON.parse($('local-phrases').textContent));
      return;
    }
    const response = await fetch('./phrases.json');
    if (!response.ok) throw new Error('Fajl phrases.json nije dostupan.');
    setPhrases(await response.json());
  } catch (error) {
    render();
    $('status').textContent = `Greška pri učitavanju fraza: ${error.message}`;
  }
}

init();
