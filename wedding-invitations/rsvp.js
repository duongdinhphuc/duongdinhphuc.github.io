/* Khách trả lời "Sẽ đến / Không đến" trên thiệp, gửi về sổ tay cưới.
   Sổ tay giữ khoá bí mật (trong nội dung đã mã hoá của sổ tay), khoá công khai nằm ở wed_rsvp/{hộp}.
   Khách mã hoá câu trả lời bằng khoá công khai (ECDH P-256 + AES-GCM): chỉ sổ tay đọc được,
   kể cả người khác có link thiệp cũng không xem được ai trả lời gì. Luật: ../lunar-new-year/FIREBASE.md */
const RSVP = (() => {
  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const EC = { name: 'ECDH', namedCurve: 'P-256' }, C = crypto.subtle;
  const BOX = /^[A-Za-z0-9_-]{16}$/, GID = /^[A-Za-z0-9]{1,24}$/;
  const aes = (priv, pub, use) => C.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, [use]);
  /* tạo hộp mới: {box, pub (87 ký tự), jwk (khoá bí mật)} */
  async function make() {
    const k = await C.generateKey(EC, true, ['deriveKey']);
    return { box: b64u(crypto.getRandomValues(new Uint8Array(12))), pub: b64u(new Uint8Array(await C.exportKey('raw', k.publicKey))), jwk: await C.exportKey('jwk', k.privateKey) };
  }
  /* khách: mã hoá câu trả lời → chuỗi base64url (khoá tạm 65 byte + iv 12 byte + nội dung) */
  async function seal(pub, obj) {
    const P = await C.importKey('raw', unb64u(pub), EC, false, []), e = await C.generateKey(EC, true, ['deriveKey']);
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, await aes(e.privateKey, P, 'encrypt'), new TextEncoder().encode(JSON.stringify(obj))));
    const ep = new Uint8Array(await C.exportKey('raw', e.publicKey)), out = new Uint8Array(65 + 12 + ct.length);
    out.set(ep); out.set(iv, 65); out.set(ct, 77); return b64u(out);
  }
  /* sổ tay: giải mã bằng khoá bí mật */
  async function open(jwk, d) {
    const u = unb64u(d), K = await C.importKey('jwk', jwk, EC, false, ['deriveKey']), E = await C.importKey('raw', u.slice(0, 65), EC, false, []);
    return JSON.parse(new TextDecoder().decode(await C.decrypt({ name: 'AES-GCM', iv: u.slice(65, 77) }, await aes(K, E, 'decrypt'), u.slice(77))));
  }
  /* tên khách trong link thiệp: UTF-8 → base64url (giống WED.b64 trong templates.js) */
  const name64 = n => b64u(new TextEncoder().encode(String(n || '').trim().replace(/\s+/g, ' ').slice(0, 60)));
  /* mã khách khi link không có sẵn (khách tự gõ tên): 12 ký tự đầu dấu vân tay của tên đã bỏ dấu */
  async function slotOf(name) {
    const f = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
    return 'n' + b64u(new Uint8Array(await C.digest('SHA-256', new TextEncoder().encode(f)))).replace(/[_-]/g, '').slice(0, 12);
  }
  return { make, seal, open, name64, slotOf, BOX, GID, b64u };
})();
