// What a QR code has to say so that a phone offers to join the Wi-Fi.
const safe = (s) => s.replace(/([\\;,:"])/g, '\\$1');
export const wifi = ({ name, pass, kind, hidden }) => `WIFI:T:${pass ? kind : 'nopass'};S:${safe(name)};${pass ? `P:${safe(pass)};` : ''}${hidden ? 'H:true;' : ''};`;
