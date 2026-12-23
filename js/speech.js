// Озвучка встроенным голосом телефона, без интернета и без ИИ
const synth = window.speechSynthesis;
const FAVOURITE = ['anna', 'petra', 'helena', 'markus', 'viktor', 'martin', 'google deutsch'];
let voice = null, known = 0;

function choose() {
  const all = synth.getVoices();
  known = all.length;
  const score = v => {
    const n = v.name.toLowerCase(), i = FAVOURITE.findIndex(f => n.includes(f));
    return (i < 0 ? 100 : i * 2) + (/de[-_]DE/i.test(v.lang) ? 0 : 50) - (/premium|enhanced|премиум|улучш/i.test(v.name) ? 1 : 0);
  };
  voice = all.filter(v => /^de([-_]|$)/i.test(v.lang)).sort((a, b) => score(a) - score(b))[0] || null;
}
if (synth) {
  choose();
  synth.addEventListener?.('voiceschanged', choose);
}

// Возвращает false, если озвучить нельзя
export function speak(text) {
  if (!synth) return false;
  if (!voice) choose();
  if (known && !voice) return false;
  if (synth.speaking || synth.pending) synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\s*\/\s*/g, ', '));
  u.lang = 'de-DE';
  if (voice) u.voice = voice;
  u.rate = 0.92;
  synth.speak(u);
  return true;
}
export const hush = () => synth?.cancel();
