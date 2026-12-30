// The pattern runs here, away from the page, so one that never finishes can be stopped.
onmessage = ({ data: { source, flags, text, swap } }) => {
  const list = []; let more = false, re; try { re = new RegExp(source, flags); } catch (e) { return postMessage({ bad: e.message.replace(/^Invalid regular expression: /, '') }); }
  for (const m of flags.includes('g') ? text.matchAll(re) : [text.match(re)]) { if (!m) break; if (list.length === 5000) { more = true; break; } list.push({ at: m.index, text: m[0], groups: m.slice(1), names: m.groups ? { ...m.groups } : null }); }
  postMessage({ list, more, swapped: swap === null ? null : text.replace(re, swap) });
};
