// What a picture file carries besides the picture. place: a GPS position. any: anything at all, such as camera and time.
export function hidden(a) {
  const v = new DataView(a.buffer, a.byteOffset, a.byteLength), tag = (i) => String.fromCharCode(...a.subarray(i, i + 4)), r = { any: false, place: false };
  try {
    if (v.getUint16(0) === 0xffd8) for (let i = 2; i + 4 < a.length && a[i] === 0xff && a[i + 1] !== 0xda; i += 2 + v.getUint16(i + 2)) { if ((a[i + 1] > 0xe0 && a[i + 1] < 0xf0 && a[i + 1] !== 0xe2 && a[i + 1] !== 0xee) || a[i + 1] === 0xfe) r.any = true; if (a[i + 1] === 0xe1 && tag(i + 4) === 'Exif') r.place ||= gps(v, i + 10); }
    else if (v.getUint32(0) === 0x89504e47) for (let i = 8; i + 8 <= a.length; i += 12 + v.getUint32(i)) { const t = tag(i + 4); if (/^(eXIf|tEXt|iTXt|zTXt|tIME)$/.test(t)) r.any = true; if (t === 'eXIf') r.place ||= gps(v, i + 8); }
    else if (tag(0) === 'RIFF' && tag(8) === 'WEBP') for (let i = 12; i + 8 <= a.length; ) { const t = tag(i), n = v.getUint32(i + 4, true); if (t === 'EXIF' || t === 'XMP ') r.any = true; if (t === 'EXIF') r.place ||= gps(v, i + (tag(i + 8) === 'Exif' ? 14 : 8)); i += 8 + n + (n & 1); }
  } catch { r.any = true; }   // cut short or odd: treat it as carrying something
  return r;
}
function gps(v, at) {   // is there a latitude in the TIFF block that starts here?
  const le = v.getUint16(at) === 0x4949, find = (ifd, want) => { for (let k = 0, n = v.getUint16(ifd, le); k < n; k++) if (v.getUint16(ifd + 2 + 12 * k, le) === want) return ifd + 2 + 12 * k; return 0; };
  try { const e = find(at + v.getUint32(at + 4, le), 0x8825); return !!e && !!find(at + v.getUint32(e + 8, le), 2); } catch { return false; }
}
