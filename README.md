# PakkaOrder

**One link. A complete order. Straight to WhatsApp.** A free order-form link for Pakistani
cash-on-delivery sellers on Instagram, Facebook and WhatsApp.

- Seller enters shop name, WhatsApp number, products and prices, delivery charge, optional free-delivery
  amount and advance-payment details, and gets one link for their Instagram bio
- Customer picks items, enters name, a valid Pakistani mobile number, city and full address,
  chooses cash on delivery or advance, and sends a complete, totalled order to the seller's WhatsApp
- Order number on every order, free-delivery nudge, live phone preview while the seller sets up
- No signup, no server: the shop's details live inside the link (after `#`, never sent to a server);
  customer details go only into the WhatsApp message the customer sends

## Run locally

Serve the folder (for example `node ../../tools/serve.js . 8085`) and open it.

## Tests

```
node --test tests/core.test.js
```

Part of [SellerSathi](https://marslanabbas.github.io/sellersathi/): also
[ConfirmKaro](https://marslanabbas.github.io/confirmkaro/) and [MunafaCheck](https://marslanabbas.github.io/munafacheck/).
