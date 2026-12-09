const $ = (id) => document.getElementById(id);
const sessionKey = 'language-flashcards:study';
let phrases = [];
let phraseIds = [];
let session = newSession();
let revealed = false;

function shuffledOrder(start = 0) {
  const order = Array.from({ length: phrases.length - start }, (_, index) => start + index);
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

function newSession() {
  return { reversed: false, index: 0, order: shuffledOrder(), reviewQueue: [], repeatQueue: [] };
}

function restoreSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    if (!saved || typeof saved.reversed !== 'boolean') return;

    const { index, order, reviewQueue, repeatQueue } = saved;
    const isPhraseIndex = (id) => Number.isInteger(id) && id >= 0 && id < phrases.length;
    const isQueue = (queue) => Array.isArray(queue) && queue.every(isPhraseIndex);
    if (!isQueue(reviewQueue) || !isQueue(repeatQueue)) return;
    if (order !== undefined && (!isQueue(order) || new Set(order).size !== order.length || order.some(id => id >= order.length))) return;

    const count = reviewQueue.length || (order?.length ?? phrases.length);
    if (!Number.isInteger(index) || index < 0 || index >= count) return;

    if (order === undefined) {
      // Keep the current card and completed portion when upgrading an older session.
      const firstUnseen = reviewQueue.length ? 0 : index + 1;
      const seen = Array.from({ length: firstUnseen }, (_, id) => id);
      saved.order = [...seen, ...shuffledOrder(firstUnseen)];
    } else {
      // Keep the saved order when new cards are appended to the deck.
      saved.order = [...order, ...shuffledOrder(order.length)];
    }
    return saved;
  } catch {
    // Storage can be unavailable, or a saved session can be invalid.
  }
}

function saveSession() {
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
  } catch {
    // Keep the current study session usable when storage is unavailable.
  }
}

function reset() {
  session = newSession();
  revealed = false;
  saveSession();
  render();
}

function currentPhraseIndex() {
  return session.reviewQueue[session.index] ?? session.order[session.index];
}

function render() {
  const { index, reversed, repeatQueue, reviewQueue } = session;
  const isReviewing = reviewQueue.length > 0;
  const count = reviewQueue.length || phrases.length;
  const phraseIndex = currentPhraseIndex();
  const item = phrases[phraseIndex];
  const source = reversed ? 'sr' : 'en';
  const target = reversed ? 'en' : 'sr';
  $('source-language').textContent = reversed ? 'SERBIAN' : 'ENGLISH';
  $('target-language').textContent = revealed ? (reversed ? 'ENGLISH' : 'SERBIAN') : '';
  $('phrase').textContent = item?.[source] || 'No phrases available.';
  $('phrase').lang = item && reversed ? 'sr-Latn' : 'en';
  $('translation').textContent = item?.[target] || '';
  $('translation').lang = reversed ? 'en' : 'sr-Latn';
  $('translation').hidden = !revealed;
  $('placeholder').hidden = !item || revealed;
  $('reveal').textContent = revealed ? 'Hide translation' : 'Show translation';
  $('reveal').setAttribute('aria-expanded', String(revealed));
  $('switch').setAttribute('aria-checked', String(reversed));
  $('direction-en').classList.toggle('selected', !reversed);
  $('direction-sr').classList.toggle('selected', reversed);
  $('counter').textContent = `${isReviewing ? 'Review · ' : ''}${item ? index + 1 : 0} / ${count}`;
  $('reset').disabled = !item;
  $('switch').disabled = !item;
  $('reveal').disabled = !item;
  $('previous').disabled = !item || index === 0;
  $('repeat').disabled = !item;
  $('repeat').setAttribute('aria-pressed', String(repeatQueue.includes(phraseIds[phraseIndex])));
  $('next').disabled = !item || (phrases.length === 1 && !isReviewing && !repeatQueue.length);
  $('next').textContent = 'Next →';
  if (item && index === count - 1) {
    $('next').textContent = repeatQueue.length ? 'Start review →' : 'Start over ↻';
  }
  const percent = item ? Math.round((index + 1) / count * 100) : 0;
  $('progress').style.width = `${percent}%`;
  $('progress').parentElement.setAttribute('aria-valuenow', String(percent));
}

function setPhrases(data) {
  if (!Array.isArray(data) || !data.length || !data.every(item => item && typeof item.en === 'string' && item.en.trim() && typeof item.sr === 'string' && item.sr.trim())) {
    throw new Error('The JSON file must contain a list of phrases with non-empty en and sr fields.');
  }
  phrases = data;
  // Identical phrase pairs can occur on more than one card.
  const firstIndexByPhrase = new Map();
  phraseIds = phrases.map(({ en, sr }, index) => {
    const key = JSON.stringify([en, sr]);
    if (!firstIndexByPhrase.has(key)) firstIndexByPhrase.set(key, index);
    return firstIndexByPhrase.get(key);
  });
  session = restoreSession() ?? newSession();
  saveSession();
  render();
}

function next() {
  if ($('next').disabled) return;
  const { reviewQueue, repeatQueue } = session;
  const count = reviewQueue.length || phrases.length;
  if (session.index < count - 1) {
    session.index++;
  } else {
    session.index = 0;
    session.reviewQueue = repeatQueue;
    session.repeatQueue = [];
  }
  revealed = false;
  saveSession();
  render();
}

function previous() {
  if (session.index === 0) return;
  session.index--;
  revealed = false;
  saveSession();
  render();
}

function markForRepeat() {
  const id = phraseIds[currentPhraseIndex()];
  if (id === undefined || session.repeatQueue.includes(id)) return;
  session.repeatQueue.push(id);
  saveSession();
  render();
}

function toggleTranslation() {
  if (!phrases.length) return;
  revealed = !revealed;
  saveSession();
  render();
}

$('reset').addEventListener('click', reset);
$('reveal').addEventListener('click', toggleTranslation);
$('next').addEventListener('click', next);
$('previous').addEventListener('click', previous);
$('repeat').addEventListener('click', markForRepeat);
$('switch').addEventListener('click', () => {
  session.reversed = !session.reversed;
  revealed = false;
  saveSession();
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
    if (!response.ok) throw new Error('The phrases.json file is unavailable.');
    setPhrases(await response.json());
  } catch (error) {
    render();
    $('status').textContent = `Could not load phrases. ${error.message}`;
  }
}

init();
