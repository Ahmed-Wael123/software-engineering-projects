/* FoodHub front-end: vanilla JS single-page app (hash routing) */
const $ = (s) => document.querySelector(s);
const app = $('#app');
const state = { user: null, token: localStorage.getItem('fh_token'), cart: JSON.parse(localStorage.getItem('fh_cart') || '[]'), coupon: null };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => Number(n).toFixed(2) + ' EGP';
const STATUS = { pending: 'Pending', accepted: 'Accepted', on_the_way: 'On the way', delivered: 'Delivered', rejected: 'Rejected', cancelled: 'Cancelled' };

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
function saveCart() { localStorage.setItem('fh_cart', JSON.stringify(state.cart)); renderNav(); }
function cartCount() { return state.cart.reduce((s, l) => s + l.qty, 0); }
function home() { const r = state.user?.role; return r === 'manager' ? '#/manager' : r === 'delivery' ? '#/delivery' : '#/'; }

function renderNav() {
  const u = state.user; let h = '';
  if (!u) h = '<a href="#/login">Log in</a><a href="#/register">Register</a>';
  else if (u.role === 'customer') h = `<a href="#/">Menu</a><a href="#/orders">My orders</a><a href="#/cart">🛒 Cart (${cartCount()})</a><button id="lo">Log out</button>`;
  else h = `<a href="${home()}">${u.role === 'manager' ? 'Manager' : 'Deliveries'}</a><button id="lo">Log out (${esc(u.name)})</button>`;
  $('#nav').innerHTML = h;
  const lo = $('#lo'); if (lo) lo.onclick = logout;
}
async function logout() { try { await api('/auth/logout', 'POST'); } catch {} state.user = null; state.token = null; localStorage.removeItem('fh_token'); renderNav(); location.hash = '#/login'; }
function setSession(d) { state.token = d.token; state.user = d.user; localStorage.setItem('fh_token', d.token); renderNav(); location.hash = home(); }

/* ---------- Auth ---------- */
function loginView() {
  app.innerHTML = `<div class="card form"><h2>Log in</h2>
    <label>Email</label><input id="e" type="email"><label>Password</label><input id="p" type="password">
    <div class="err" id="err"></div><button class="btn" id="go" style="width:100%">Log in</button>
    <p class="muted">No account? <a href="#/register">Register</a></p></div>
    <div class="demo"><b>Demo accounts</b><br>Customer: customer@foodhub.com / customer123<br>Manager: manager@foodhub.com / manager123<br>Delivery: driver@foodhub.com / driver123</div>`;
  $('#go').onclick = async () => { try { setSession(await api('/auth/login', 'POST', { email: $('#e').value, password: $('#p').value })); } catch (e) { $('#err').textContent = e.message; } };
}
function registerView() {
  app.innerHTML = `<div class="card form"><h2>Create account</h2>
    <label>Name</label><input id="n"><label>Email</label><input id="e" type="email"><label>Password (6+ chars)</label><input id="p" type="password">
    <label>Phone</label><input id="ph"><label>Address</label><input id="ad">
    <div class="err" id="err"></div><button class="btn" id="go" style="width:100%">Register</button>
    <p class="muted">Have an account? <a href="#/login">Log in</a></p></div>`;
  $('#go').onclick = async () => { try { setSession(await api('/auth/register', 'POST', { name: $('#n').value, email: $('#e').value, password: $('#p').value, phone: $('#ph').value, address: $('#ad').value })); } catch (e) { $('#err').textContent = e.message; } };
}

/* ---------- Menu ---------- */
let menuCat = '', menuQ = '';
async function menuView() {
  const [{ categories }, { items }] = await Promise.all([api('/menu/categories'), api(`/menu?category=${encodeURIComponent(menuCat)}&q=${encodeURIComponent(menuQ)}`)]);
  app.innerHTML = `<div class="hero"><h1>Hungry? 🍕</h1><p>Order your favourite food and get it delivered.</p></div>
    <div class="bar"><input id="q" placeholder="Search for a dish…" value="${esc(menuQ)}"></div>
    <div class="chips"><button class="chip ${menuCat ? '' : 'on'}" data-c="">All</button>${categories.map((c) => `<button class="chip ${menuCat === c ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="grid">${items.map((i) => `<div class="card dish"><div class="em">${esc(i.emoji)}</div><h3>${esc(i.name)}</h3><p>${esc(i.description)}</p>
      <div class="row"><span class="price">${money(i.price)}</span>${i.available ? `<button class="btn sm add" data-id="${i.id}">Add</button>` : '<span class="badge">Out of stock</span>'}</div></div>`).join('') || '<p class="muted">No dishes found.</p>'}</div>
    ${cartCount() ? `<div class="fab"><a href="#/cart" class="btn" style="text-decoration:none;display:inline-block">🛒 View cart (${cartCount()})</a></div>` : ''}`;
  document.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { menuCat = b.dataset.c; menuView(); }));
  let t; $('#q').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { menuQ = e.target.value; menuView().then(() => { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 300); };
  document.querySelectorAll('.add').forEach((b) => (b.onclick = () => {
    const it = items.find((x) => x.id == b.dataset.id); const l = state.cart.find((x) => x.id === it.id);
    if (l) l.qty++; else state.cart.push({ id: it.id, name: it.name, price: it.price, emoji: it.emoji, qty: 1 });
    saveCart(); menuView();
  }));
}

/* ---------- Cart / checkout ---------- */
function cartView() {
  if (!state.cart.length) { app.innerHTML = '<div class="card"><h2>Your cart is empty</h2><a class="btn" href="#/" style="text-decoration:none;display:inline-block">Browse menu</a></div>'; return; }
  const sub = state.cart.reduce((s, l) => s + l.price * l.qty, 0);
  const disc = state.coupon ? (sub * state.coupon.discount_percent) / 100 : 0;
  app.innerHTML = `<h2>Your cart</h2><div class="card">
    ${state.cart.map((l) => `<div class="line"><span>${esc(l.emoji)} ${esc(l.name)}<br><span class="muted">${money(l.price)}</span></span>
      <span class="qty"><button data-m="${l.id}">−</button>${l.qty}<button data-p="${l.id}">+</button></span><b>${money(l.price * l.qty)}</b></div>`).join('')}
    <div class="row" style="margin-top:12px"><input id="cp" placeholder="Coupon code (optional)" value="${esc(state.coupon?.code || '')}"><button class="btn sec" id="ap">Apply</button></div>
    <div class="err" id="err"></div>
    <div class="line"><span>Subtotal</span><span>${money(sub)}</span></div>
    ${disc ? `<div class="line"><span>Discount (${state.coupon.discount_percent}%)</span><span>− ${money(disc)}</span></div>` : ''}
    <div class="line"><b>Total</b><b>${money(sub - disc)}</b></div>
    <label class="muted">Delivery address</label><input id="ad" value="${esc(state.user?.address || '')}">
    <label class="muted">Payment method</label><select id="pm"><option value="cash">Cash on delivery</option><option value="online">Online payment</option></select>
    <p></p><button class="btn" id="co" style="width:100%">Place order</button></div>`;
  document.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { const l = state.cart.find((x) => x.id == b.dataset.m); l.qty--; if (l.qty <= 0) state.cart = state.cart.filter((x) => x !== l); saveCart(); cartView(); }));
  document.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { state.cart.find((x) => x.id == b.dataset.p).qty++; saveCart(); cartView(); }));
  $('#ap').onclick = async () => { const code = $('#cp').value.trim(); if (!code) { state.coupon = null; return cartView(); } try { state.coupon = await api('/coupons/validate', 'POST', { code }); cartView(); } catch (e) { state.coupon = null; cartView(); $('#err').textContent = e.message; } };
  $('#co').onclick = async () => {
    if (!state.user) { location.hash = '#/login'; return; }
    try {
      const { order } = await api('/orders', 'POST', { items: state.cart.map((l) => ({ id: l.id, qty: l.qty })), paymentMethod: $('#pm').value, couponCode: state.coupon?.code, address: $('#ad').value });
      state.cart = []; state.coupon = null; saveCart(); receiptView(order);
    } catch (e) { $('#err').textContent = e.message; }
  };
}
function receiptView(o) {
  app.innerHTML = `<div class="card form"><h2>✅ Order placed!</h2><p class="muted">Receipt #${o.id}</p>
    ${o.items.map((i) => `<div class="line"><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
    ${o.discount ? `<div class="line"><span>Discount (${esc(o.coupon_code)})</span><span>− ${money(o.discount)}</span></div>` : ''}
    <div class="line"><b>Total</b><b>${money(o.total_amount)}</b></div>
    <p class="muted">Payment: ${o.payment_method === 'cash' ? 'Cash on delivery' : 'Online'}<br>Address: ${esc(o.delivery_address)}</p>
    <a class="btn" href="#/orders" style="text-decoration:none;display:inline-block">Track my order</a></div>`;
}

/* ---------- Customer orders ---------- */
function steps(status) {
  const order = ['pending', 'accepted', 'on_the_way', 'delivered']; const idx = order.indexOf(status);
  return `<div class="steps">${order.map((_, i) => `<i class="${idx >= i ? 'on' : ''}"></i>`).join('')}</div>`;
}
async function ordersView() {
  const { orders } = await api('/orders');
  app.innerHTML = `<h2>My orders</h2><div class="stack">${orders.map((o) => `<div class="card">
    <div class="row"><b>Order #${o.id}</b><span class="badge ${o.status}">${STATUS[o.status]}</span></div>
    ${['rejected', 'cancelled'].includes(o.status) ? '' : steps(o.status)}
    <div class="muted">${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')}</div>
    <div class="row" style="margin-top:8px"><b>${money(o.total_amount)}</b><span class="muted">${esc(o.created_at)}</span></div>
    ${o.driver ? `<div class="muted">Driver: ${esc(o.driver.name)}</div>` : ''}
    ${o.manager_message ? `<div class="msg">Restaurant: ${esc(o.manager_message)}</div>` : ''}
    ${o.status === 'pending' ? `<button class="btn bad sm cancel" data-id="${o.id}">Cancel order</button>` : ''}
    ${o.status === 'delivered' ? (o.review ? `<div class="muted">Your rating: ${'★'.repeat(o.review.rating)} ${esc(o.review.comment)}</div>` : `<div class="rv" data-id="${o.id}"><div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-s="${n}">★</button>`).join('')}</div><input placeholder="Comment (optional)"><button class="btn sm send" style="margin-top:6px">Submit review</button></div>`) : ''}
  </div>`).join('') || '<p class="muted">No orders yet.</p>'}</div>`;
  document.querySelectorAll('.cancel').forEach((b) => (b.onclick = async () => { await api(`/orders/${b.dataset.id}/cancel`, 'POST'); ordersView(); }));
  document.querySelectorAll('.rv').forEach((box) => {
    let rating = 0;
    box.querySelectorAll('[data-s]').forEach((s) => (s.onclick = () => { rating = +s.dataset.s; box.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', +x.dataset.s <= rating)); }));
    box.querySelector('.send').onclick = async () => { if (!rating) return alert('Pick a rating first'); await api(`/orders/${box.dataset.id}/review`, 'POST', { rating, comment: box.querySelector('input').value }); ordersView(); };
  });
}

/* ---------- Manager ---------- */
let mTab = 'orders';
async function managerView() {
  app.innerHTML = `<div class="tabs"><button class="chip ${mTab === 'orders' ? 'on' : ''}" data-t="orders">Orders</button><button class="chip ${mTab === 'menu' ? 'on' : ''}" data-t="menu">Menu</button></div><div id="mb"></div>`;
  document.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { mTab = b.dataset.t; managerView(); }));
  return mTab === 'orders' ? managerOrders() : managerMenu();
}
async function managerOrders() {
  const [{ orders }, { staff }] = await Promise.all([api('/orders'), api('/delivery-staff')]);
  $('#mb').innerHTML = `<div class="stack">${orders.map((o) => `<div class="card">
    <div class="row"><b>Order #${o.id} · ${esc(o.customer.name)}</b><span class="badge ${o.status}">${STATUS[o.status]}</span></div>
    <div class="muted">${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')}</div>
    <div class="muted">${esc(o.delivery_address)} · ${esc(o.customer.phone || '')} · ${o.payment_method}</div><b>${money(o.total_amount)}</b>
    <div class="row" style="justify-content:flex-start;flex-wrap:wrap;margin-top:8px">
    ${o.status === 'pending' ? `<button class="btn ok sm act" data-a="accept" data-id="${o.id}">Accept</button><button class="btn bad sm act" data-a="reject" data-id="${o.id}">Reject</button>` : ''}
    ${o.status === 'accepted' ? `<select class="dm" style="width:auto"><option value="">${o.driver ? 'Driver: ' + esc(o.driver.name) : 'Assign driver…'}</option>${staff.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><button class="btn sm asg" data-id="${o.id}">Assign</button>` : ''}
    </div>
    <div class="row" style="margin-top:8px"><input class="mt" placeholder="Message to customer…"><button class="btn sec sm msgb" data-id="${o.id}">Send</button></div></div>`).join('') || '<p class="muted">No orders yet.</p>'}</div>`;
  document.querySelectorAll('.act').forEach((b) => (b.onclick = async () => { await api(`/orders/${b.dataset.id}/${b.dataset.a}`, 'POST'); managerOrders(); }));
  document.querySelectorAll('.asg').forEach((b) => (b.onclick = async () => { const v = b.previousElementSibling.value; if (!v) return; await api(`/orders/${b.dataset.id}/assign`, 'POST', { deliveryManId: +v }); managerOrders(); }));
  document.querySelectorAll('.msgb').forEach((b) => (b.onclick = async () => { const t = b.previousElementSibling.value; if (!t) return; await api(`/orders/${b.dataset.id}/message`, 'POST', { text: t }); b.previousElementSibling.value = ''; b.textContent = 'Sent ✓'; }));
}
async function managerMenu() {
  const { items } = await api('/menu');
  $('#mb').innerHTML = `<div class="card"><h3>Add item</h3><div class="stack"><input id="nn" placeholder="Name"><input id="nd" placeholder="Description"><input id="np" type="number" placeholder="Price"><input id="nc" placeholder="Category"><input id="ne" placeholder="Emoji (optional)"><button class="btn" id="na">Add item</button><div class="err" id="err"></div></div></div>
    <div class="stack" style="margin-top:14px">${items.map((i) => `<div class="card row"><span>${esc(i.emoji)} <b>${esc(i.name)}</b> <span class="muted">${esc(i.category)}</span></span>
    <span class="row"><input class="pr" data-id="${i.id}" type="number" value="${i.price}" style="width:90px"><button class="btn sec sm av" data-id="${i.id}" data-v="${i.available}">${i.available ? 'Available' : 'Sold out'}</button><button class="btn bad sm del" data-id="${i.id}">Delete</button></span></div>`).join('')}</div>`;
  $('#na').onclick = async () => { try { await api('/menu', 'POST', { name: $('#nn').value, description: $('#nd').value, price: $('#np').value, category: $('#nc').value, emoji: $('#ne').value || '🍽️' }); managerMenu(); } catch (e) { $('#err').textContent = e.message; } };
  document.querySelectorAll('.pr').forEach((i) => (i.onchange = async () => { await api(`/menu/${i.dataset.id}`, 'PUT', { price: +i.value }); }));
  document.querySelectorAll('.av').forEach((b) => (b.onclick = async () => { await api(`/menu/${b.dataset.id}`, 'PUT', { available: b.dataset.v === '1' ? 0 : 1 }); managerMenu(); }));
  document.querySelectorAll('.del').forEach((b) => (b.onclick = async () => { if (confirm('Delete this item?')) { await api(`/menu/${b.dataset.id}`, 'DELETE'); managerMenu(); } }));
}

/* ---------- Delivery ---------- */
async function deliveryView() {
  const { orders } = await api('/orders');
  app.innerHTML = `<h2>My deliveries</h2><div class="stack">${orders.map((o) => `<div class="card">
    <div class="row"><b>Order #${o.id}</b><span class="badge ${o.status}">${STATUS[o.status]}</span></div>
    <div class="muted">${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')}</div>
    <div>📍 ${esc(o.delivery_address)}</div><div class="muted">${esc(o.customer.name)} · ${esc(o.customer.phone || '')}</div>
    <div class="row" style="margin-top:8px"><b>${money(o.total_amount)} (${o.payment_method})</b>
    ${o.status === 'accepted' ? `<button class="btn sm st" data-id="${o.id}" data-s="on_the_way">Start delivery</button>` : ''}
    ${o.status === 'on_the_way' ? `<button class="btn ok sm st" data-id="${o.id}" data-s="delivered">Mark delivered</button>` : ''}</div></div>`).join('') || '<p class="muted">No assigned orders.</p>'}</div>`;
  document.querySelectorAll('.st').forEach((b) => (b.onclick = async () => { await api(`/orders/${b.dataset.id}/status`, 'POST', { status: b.dataset.s }); deliveryView(); }));
}

/* ---------- Router ---------- */
const needs = { '/orders': 'customer', '/manager': 'manager', '/delivery': 'delivery' };
async function router() {
  const path = (location.hash || '#/').slice(1);
  if (needs[path] && state.user?.role !== needs[path]) { location.hash = state.user ? home() : '#/login'; return; }
  if (path === '/' && state.user && state.user.role !== 'customer') { location.hash = home(); return; }
  try {
    if (path === '/login') loginView();
    else if (path === '/register') registerView();
    else if (path === '/cart') cartView();
    else if (path === '/orders') await ordersView();
    else if (path === '/manager') await managerView();
    else if (path === '/delivery') await deliveryView();
    else await menuView();
  } catch (e) { app.innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', router);
(async () => {
  if (state.token) { try { state.user = (await api('/me')).user; } catch { state.token = null; localStorage.removeItem('fh_token'); } }
  renderNav(); router();
})();
