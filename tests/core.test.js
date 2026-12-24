const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');

const demo = {
  name: 'Zara Closet', tagline: 'Lawn & pret, all Pakistan delivery', whatsapp: '0300 1234567', color: 2,
  products: [{ name: 'Lawn suit 3pc', price: '2,500' }, { name: 'Dupatta', price: 800 }, { name: '', price: '' }],
  delivery: 200, freeAbove: 5000, advance: true, advanceText: 'Easypaisa 0300 1234567 (Zara)', notePrompt: 'Size aur colour'
};

test('phone numbers normalise to 92 format', () => {
  assert.equal(C.normalizePhone('0300 1234567'), '923001234567');
  assert.equal(C.normalizePhone('+92 300-1234567'), '923001234567');
  assert.equal(C.normalizePhone('0092 300 1234567'), '923001234567');
  assert.equal(C.normalizePhone('3001234567'), '923001234567');
  assert.equal(C.normalizePhone('042 1234567'), null);
  assert.equal(C.normalizePhone('0300123'), null);
  assert.equal(C.normalizePhone(''), null);
  assert.equal(C.prettyPhone('923001234567'), '0300 1234567');
});

test('valid shop: blank product rows dropped, price with comma read', () => {
  const r = C.validateShop(demo);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.shop.whatsapp, '923001234567');
  assert.deepEqual(r.shop.products, [{ name: 'Lawn suit 3pc', price: 2500 }, { name: 'Dupatta', price: 800 }]);
});

test('invalid shop gives a message per problem', () => {
  const r = C.validateShop({ name: '', whatsapp: '123', products: [{ name: 'Suit', price: 'abc' }, { name: '', price: 500 }], advance: true });
  assert.equal(r.ok, false);
  assert.ok(r.errors.name && r.errors.whatsapp && r.errors.products && r.errors.p0 && r.errors.p1 && r.errors.advanceText);
});

test('link round-trips, including Urdu text', () => {
  const shop = C.validateShop(Object.assign({}, demo, { tagline: 'خوبصورت کپڑے' })).shop;
  const link = C.shopLink(shop);
  assert.ok(link.startsWith(C.LIVE_URL + '#s='));
  const code = C.codeFromHash(link.slice(link.indexOf('#')));
  assert.deepEqual(C.decodeShop(code), shop);
});

test('broken or tampered links are rejected', () => {
  assert.equal(C.decodeShop('not-a-code'), null);
  assert.equal(C.decodeShop(''), null);
  assert.equal(C.codeFromHash('#s=<script>'), null);
  const bad = Buffer.from(JSON.stringify({ v: 1, n: 'X', w: '111', p: [['a', 1]] })).toString('base64url');
  assert.equal(C.decodeShop(bad), null);
});

test('totals: delivery fee, free delivery threshold, quantity caps', () => {
  const shop = C.validateShop(demo).shop;
  let t = C.totals(shop, [1, 1]);
  assert.equal(t.subtotal, 3300); assert.equal(t.delivery, 200); assert.equal(t.total, 3500); assert.equal(t.count, 2);
  t = C.totals(shop, [2, 0]);
  assert.equal(t.subtotal, 5000); assert.equal(t.delivery, 0); assert.equal(t.freeDelivery, true); assert.equal(t.total, 5000);
  t = C.totals(shop, [0, 0]);
  assert.equal(t.total, 0); assert.equal(t.delivery, 0);
  t = C.totals(shop, [500, -3]);
  assert.equal(t.items[0].qty, 99); assert.equal(t.items.length, 1);
});

test('order validation catches incomplete details', () => {
  const shop = C.validateShop(Object.assign({}, demo, { advance: false })).shop;
  const t0 = C.totals(shop, [0, 0]);
  const e = C.validateOrder(shop, { name: 'A', phone: '12', city: '', address: 'Lahore', payment: 'advance' }, t0);
  assert.deepEqual(Object.keys(e).sort(), ['address', 'city', 'items', 'name', 'payment', 'phone']);
  const t1 = C.totals(shop, [1, 0]);
  const ok = C.validateOrder(shop, { name: 'Ayesha', phone: '0321 7654321', city: 'Multan', address: 'House 12, Street 4, Gulgasht Colony', payment: 'cod' }, t1);
  assert.deepEqual(ok, {});
});

test('order message has everything the seller needs', () => {
  const shop = C.validateShop(demo).shop;
  const t = C.totals(shop, [1, 2]);
  const msg = C.orderMessage(shop, { name: 'Ayesha', phone: '03217654321', city: 'Multan', address: 'House 12, Street 4, Gulgasht', note: 'Red, medium', payment: 'cod' }, t, 'PO-7K3M');
  for (const s of ['PO-7K3M', 'Zara Closet', '1 × Lawn suit 3pc = Rs 2,500', '2 × Dupatta = Rs 1,600', 'Delivery: Rs 200', 'Total: Rs 4,300', 'Cash on delivery', '0321 7654321', 'Multan', 'Gulgasht', 'Red, medium'])
    assert.ok(msg.includes(s), 'missing: ' + s);
  const link = C.waLink(shop.whatsapp, msg);
  assert.ok(link.startsWith('https://wa.me/923001234567?text='));
  assert.equal(decodeURIComponent(link.split('text=')[1]), msg);
});

test('order ids use unambiguous characters', () => {
  let i = 0; const seq = [0, 0.5, 0.99, 0.2];
  const id = C.orderId(() => seq[i++]);
  assert.match(id, /^PO-[2-9A-HJKMNP-Z]{4}$/);
});

test('a 10-product shop link stays reasonably short', () => {
  const products = Array.from({ length: 10 }, (_, i) => ({ name: 'Product number ' + (i + 1), price: 1000 + i * 100 }));
  const shop = C.validateShop(Object.assign({}, demo, { products })).shop;
  assert.ok(C.shopLink(shop).length < 900, 'length ' + C.shopLink(shop).length);
});
