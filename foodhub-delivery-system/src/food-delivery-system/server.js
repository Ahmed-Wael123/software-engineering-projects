/**
 * Food Delivery System - Backend Server
 * Software Engineering Course Project
 *
 * Single-file backend: HTTP server + REST API + SQLite database.
 * No external dependencies - runs on plain Node.js 22.5+ (uses built-in node:sqlite).
 *
 * Run:  node server.js   (or: npm start)
 * Open: http://localhost:3000
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'food-delivery.db');
const PUBLIC_DIR = path.join(__dirname, 'public');

/* ------------------------------------------------------------------ */
/* Database setup                                                      */
/* ------------------------------------------------------------------ */

const db = new DatabaseSync(DB_PATH);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  phone         TEXT DEFAULT '',
  address       TEXT DEFAULT '',
  role          TEXT NOT NULL CHECK (role IN ('customer','manager','delivery'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS menu_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  description TEXT DEFAULT '',
  price       REAL NOT NULL CHECK (price >= 0),
  category    TEXT NOT NULL,
  emoji       TEXT DEFAULT '🍽️',
  available   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS coupons (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  code              TEXT NOT NULL UNIQUE,
  discount_percent  REAL NOT NULL CHECK (discount_percent > 0 AND discount_percent <= 100),
  expiry_date       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id      INTEGER NOT NULL REFERENCES users(id),
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','accepted','on_the_way','delivered','rejected','cancelled')),
  subtotal         REAL NOT NULL,
  discount         REAL NOT NULL DEFAULT 0,
  total_amount     REAL NOT NULL,
  coupon_code      TEXT,
  payment_method   TEXT NOT NULL CHECK (payment_method IN ('cash','online')),
  delivery_address TEXT NOT NULL,
  delivery_man_id  INTEGER REFERENCES users(id),
  manager_message  TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id  INTEGER REFERENCES menu_items(id),
  name     TEXT NOT NULL,
  price    REAL NOT NULL,
  qty      INTEGER NOT NULL CHECK (qty > 0)
);

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

/* ------------------------------------------------------------------ */
/* Seed data (only on first run)                                       */
/* ------------------------------------------------------------------ */

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function createUser({ name, email, password, phone = '', address = '', role }) {
  const salt = crypto.randomBytes(16).toString('hex');
  const stmt = db.prepare(
    'INSERT INTO users (name, email, password_hash, salt, phone, address, role) VALUES (?,?,?,?,?,?,?)'
  );
  return stmt.run(name, email, hashPassword(password, salt), salt, phone, address, role).lastInsertRowid;
}

function seed() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) return;

  createUser({ name: 'Restaurant Manager', email: 'manager@foodhub.com', password: 'manager123', role: 'manager' });
  createUser({ name: 'Delivery Driver', email: 'driver@foodhub.com', password: 'driver123', role: 'delivery' });
  createUser({
    name: 'Demo Customer', email: 'customer@foodhub.com', password: 'customer123',
    phone: '01000000000', address: '12 Tahrir St, Cairo', role: 'customer',
  });

  const addItem = db.prepare(
    'INSERT INTO menu_items (name, description, price, category, emoji) VALUES (?,?,?,?,?)'
  );
  const items = [
    ['Margherita Pizza', 'Classic tomato sauce, mozzarella and fresh basil.', 95, 'Pizza', '🍕'],
    ['Pepperoni Pizza', 'Loaded with pepperoni slices and extra cheese.', 130, 'Pizza', '🍕'],
    ['BBQ Chicken Pizza', 'Smoky BBQ sauce, grilled chicken and onions.', 145, 'Pizza', '🍕'],
    ['Classic Beef Burger', 'Beef patty, cheddar, lettuce, tomato and house sauce.', 85, 'Burgers', '🍔'],
    ['Double Cheeseburger', 'Two beef patties with double cheddar cheese.', 120, 'Burgers', '🍔'],
    ['Crispy Chicken Burger', 'Crispy fried chicken fillet with mayo and pickles.', 75, 'Burgers', '🍔'],
    ['Fried Chicken Bucket', '8 pieces of crispy fried chicken with fries.', 180, 'Chicken', '🍗'],
    ['Grilled Chicken Meal', 'Grilled chicken breast with rice and salad.', 110, 'Chicken', '🍗'],
    ['Chicken Shawarma', 'Shawarma wrap with garlic sauce and pickles.', 55, 'Sandwiches', '🌯'],
    ['Beef Shawarma', 'Marinated beef shawarma with tahini.', 70, 'Sandwiches', '🌯'],
    ['Club Sandwich', 'Triple-layer chicken club with fries.', 65, 'Sandwiches', '🥪'],
    ['Chocolate Cake', 'Rich chocolate fudge cake slice.', 45, 'Desserts', '🍰'],
    ['Cheesecake', 'Creamy New York cheesecake with berry sauce.', 50, 'Desserts', '🍰'],
    ['Fresh Orange Juice', 'Freshly squeezed orange juice.', 25, 'Drinks', '🧃'],
    ['Soft Drink', 'Chilled soft drink can (330ml).', 15, 'Drinks', '🥤'],
    ['Milkshake', 'Vanilla, chocolate or strawberry milkshake.', 40, 'Drinks', '🥛'],
  ];
  for (const it of items) addItem.run(...it);

  const addCoupon = db.prepare(
    'INSERT INTO coupons (code, discount_percent, expiry_date) VALUES (?,?,?)'
  );
  addCoupon.run('WELCOME10', 10, '2027-12-31');
  addCoupon.run('FOOD20', 20, '2027-12-31');

  console.log('Database seeded with demo accounts, menu items and coupons.');
}
seed();

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function getUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  return db.prepare(
    `SELECT u.id, u.name, u.email, u.phone, u.address, u.role
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`
  ).get(token) || null;
}

function verifyPassword(password, user) {
  const hash = hashPassword(password, user.salt);
  const stored = Buffer.from(user.password_hash, 'hex');
  const given = Buffer.from(hash, 'hex');
  return stored.length === given.length && crypto.timingSafeEqual(stored, given);
}

function orderWithItems(orderRow) {
  const items = db.prepare('SELECT item_id, name, price, qty FROM order_items WHERE order_id = ?').all(orderRow.id);
  const customer = db.prepare('SELECT id, name, phone, address FROM users WHERE id = ?').get(orderRow.customer_id);
  const driver = orderRow.delivery_man_id
    ? db.prepare('SELECT id, name, phone FROM users WHERE id = ?').get(orderRow.delivery_man_id)
    : null;
  const review = db.prepare('SELECT rating, comment FROM reviews WHERE order_id = ?').get(orderRow.id) || null;
  return { ...orderRow, items, customer, driver, review };
}

/* ------------------------------------------------------------------ */
/* API routes                                                          */
/* ------------------------------------------------------------------ */

const routes = [];
function route(method, pattern, handler) {
  // pattern like /api/orders/:id/accept
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
  routes.push({ method, rx, keys, handler });
}

/* ---- Auth ---- */

route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password, phone = '', address = '' } = await readBody(req);
  if (!name || !email || !password) return json(res, 400, { error: 'Name, email and password are required.' });
  if (String(password).length < 6) return json(res, 400, { error: 'Password must be at least 6 characters.' });
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(String(email).toLowerCase());
  if (exists) return json(res, 409, { error: 'This email is already registered.' });
  const id = createUser({ name, email: String(email).toLowerCase(), password, phone, address, role: 'customer' });
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?,?)').run(token, id);
  const user = db.prepare('SELECT id, name, email, phone, address, role FROM users WHERE id = ?').get(id);
  json(res, 201, { token, user });
});

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase());
  if (!user || !verifyPassword(String(password || ''), user)) {
    return json(res, 401, { error: 'Wrong email or password.' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?,?)').run(token, user.id);
  const { password_hash, salt, ...safe } = user;
  json(res, 200, { token, user: safe });
});

route('POST', '/api/auth/logout', async (req, res) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) db.prepare('DELETE FROM sessions WHERE token = ?').run(header.slice(7));
  json(res, 200, { ok: true });
});

route('GET', '/api/me', async (req, res) => {
  const user = getUser(req);
  if (!user) return json(res, 401, { error: 'Not logged in.' });
  json(res, 200, { user });
});

/* ---- Menu (public) ---- */

route('GET', '/api/menu', async (req, res, params, query) => {
  let sql = 'SELECT * FROM menu_items WHERE 1=1';
  const args = [];
  if (query.category) { sql += ' AND category = ?'; args.push(query.category); }
  if (query.q) { sql += ' AND (name LIKE ? OR description LIKE ?)'; args.push(`%${query.q}%`, `%${query.q}%`); }
  sql += ' ORDER BY category, name';
  json(res, 200, { items: db.prepare(sql).all(...args) });
});

route('GET', '/api/menu/categories', async (req, res) => {
  json(res, 200, { categories: db.prepare('SELECT DISTINCT category FROM menu_items ORDER BY category').all().map(r => r.category) });
});

/* ---- Menu management (manager) ---- */

route('POST', '/api/menu', async (req, res) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const { name, description = '', price, category, emoji = '🍽️', available = 1 } = await readBody(req);
  if (!name || price == null || !category) return json(res, 400, { error: 'Name, price and category are required.' });
  const id = db.prepare(
    'INSERT INTO menu_items (name, description, price, category, emoji, available) VALUES (?,?,?,?,?,?)'
  ).run(name, description, Number(price), category, emoji, available ? 1 : 0).lastInsertRowid;
  json(res, 201, { item: db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) });
});

route('PUT', '/api/menu/:id', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const item = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(params.id);
  if (!item) return json(res, 404, { error: 'Item not found.' });
  const body = await readBody(req);
  const merged = { ...item, ...body, id: item.id };
  db.prepare('UPDATE menu_items SET name=?, description=?, price=?, category=?, emoji=?, available=? WHERE id=?')
    .run(merged.name, merged.description, Number(merged.price), merged.category, merged.emoji, merged.available ? 1 : 0, item.id);
  json(res, 200, { item: db.prepare('SELECT * FROM menu_items WHERE id = ?').get(item.id) });
});

route('DELETE', '/api/menu/:id', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const info = db.prepare('DELETE FROM menu_items WHERE id = ?').run(params.id);
  if (info.changes === 0) return json(res, 404, { error: 'Item not found.' });
  json(res, 200, { ok: true });
});

/* ---- Coupons ---- */

route('POST', '/api/coupons/validate', async (req, res) => {
  const { code } = await readBody(req);
  const coupon = db.prepare('SELECT * FROM coupons WHERE code = ?').get(String(code || '').trim().toUpperCase());
  if (!coupon) return json(res, 404, { error: 'Invalid coupon code.' });
  if (coupon.expiry_date < new Date().toISOString().slice(0, 10)) {
    return json(res, 400, { error: 'This coupon has expired.' });
  }
  json(res, 200, { code: coupon.code, discount_percent: coupon.discount_percent });
});

/* ---- Orders ---- */

// Place order (customer) - follows the sequence diagram:
// selectFood -> checkout -> submitOrder -> checkAvailability -> calculateTotal -> saveOrder
route('POST', '/api/orders', async (req, res) => {
  const user = getUser(req);
  if (!user || user.role !== 'customer') return json(res, 403, { error: 'Log in as a customer to order.' });
  const { items, paymentMethod, couponCode, address } = await readBody(req);
  if (!Array.isArray(items) || items.length === 0) return json(res, 400, { error: 'Your cart is empty.' });
  if (!['cash', 'online'].includes(paymentMethod)) return json(res, 400, { error: 'Choose a payment method (cash or online).' });
  const deliveryAddress = String(address || user.address || '').trim();
  if (!deliveryAddress) return json(res, 400, { error: 'A delivery address is required.' });

  // checkAvailability()
  const lines = [];
  for (const line of items) {
    const item = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(line.id);
    if (!item) return json(res, 404, { error: `Menu item ${line.id} not found.` });
    if (!item.available) return json(res, 400, { error: `Out of Stock: ${item.name}`, outOfStock: true });
    const qty = Math.max(1, Math.min(50, Number(line.qty) || 1));
    lines.push({ item, qty });
  }

  // calculateTotal()
  const subtotal = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
  let discount = 0;
  let appliedCode = null;
  if (couponCode) {
    const coupon = db.prepare('SELECT * FROM coupons WHERE code = ?').get(String(couponCode).trim().toUpperCase());
    if (coupon && coupon.expiry_date >= new Date().toISOString().slice(0, 10)) {
      discount = (subtotal * coupon.discount_percent) / 100;
      appliedCode = coupon.code;
    } else {
      return json(res, 400, { error: 'Invalid or expired coupon code.' });
    }
  }
  const total = subtotal - discount;

  // saveOrder()
  const orderId = db.prepare(
    `INSERT INTO orders (customer_id, subtotal, discount, total_amount, coupon_code, payment_method, delivery_address)
     VALUES (?,?,?,?,?,?,?)`
  ).run(user.id, subtotal, discount, total, appliedCode, paymentMethod, deliveryAddress).lastInsertRowid;
  const addLine = db.prepare('INSERT INTO order_items (order_id, item_id, name, price, qty) VALUES (?,?,?,?,?)');
  for (const l of lines) addLine.run(orderId, l.item.id, l.item.name, l.item.price, l.qty);

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  json(res, 201, { order: orderWithItems(order) });
});

// List orders, scoped by role
route('GET', '/api/orders', async (req, res) => {
  const user = getUser(req);
  if (!user) return json(res, 401, { error: 'Not logged in.' });
  let rows;
  if (user.role === 'customer') {
    rows = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC').all(user.id);
  } else if (user.role === 'manager') {
    rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  } else {
    rows = db.prepare('SELECT * FROM orders WHERE delivery_man_id = ? ORDER BY id DESC').all(user.id);
  }
  json(res, 200, { orders: rows.map(orderWithItems) });
});

// Cancel order (customer, while still pending)
route('POST', '/api/orders/:id/cancel', async (req, res, params) => {
  const user = getUser(req);
  if (!user) return json(res, 401, { error: 'Not logged in.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order || (order.customer_id !== user.id && user.role !== 'manager')) return json(res, 404, { error: 'Order not found.' });
  if (order.status !== 'pending') return json(res, 400, { error: 'Only pending orders can be cancelled.' });
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(order.id);
  json(res, 200, { order: orderWithItems(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

// Review / rate a delivered order (customer)
route('POST', '/api/orders/:id/review', async (req, res, params) => {
  const user = getUser(req);
  if (!user) return json(res, 401, { error: 'Not logged in.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order || order.customer_id !== user.id) return json(res, 404, { error: 'Order not found.' });
  if (order.status !== 'delivered') return json(res, 400, { error: 'You can review an order after it is delivered.' });
  const { rating, comment = '' } = await readBody(req);
  if (!rating || rating < 1 || rating > 5) return json(res, 400, { error: 'Rating must be between 1 and 5.' });
  db.prepare(
    `INSERT INTO reviews (order_id, customer_id, rating, comment) VALUES (?,?,?,?)
     ON CONFLICT(order_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment`
  ).run(order.id, user.id, Number(rating), comment);
  json(res, 200, { ok: true });
});

// Accept / reject (manager)
route('POST', '/api/orders/:id/accept', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order) return json(res, 404, { error: 'Order not found.' });
  if (order.status !== 'pending') return json(res, 400, { error: 'Only pending orders can be accepted.' });
  db.prepare("UPDATE orders SET status = 'accepted' WHERE id = ?").run(order.id);
  json(res, 200, { order: orderWithItems(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

route('POST', '/api/orders/:id/reject', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order) return json(res, 404, { error: 'Order not found.' });
  if (order.status !== 'pending') return json(res, 400, { error: 'Only pending orders can be rejected.' });
  db.prepare("UPDATE orders SET status = 'rejected' WHERE id = ?").run(order.id);
  json(res, 200, { order: orderWithItems(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

// Assign to a delivery man (manager)
route('POST', '/api/orders/:id/assign', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order) return json(res, 404, { error: 'Order not found.' });
  if (order.status !== 'accepted') return json(res, 400, { error: 'Accept the order before assigning it.' });
  const { deliveryManId } = await readBody(req);
  const driver = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'delivery'").get(deliveryManId);
  if (!driver) return json(res, 404, { error: 'Delivery man not found.' });
  db.prepare('UPDATE orders SET delivery_man_id = ? WHERE id = ?').run(driver.id, order.id);
  json(res, 200, { order: orderWithItems(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

// Contact customer (manager) - stores a message the customer sees on tracking
route('POST', '/api/orders/:id/message', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order) return json(res, 404, { error: 'Order not found.' });
  const { text } = await readBody(req);
  if (!text) return json(res, 400, { error: 'Message text is required.' });
  db.prepare('UPDATE orders SET manager_message = ? WHERE id = ?').run(String(text), order.id);
  json(res, 200, { ok: true });
});

// Update delivery status (delivery man)
route('POST', '/api/orders/:id/status', async (req, res, params) => {
  const user = getUser(req);
  if (!user || user.role !== 'delivery') return json(res, 403, { error: 'Delivery staff only.' });
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(params.id);
  if (!order || order.delivery_man_id !== user.id) return json(res, 404, { error: 'Order not assigned to you.' });
  const { status } = await readBody(req);
  const allowed = { accepted: 'on_the_way', on_the_way: 'delivered' };
  if (allowed[order.status] !== status) {
    return json(res, 400, { error: `Cannot move an order from "${order.status}" to "${status}".` });
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, order.id);
  json(res, 200, { order: orderWithItems(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

// List delivery staff (manager)
route('GET', '/api/delivery-staff', async (req, res) => {
  const user = getUser(req);
  if (!user || user.role !== 'manager') return json(res, 403, { error: 'Managers only.' });
  json(res, 200, { staff: db.prepare("SELECT id, name, phone FROM users WHERE role = 'delivery'").all() });
});

/* ------------------------------------------------------------------ */
/* Static file serving                                                 */
/* ------------------------------------------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, pathname) {
  let filePath = path.normalize(path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      // SPA fallback: unknown paths serve index.html
      fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, html) => {
        if (e2) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(html);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
}

/* ------------------------------------------------------------------ */
/* HTTP server                                                         */
/* ------------------------------------------------------------------ */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (pathname.startsWith('/api/')) {
    const query = Object.fromEntries(url.searchParams.entries());
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = pathname.match(r.rx);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      try {
        await r.handler(req, res, params, query);
      } catch (err) {
        console.error(err);
        if (!res.headersSent) json(res, 500, { error: 'Server error. Please try again.' });
      }
      return;
    }
    return json(res, 404, { error: 'Unknown API endpoint.' });
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Food Delivery System running at http://localhost:${PORT}`);
});
