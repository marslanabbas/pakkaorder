/* PakkaOrder UI. All user text goes in via textContent (never innerHTML). */
(function () {
  'use strict';
  var C = window.PakkaCore;
  var SHOP_KEY = 'pakkaorder.shop.v1', BUYER_KEY = 'pakkaorder.buyer.v1';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function load(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = h('textarea', { readonly: true }); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } finally { ta.remove(); }
    return Promise.resolve();
  }
  var WA_ICON = 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3z';
  function waIcon() {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', WA_ICON); svg.appendChild(p); return svg;
  }

  /* =========================================================
     Storefront: used for the real customer page and the preview
     ========================================================= */
  var storeCount = 0;
  function renderStore(root, shop, opts) {
    opts = opts || {};
    var preview = !!opts.preview, uid = 'st' + (++storeCount);
    var qty = shop.products.map(function () { return 0; });
    var saved = preview ? null : load(BUYER_KEY);
    root.textContent = '';
    var store = h('div', { class: 'store' });
    store.style.setProperty('--a', C.COLORS[shop.color] || C.COLORS[0]);

    // header
    var chips = [h('span', { class: 's-chip', text: 'Cash on delivery' })];
    if (shop.advance) chips.push(h('span', { class: 's-chip', text: 'Advance bhi' }));
    if (shop.delivery) chips.push(h('span', { class: 's-chip', text: 'Delivery ' + C.money(shop.delivery) }));
    else chips.push(h('span', { class: 's-chip', text: 'Free delivery' }));
    if (shop.delivery && shop.freeAbove) chips.push(h('span', { class: 's-chip', text: 'Free above ' + C.money(shop.freeAbove) }));
    store.appendChild(h('header', { class: 's-head' }, [
      h('div', { class: 's-avatar', 'aria-hidden': 'true', text: (shop.name.trim().charAt(0) || 'S').toUpperCase() }),
      h('h1', { class: 's-name', text: shop.name }),
      shop.tagline ? h('p', { class: 's-tag', text: shop.tagline }) : null,
      h('div', { class: 's-chips' }, chips)
    ]));

    var body = h('div', { class: 's-body' });
    var form = h('form', { novalidate: true, autocomplete: 'on' });

    // 1 items
    var itemsCard = h('section', { class: 's-card' }, [h('h3', null, [h('span', { class: 'num', text: '1' }), 'Kya chahiye?'])]);
    var rows = shop.products.map(function (p, i) {
      var out = h('output', { text: '0', 'aria-live': 'polite' });
      var minus = h('button', { type: 'button', class: 'minus', 'aria-label': p.name + ' kam karein', text: '−', disabled: true, onclick: function () { setQty(i, qty[i] - 1); } });
      var plus = h('button', { type: 'button', class: 'plus', 'aria-label': p.name + ' add karein', text: '+', onclick: function () { setQty(i, qty[i] + 1); } });
      var row = h('div', { class: 's-item' }, [
        h('div', { class: 's-item-t' }, [h('p', { class: 's-item-n', text: p.name }), h('p', { class: 's-item-p', text: C.money(p.price) })]),
        h('div', { class: 'step' }, [minus, out, plus])
      ]);
      itemsCard.appendChild(row);
      return { row: row, out: out, minus: minus, plus: plus };
    });
    var errItems = h('p', { class: 'err', role: 'alert' });
    itemsCard.appendChild(errItems);
    var note = h('textarea', { name: 'note', rows: '2', maxlength: '200', placeholder: shop.notePrompt ? 'Jaise: ' + shop.notePrompt.toLowerCase() : 'Size, colour ya koi aur baat' });
    itemsCard.appendChild(h('label', null, [shop.notePrompt || 'Koi baat?', h('span', { class: 'opt', text: 'optional' }), note]));
    form.appendChild(itemsCard);

    // 2 delivery
    function field(label, input, hint) {
      var err = h('p', { class: 'err' });
      return { wrap: h('div', null, [h('label', null, [label, hint ? h('span', { class: 'hint', text: hint }) : null, input]), err]), input: input, err: err };
    }
    var fName = field('Aap ka naam', h('input', { name: 'name', autocomplete: 'name', maxlength: '60' }));
    var fPhone = field('Mobile number', h('input', { name: 'phone', autocomplete: 'tel', inputmode: 'tel', placeholder: '03XX XXXXXXX' }), 'Rider isi number par call karega');
    var fCity = field('Shehar', h('input', { name: 'city', autocomplete: 'address-level2', list: 'cities', maxlength: '40' }));
    var fAddr = field('Poora address', h('textarea', { name: 'address', rows: '3', autocomplete: 'street-address', maxlength: '240', placeholder: 'Ghar no., gali, mohalla / area, koi nishani' }));
    var remember = h('input', { type: 'checkbox' });
    var delCard = h('section', { class: 's-card' }, [h('h3', null, [h('span', { class: 'num', text: '2' }), 'Delivery kahan karein?']),
      fName.wrap, fPhone.wrap, fCity.wrap, fAddr.wrap,
      preview ? null : h('label', { class: 'check' }, [remember, h('span', { class: 'small', text: 'Is phone par meri details yaad rakhein' })])]);
    form.appendChild(delCard);
    if (saved) { fName.input.value = saved.name || ''; fPhone.input.value = saved.phone || ''; fCity.input.value = saved.city || ''; fAddr.input.value = saved.address || ''; remember.checked = true; }

    // 3 payment
    var payName = uid + '-pay';
    var cod = h('input', { type: 'radio', name: payName, value: 'cod', checked: true });
    var payCard = h('section', { class: 's-card' }, [h('h3', null, [h('span', { class: 'num', text: '3' }), 'Payment']),
      h('div', { class: 's-pay' }, [h('label', { class: 's-opt' }, [cod, h('span', null, ['Cash on delivery', h('small', { text: 'Parcel milne par rider ko payment' })])])])]);
    var adv = null;
    if (shop.advance) {
      adv = h('input', { type: 'radio', name: payName, value: 'advance' });
      $('.s-pay', payCard).appendChild(h('label', { class: 's-opt' }, [adv, h('span', null, ['Advance payment', h('small', { text: 'Pehle payment karein, phir screenshot WhatsApp par bhejein' }), h('p', { class: 's-adv', text: shop.advanceText })])]));
    }
    form.appendChild(payCard);

    // summary
    var dd = { sub: h('dd'), del: h('dd'), tot: h('dd', { class: 'tot' }) };
    var nudge = h('p', { class: 's-nudge', hidden: true });
    form.appendChild(h('section', { class: 's-card s-sum', 'aria-label': 'Order total' }, [
      h('dl', null, [h('dt', { text: 'Items' }), dd.sub, h('dt', { text: 'Delivery' }), dd.del, h('dt', { class: 'tot', text: 'Total' }), dd.tot]), nudge]));
    body.appendChild(form);

    // done state
    var done = h('section', { class: 's-card s-done', hidden: true });
    body.appendChild(done);
    body.appendChild(h('p', { class: 's-foot' }, ['Free order form · ', h('a', { href: preview ? '#' : './', text: 'PakkaOrder se apna link banayein', onclick: preview ? function (e) { e.preventDefault(); } : null })]));
    store.appendChild(body);

    // bottom bar
    var barTotal = h('b', { text: C.money(0) });
    var send = h('button', { type: 'button', class: 's-send' }, [waIcon(), 'WhatsApp par bhejein']);
    var bar = h('div', { class: 's-bar' }, [h('div', { class: 's-bar-t' }, [h('small', { text: 'Total' }), barTotal]), send]);
    store.appendChild(bar);
    root.appendChild(store);

    function setQty(i, q) {
      qty[i] = Math.max(0, Math.min(99, q));
      var r = rows[i]; r.out.textContent = qty[i]; r.minus.disabled = qty[i] === 0; r.plus.disabled = qty[i] === 99;
      r.row.classList.toggle('on', qty[i] > 0);
      if (qty[i] > 0) errItems.textContent = '';
      update();
    }
    function update() {
      var t = C.totals(shop, qty);
      dd.sub.textContent = C.money(t.subtotal);
      dd.del.textContent = t.count === 0 ? '—' : (t.freeDelivery || !t.delivery ? 'Free' : C.money(t.delivery));
      dd.tot.textContent = C.money(t.total);
      barTotal.textContent = C.money(t.total);
      if (shop.delivery && shop.freeAbove && t.count) {
        nudge.hidden = false;
        nudge.classList.toggle('ok', t.freeDelivery);
        nudge.textContent = t.freeDelivery ? '🎉 Delivery free ho gayi!' : C.money(shop.freeAbove - t.subtotal) + ' aur ki shopping par delivery free';
      } else nudge.hidden = true;
      return t;
    }
    function order() {
      return { name: fName.input.value, phone: fPhone.input.value, city: fCity.input.value, address: fAddr.input.value, note: note.value,
        payment: adv && adv.checked ? 'advance' : 'cod' };
    }
    [fName, fPhone, fCity, fAddr].forEach(function (f) {
      f.input.addEventListener('input', function () { f.input.classList.remove('bad'); f.input.removeAttribute('aria-invalid'); f.err.textContent = ''; });
    });

    send.addEventListener('click', function () {
      var t = update(), o = order(), e = C.validateOrder(shop, o, t);
      errItems.textContent = e.items || '';
      [['name', fName], ['phone', fPhone], ['city', fCity], ['address', fAddr]].forEach(function (p) {
        var f = p[1]; f.err.textContent = e[p[0]] || '';
        f.input.classList.toggle('bad', !!e[p[0]]);
        if (e[p[0]]) f.input.setAttribute('aria-invalid', 'true'); else f.input.removeAttribute('aria-invalid');
      });
      var first = e.items ? itemsCard : e.name ? fName.input : e.phone ? fPhone.input : e.city ? fCity.input : e.address ? fAddr.input : null;
      if (first) {
        first.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (first.focus && first !== itemsCard) first.focus({ preventScroll: true });
        toast('Kuch details reh gayi hain, laal jagah dekhein.');
        return;
      }
      if (preview) { toast('Preview: customer ke liye yahan WhatsApp khulega.'); return; }
      if (remember.checked) save(BUYER_KEY, { name: o.name, phone: o.phone, city: o.city, address: o.address });
      else try { localStorage.removeItem(BUYER_KEY); } catch (x) { /* ignore */ }
      var id = C.orderId(), msg = C.orderMessage(shop, o, t, id), link = C.waLink(shop.whatsapp, msg);
      showDone(id, msg, link, o.payment);
      var w = window.open(link, '_blank', 'noopener');
      if (!w) window.location.href = link;
    });

    function showDone(id, msg, link, payment) {
      done.textContent = '';
      done.appendChild(h('div', { class: 'tick', 'aria-hidden': 'true', text: '✓' }));
      done.appendChild(h('h3', { text: 'Bas ek kaam baqi!' }));
      done.appendChild(h('p', null, ['WhatsApp mein message tayyar hai. Wahan ', h('b', { text: 'Send' }), ' dabayein. Order no. ', h('span', { class: 's-id', text: id })]));
      if (payment === 'advance') done.appendChild(h('p', { class: 's-adv', text: 'Advance: ' + shop.advanceText + ' — payment ka screenshot bhi WhatsApp par bhejein.' }));
      done.appendChild(h('div', { class: 'row' }, [
        h('a', { class: 'btn', href: link, target: '_blank', rel: 'noopener', text: 'WhatsApp dobara kholein' }),
        h('button', { type: 'button', class: 'btn ghost', text: 'Message copy karein', onclick: function () { copyText(msg).then(function () { toast('Message copy ho gaya.'); }); } })
      ]));
      done.appendChild(h('button', { type: 'button', class: 'btn ghost sm again', text: 'Naya order', onclick: function () { done.hidden = true; form.hidden = false; bar.hidden = false; qty.forEach(function (_, i) { setQty(i, 0); }); note.value = ''; window.scrollTo(0, 0); } }));
      form.hidden = true; bar.hidden = true; done.hidden = false; $('#toast').hidden = true;
      window.scrollTo(0, 0);
    }
    update();
  }

  /* =========================================================
     Customer page
     ========================================================= */
  function startBuyer(code) {
    document.body.classList.add('buyer');
    $('#builder').hidden = true;
    var root = $('#buyer'); root.hidden = false;
    var shop = C.decodeShop(code);
    if (!shop) {
      document.title = 'Order link not working — PakkaOrder';
      root.appendChild(h('section', { class: 'panel s-bad' }, [
        h('h1', { text: 'Yeh order link kaam nahi kar raha' }),
        h('p', { text: 'Link poora copy nahi hua ya toot gaya hai. Shop se dobara link maangein.' }),
        h('a', { class: 'btn', href: './', text: 'Apna free order link banayein' })
      ]));
      return;
    }
    document.title = shop.name + ' — Order form';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', C.COLORS[shop.color]);
    renderStore(root, shop, { preview: false });
  }

  /* =========================================================
     Seller builder
     ========================================================= */
  var EXAMPLE = {
    name: 'Zara Closet', tagline: 'Lawn & pret · all Pakistan delivery', whatsapp: '0300 1234567', color: 2,
    products: [{ name: 'Lawn suit 3-piece', price: 2500 }, { name: 'Printed dupatta', price: 800 }, { name: 'Embroidered kurti', price: 1900 }],
    delivery: 200, freeAbove: 5000, advance: true, advanceText: 'Easypaisa 0300 1234567 (Zara Ahmed)', notePrompt: 'Size aur colour'
  };
  var BLANK = { name: '', tagline: '', whatsapp: '', color: 0, products: [{ name: '', price: '' }, { name: '', price: '' }], delivery: '', freeAbove: '', advance: false, advanceText: '', notePrompt: '' };

  function startBuilder() {
    var form = $('#shopForm'), list = $('#products');
    var draft = load(SHOP_KEY) || JSON.parse(JSON.stringify(BLANK));
    if (!draft.products || !draft.products.length) draft.products = [{ name: '', price: '' }];
    var lastPreviewKey = '';

    // swatches
    var sw = $('#swatches');
    C.COLORS.forEach(function (c, i) {
      var input = h('input', { type: 'radio', name: 'color', value: String(i), 'aria-label': 'Colour ' + (i + 1) });
      var dot = h('span'); dot.style.setProperty('--c', c);
      var lab = h('label', { class: 'sw' }, [input, dot]); lab.style.setProperty('--c', c);
      sw.appendChild(lab);
    });

    function fill() {
      ['name', 'tagline', 'whatsapp', 'delivery', 'freeAbove', 'advanceText', 'notePrompt'].forEach(function (k) { form.elements[k].value = draft[k] == null ? '' : draft[k]; });
      form.elements.advance.checked = !!draft.advance;
      var r = form.querySelector('input[name="color"][value="' + (draft.color || 0) + '"]'); if (r) r.checked = true;
      renderProducts();
    }
    function renderProducts() {
      list.textContent = '';
      draft.products.forEach(function (p, i) {
        var n = h('input', { 'aria-label': 'Product ' + (i + 1) + ' name', maxlength: '50', placeholder: i === 0 ? 'Lawn suit 3-piece' : 'Product ' + (i + 1) });
        var pr = h('input', { 'aria-label': 'Product ' + (i + 1) + ' price in rupees', inputmode: 'numeric', placeholder: i === 0 ? '2500' : 'Rs' });
        n.value = p.name || ''; pr.value = p.price === 0 ? '0' : (p.price || '');
        n.addEventListener('input', function () { draft.products[i].name = n.value; changed(); });
        pr.addEventListener('input', function () { draft.products[i].price = pr.value; changed(); });
        var x = h('button', { type: 'button', class: 'x', 'aria-label': 'Remove product ' + (i + 1), text: '×', onclick: function () {
          draft.products.splice(i, 1); if (!draft.products.length) draft.products.push({ name: '', price: '' }); renderProducts(); changed();
        } });
        list.appendChild(h('div', { class: 'prod', 'data-i': String(i) }, [n, pr, x, h('p', { class: 'err prod-err', 'data-err': 'p' + i })]));
      });
      $('#addProduct').disabled = draft.products.length >= C.MAX_PRODUCTS;
    }
    function read() {
      ['name', 'tagline', 'whatsapp', 'delivery', 'freeAbove', 'advanceText', 'notePrompt'].forEach(function (k) { draft[k] = form.elements[k].value; });
      draft.advance = form.elements.advance.checked;
      var c = form.querySelector('input[name="color"]:checked'); draft.color = c ? Number(c.value) : 0;
    }

    var touched = false;
    function changed() {
      read(); save(SHOP_KEY, draft);
      $('#advanceBox').hidden = !draft.advance;
      var res = C.validateShop(draft);
      // field errors only after the seller has started typing, so a fresh page isn't all red
      var started = touched || !!(draft.name || draft.whatsapp);
      form.querySelectorAll('[data-err]').forEach(function (p) { p.textContent = started ? (res.errors[p.getAttribute('data-err')] || '') : ''; });
      ['name', 'whatsapp', 'delivery', 'freeAbove', 'advanceText'].forEach(function (k) {
        var bad = started && !!res.errors[k] && String(form.elements[k].value).trim() !== '';
        form.elements[k].classList.toggle('bad', bad);
      });
      list.querySelectorAll('.prod').forEach(function (row) {
        var i = row.getAttribute('data-i'), bad = started && !!res.errors['p' + i];
        row.querySelectorAll('input').forEach(function (inp) { inp.classList.toggle('bad', bad); });
      });

      // link card
      var ul = $('#missingList'); ul.textContent = '';
      if (res.ok) {
        var link = C.shopLink(res.shop, location.origin + location.pathname);
        $('#linkOut').value = link;
        $('#openLink').href = link;
        $('#shareLink').href = 'https://wa.me/?text=' + encodeURIComponent('Order karne ke liye yeh form bharein: ' + link);
        $('#linkReady').hidden = false; $('#linkMissing').hidden = true;
      } else {
        var labels = { name: 'Shop name', whatsapp: 'A valid WhatsApp number', products: 'At least one product with a price', delivery: 'Delivery charge as a number', freeAbove: 'Free-delivery amount as a number', advanceText: 'Where to send advance payment' };
        var shown = {};
        Object.keys(res.errors).forEach(function (k) {
          var label = labels[k] || (k.charAt(0) === 'p' ? 'Fix the product marked in red' : null);
          if (label && !shown[label]) { shown[label] = 1; ul.appendChild(h('li', { text: label })); }
        });
        $('#linkReady').hidden = true; $('#linkMissing').hidden = false;
      }

      // live preview (placeholders until the seller has typed)
      var c = C.cleanShop(draft);
      var pv = {
        name: c.name || 'Aap ki shop', tagline: c.tagline, whatsapp: '923000000000', color: c.color,
        products: c.products.filter(function (p) { return p.name && p.price > 0; }),
        delivery: isNaN(c.delivery) ? 0 : c.delivery, freeAbove: isNaN(c.freeAbove) ? 0 : c.freeAbove,
        advance: c.advance && !!c.advanceText, advanceText: c.advanceText, notePrompt: c.notePrompt
      };
      if (!pv.products.length) pv.products = [{ name: 'Aap ka product', price: 1500 }];
      var key = JSON.stringify(pv);
      if (key !== lastPreviewKey) { lastPreviewKey = key; renderStore($('#preview'), pv, { preview: true }); }
    }

    form.addEventListener('input', function () { touched = true; changed(); });
    form.addEventListener('change', function () { touched = true; changed(); });
    $('#addProduct').addEventListener('click', function () {
      draft.products.push({ name: '', price: '' }); renderProducts(); changed();
      var inputs = list.querySelectorAll('.prod input'); inputs[inputs.length - 2].focus();
    });
    $('#example').addEventListener('click', function () { draft = JSON.parse(JSON.stringify(EXAMPLE)); fill(); touched = true; changed(); toast('Example bhar diya. Apni details se badal dein.'); });
    $('#clear').addEventListener('click', function () {
      if (!confirm('Clear all shop details on this device?')) return;
      draft = JSON.parse(JSON.stringify(BLANK)); touched = false; fill(); changed();
    });
    $('#copyLink').addEventListener('click', function () {
      copyText($('#linkOut').value).then(function () { $('#copied').textContent = 'Copied. Paste it in your Instagram bio.'; toast('Link copy ho gaya!'); });
    });
    fill(); changed();
  }

  var code = C.codeFromHash(location.hash);
  if (location.hash.indexOf('#s=') === 0) startBuyer(code || 'x');
  else startBuilder();
  window.addEventListener('hashchange', function () { location.reload(); });
})();
