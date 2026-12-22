# Food Delivery System (FoodHub)
Software Engineering course project. Customer, Restaurant Manager and Delivery Man in one web app.

## Run
Needs Node.js 22.5 or newer. No npm install needed.

    node server.js

Open http://localhost:3000 (works on mobile too, same Wi-Fi: http://YOUR-PC-IP:3000).

## Demo accounts
- Customer: customer@foodhub.com / customer123
- Manager: manager@foodhub.com / manager123
- Delivery: driver@foodhub.com / driver123
- Coupons: WELCOME10, FOOD20

## Mapping to the diagrams
- Use case: register/login, browse, search, cart, checkout, coupon, payment method, review, cancel, manage menu/orders, contact customer, view assigned orders, update status.
- Sequence: POST /api/orders checks availability ("Out of Stock" error), calculates total, saves the order.
- Class diagram tables: users, menu_items, orders, order_items, coupons, reviews (SQLite file food-delivery.db created on first run).
