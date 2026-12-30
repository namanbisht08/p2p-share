import { $, copy, el, themeButton } from '../shared/ui.js';
const pat = $('#pat'), text = $('#text'), swap = $('#swap'), LONG = 1500; let w = null, timer = 0, stop = 0, swapped = '';
const say = (t, bad) => { $('#say').textContent = t; $('#say').classList.toggle('bad', !!bad); }, flags = () => [...document.querySelectorAll('#flags input:checked')].map((i) => i.value).join('');
function paint(list) { const t = text.value, kids = []; let at = 0; for (const m of list) { kids.push(t.slice(at, m.at), el('mark', { textContent: m.text })); at = m.at + m.text.length; } $('#marked').replaceChildren(...kids, t.slice(at)); }
function run() {
  clearTimeout(stop); w?.terminate(); w = null; swapped = ''; $('#copy').disabled = true; const blank = (t, bad) => { say(t, bad); paint([]); $('#found').replaceChildren(); $('#cell').hidden = true; $('#res').textContent = ''; }; if (!pat.value) return blank('Type a pattern to see what it matches.');
  w = new Worker('/regex/worker.js'); const id = w; stop = setTimeout(() => { id.terminate(); blank('Stopped: this pattern takes too long on this text. Look for a repeat inside a repeat, such as (a+)+.', true); }, LONG);
  w.onmessage = ({ data: d }) => {
    clearTimeout(stop); id.terminate(); if (w !== id) return; w = null; if (d.bad) return blank(d.bad, true);
    const n = d.list.length; say(n ? `${d.more ? 'More than ' : ''}${n.toLocaleString('en')} match${n > 1 ? 'es' : ''}` : 'No match'); paint(d.list); $('#cell').hidden = !n;
    $('#found').replaceChildren(...d.list.slice(0, 200).map((m, i) => el('li', {}, m.text || '(empty)', el('small', { textContent: `Match ${i + 1}, at ${m.at}` }), ...m.groups.map((g, k) => el('small', { textContent: `Group ${k + 1}: ${g ?? 'not used'}` })), ...Object.entries(m.names || {}).map(([k, g]) => el('small', { textContent: `${k}: ${g ?? 'not used'}` }))))); if (n > 200) $('#found').append(el('li', { textContent: `and ${(n - 200).toLocaleString('en')} more` }));
    swapped = d.swapped ?? ''; $('#res').textContent = swapped; $('#copy').disabled = !swapped;
  };
  w.postMessage({ source: pat.value, flags: flags(), text: text.value, swap: $('#doswap').checked ? swap.value : null });
}
const soon = () => { clearTimeout(timer); timer = setTimeout(run, 120); }; pat.oninput = text.oninput = swap.oninput = soon; $('#flags').onchange = run; $('#doswap').onchange = (e) => { $('#swaps').hidden = !e.target.checked; run(); };
$('#copy').onclick = (e) => copy(swapped, 'Copied', e.currentTarget); themeButton(); run();
