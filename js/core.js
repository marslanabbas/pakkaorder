/* PakkaOrder core: pure logic, no DOM. Used by the page and by node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakkaCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LIVE_URL = 'https://marslanabbas.github.io/pakkaorder/';
  var COLORS = ['#0f7a4a', '#1d4ed8', '#b42318', '#7a3fc2', '#b54708', '#0e7490'];
  var MAX_PRODUCTS = 30;
  var LIMITS = { name: 40, tagline: 80, product: 50, advance: 160, notePrompt: 60 };

  function str(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }
  function num(v) {
    if (typeof v === 'string') v = v.replace(/,/g, '').trim();
    if (v === '' || v == null) return 0;
    var n = Number(v);
    return isFinite(n) && n >= 0 ? Math.round(n) : NaN;
  }

  /* Pakistani mobile numbers: 03XXXXXXXXX, +92 3XX..., 0092..., 3XXXXXXXXX -> "923XXXXXXXXX" or null */
  function normalizePhone(s) {
    var d = String(s == null ? '' : s).replace(/\D/g, '');
    if (d.indexOf('0092') === 0) d = d.slice(2);
    if (d.length === 11 && d.indexOf('03') === 0) d = '92' + d.slice(1);
    else if (d.length === 10 && d.charAt(0) === '3') d = '92' + d;
    return /^923\d{9}$/.test(d) ? d : null;
  }
  function prettyPhone(p92) {
    return p92 ? '0' + p92.slice(2, 5) + ' ' + p92.slice(5) : '';
  }

  function money(n) {
    var neg = n < 0; n = Math.abs(Math.round(n || 0));
    return (neg ? '−' : '') + 'Rs ' + n.toLocaleString('en-US');
  }

  /* ---- shop <-> link ---- */
  function cleanShop(raw) {
    raw = raw || {};
    var products = (Array.isArray(raw.products) ? raw.products : []).slice(0, MAX_PRODUCTS).map(function (p) {
      return { name: str(p && p.name, LIMITS.product), price: num(p && p.price) };
    });
    var color = Number(raw.color);
    return {
      name: str(raw.name, LIMITS.name),
      tagline: str(raw.tagline, LIMITS.tagline),
      whatsapp: str(raw.whatsapp, 20),
      color: color >= 0 && color < COLORS.length ? Math.floor(color) : 0,
      products: products,
      delivery: num(raw.delivery),
      freeAbove: num(raw.freeAbove),
      advance: !!raw.advance,
      advanceText: str(raw.advanceText, LIMITS.advance),
      notePrompt: str(raw.notePrompt, LIMITS.notePrompt)
    };
  }

  /* Returns { ok, errors: {field: message}, shop } with phone normalised. */
  function validateShop(raw) {
    var s = cleanShop(raw), e = {};
    if (!s.name) e.name = 'Shop ka naam likhein.';
    var p = normalizePhone(s.whatsapp);
    if (!p) e.whatsapp = 'Sahi WhatsApp number likhein, jaise 0300 1234567.';
    var good = s.products.filter(function (x) { return x.name && x.price > 0; });
    s.products.forEach(function (x, i) {
      if (!x.name && !x.price) return;
      if (!x.name) e['p' + i] = 'Product ka naam likhein.';
      else if (!(x.price > 0)) e['p' + i] = 'Price Rs mein likhein (sirf number).';
    });
    if (!good.length) e.products = 'Kam az kam 1 product naam aur price ke saath.';
    if (isNaN(s.delivery)) e.delivery = 'Sirf number likhein.';
    if (isNaN(s.freeAbove)) e.freeAbove = 'Sirf number likhein.';
    if (s.advance && !s.advanceText) e.advanceText = 'Advance kahan bhejein? Account ki detail likhein.';
    var ok = Object.keys(e).length === 0;
    var out = ok ? {
      name: s.name, tagline: s.tagline, whatsapp: p, color: s.color, products: good,
      delivery: s.delivery, freeAbove: s.freeAbove, advance: s.advance,
      advanceText: s.advance ? s.advanceText : '', notePrompt: s.notePrompt
    } : null;
    return { ok: ok, errors: e, shop: out };
  }

  function b64urlEncode(text) {
    var bytes = unescape(encodeURIComponent(text));
    var b = typeof btoa === 'function' ? btoa(bytes) : Buffer.from(bytes, 'binary').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(code) {
    var b = code.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    var bytes = typeof atob === 'function' ? atob(b) : Buffer.from(b, 'base64').toString('binary');
    return decodeURIComponent(escape(bytes));
  }

  /* Compact form keeps links short enough for an Instagram bio link. */
  function encodeShop(shop) {
    var c = { v: 1, n: shop.name, w: shop.whatsapp, p: shop.products.map(function (x) { return [x.name, x.price]; }) };
    if (shop.tagline) c.t = shop.tagline;
    if (shop.color) c.c = shop.color;
    if (shop.delivery) c.d = shop.delivery;
    if (shop.freeAbove) c.f = shop.freeAbove;
    if (shop.advance) { c.a = 1; c.x = shop.advanceText; }
    if (shop.notePrompt) c.m = shop.notePrompt;
    return b64urlEncode(JSON.stringify(c));
  }
  function decodeShop(code) {
    try {
      var c = JSON.parse(b64urlDecode(String(code || '')));
      if (!c || c.v !== 1) return null;
      var r = validateShop({
        name: c.n, tagline: c.t, whatsapp: c.w, color: c.c,
        products: (c.p || []).map(function (x) { return { name: x && x[0], price: x && x[1] }; }),
        delivery: c.d, freeAbove: c.f, advance: c.a === 1, advanceText: c.x, notePrompt: c.m
      });
      return r.ok ? r.shop : null;
    } catch (err) { return null; }
  }
  function shopLink(shop, base) {
    return (base || LIVE_URL) + '#s=' + encodeShop(shop);
  }
  function codeFromHash(hash) {
    var m = /^#?s=([A-Za-z0-9_-]+)$/.exec(String(hash || ''));
    return m ? m[1] : null;
  }

  /* ---- order ---- */
  function totals(shop, qty) {
    var items = [], subtotal = 0, count = 0;
    shop.products.forEach(function (p, i) {
      var q = Math.max(0, Math.min(99, Math.floor(Number(qty && qty[i]) || 0)));
      if (!q) return;
      items.push({ name: p.name, price: p.price, qty: q, line: p.price * q });
      subtotal += p.price * q; count += q;
    });
    var free = shop.freeAbove > 0 && subtotal >= shop.freeAbove;
    var delivery = count && !free ? shop.delivery : 0;
    return { items: items, count: count, subtotal: subtotal, delivery: delivery, freeDelivery: count > 0 && free, total: subtotal + delivery };
  }

  function validateOrder(shop, order, t) {
    var e = {};
    if (!t.count) e.items = 'Kam az kam 1 cheez chunein.';
    if (str(order.name, 60).length < 2) e.name = 'Apna naam likhein.';
    if (!normalizePhone(order.phone)) e.phone = 'Sahi mobile number likhein, jaise 0300 1234567.';
    if (str(order.city, 40).length < 2) e.city = 'Shehar likhein.';
    var addr = str(order.address, 240);
    if (addr.length < 15 || addr.split(' ').length < 3) e.address = 'Poora address likhein: ghar no., gali, mohalla / area.';
    if (order.payment === 'advance' && !shop.advance) e.payment = 'Yeh shop sirf cash on delivery leti hai.';
    return e;
  }

  var ID_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  function orderId(rand) {
    rand = rand || Math.random;
    var s = 'PO-';
    for (var i = 0; i < 4; i++) s += ID_CHARS.charAt(Math.floor(rand() * ID_CHARS.length));
    return s;
  }

  function orderMessage(shop, order, t, id) {
    var L = [];
    L.push('*Naya order ' + id + '*');
    L.push('Shop: ' + shop.name);
    L.push('');
    L.push('*Items*');
    t.items.forEach(function (it) { L.push(it.qty + ' × ' + it.name + ' = ' + money(it.line)); });
    L.push('Subtotal: ' + money(t.subtotal));
    L.push('Delivery: ' + (t.freeDelivery ? 'Free' : money(t.delivery)));
    L.push('*Total: ' + money(t.total) + '*');
    L.push('Payment: ' + (order.payment === 'advance' ? 'Advance (screenshot bhejunga)' : 'Cash on delivery'));
    L.push('');
    L.push('*Customer*');
    L.push('Naam: ' + str(order.name, 60));
    L.push('Phone: ' + prettyPhone(normalizePhone(order.phone)));
    L.push('Shehar: ' + str(order.city, 40));
    L.push('Address: ' + str(order.address, 240));
    var note = str(order.note, 200);
    if (note) L.push('Note: ' + note);
    L.push('');
    L.push('_PakkaOrder form se bheja gaya_');
    return L.join('\n');
  }

  function waLink(phone92, text) {
    return 'https://wa.me/' + phone92 + '?text=' + encodeURIComponent(text);
  }

  return {
    LIVE_URL: LIVE_URL, COLORS: COLORS, MAX_PRODUCTS: MAX_PRODUCTS, LIMITS: LIMITS,
    normalizePhone: normalizePhone, prettyPhone: prettyPhone, money: money,
    cleanShop: cleanShop, validateShop: validateShop, encodeShop: encodeShop, decodeShop: decodeShop,
    shopLink: shopLink, codeFromHash: codeFromHash,
    totals: totals, validateOrder: validateOrder, orderId: orderId, orderMessage: orderMessage, waLink: waLink
  };
});
