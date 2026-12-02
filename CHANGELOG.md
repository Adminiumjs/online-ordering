# Changelog

What changed in each release of Online Ordering, for the kitchen that runs it. Earlier releases are described in the
README.

## 0.3.4

The law for food ordered online, in force. This is product research, not legal advice: have the wording checked for
your country.

### What your diners now see

- **The order button says "Order and pay"** ("Zahlungspflichtig bestellen" in German), in every language the page
  speaks, however the diner pays: now online, at the counter when they pick up, or with a gift card. Ordering makes a
  duty to pay either way. It says the same when a price changed since the diner looked. The amount is never on the
  button: it stands just above it, with how it is paid.
- **"No right of withdrawal: food prepared for a set time"**, above the button and in the order confirmations
  (online, paid by gift card, paid online, and taken by phone), while your kitchen sells to consumers in the EU: your
  country is in the EU, or not set yet, or you switched *Sells to consumers in the EU* on in Settings. Your own rule
  that a diner may cancel until the kitchen starts stays exactly as it is.
- **The legal guarantee**, in a box above the button and in the confirmations, in the EU. Whether a takeaway meal
  needs it is unsure; it costs nothing to show. Its words stand in for the EU's own notice until your legal review.
- **Prices marked once per menu, featured list and dish**: "Prices include VAT." when your prices include VAT, and
  "Prices plus VAT." in the EU while they do not yet. Outside the EU nothing changes.
- **Prices that include VAT**: the diner pays the prices you typed, and the VAT inside the total is shown under it
  ("Incl. VAT 7%") in the cart, at checkout, on the order's page, on the phone order screen and in the
  confirmations. The receipt's subtotal is the amount before tax, so subtotal, tax and total add up.
- Large-order enquiries are not orders: their button is unchanged. The gift-card balance page carries no VAT words.

### What you must do after updating

1. **Update Adminium to 0.3.76 or later first** (no change from 0.3.3), then the app. If this server runs Online
   Ordering more than once, update every copy back to back: the order page is the newest one for all of them.
2. **Set your country** in Settings, *The kitchen's country* (two letters: DE, AT, FR, US …). Until you do, the EU
   parts show. The kitchen screen asks a manager for it.
3. **Check your prices.** Nothing about your prices changes on the update: every dish, option and order is worked
   out exactly as before, with the tax added on top. In the EU, the kitchen screen asks a manager:
   - **"My prices already include VAT"**: your prices stay as they are; from now on they are read as including it.
   - **"Convert my prices"**: shows every price on the menu (every dish, on or off, sold online or not, and every
     option with an extra charge), what it is now, your tax rate and what it becomes with the tax inside, rounded to
     the cent: a dish costs what it cost before with its tax. An order of several dishes may come out a cent or so
     apart (the tax used to be rounded once per order), and discount codes and offers for a fixed amount keep their
     amount: check them in Offers & gift cards. Nothing is written until you press *Convert the prices*. A
     conversion that stops part way is finished from the kitchen screen and never converts a price twice; a price you
     changed by hand in between is left as it is and named. Once done, it is never offered again.
   - **If Point of Sale shares your menu**, the conversion is not offered: the till adds tax on top of the same
     prices, and would add it twice. Change the prices yourself, or answer "My prices already include VAT".
4. **Orders placed before you convert keep their totals.** Only orders placed after it read prices as including VAT.
5. **A kitchen set up on 0.3.4** (its settings saved by you) in the EU reads its prices as including VAT from the
   start (outside the EU, with tax on top), and is asked once on the kitchen screen whether that is right, wherever it
   is, so a later change of country never changes how its prices are read without you saying so. The sample's
   settings (Juniper Kitchen, an American kitchen) keep tax on top, as a kitchen from before does, until you answer.
6. **E-mail templates you edited yourself** do not get the new lines: the order confirmations carry the
   no-withdrawal line, the legal guarantee and the VAT inside the total only as the app writes them. Reset an edited
   confirmation template, or copy the new blocks into it.
7. **Have the wording reviewed**: the button's words in every language, the no-withdrawal line, the guarantee box,
   the VAT labels.

### Not in this release

- Your own legal notice, privacy notice and terms on the order page: they come with Adminium's legal texts per
  install, in a later release.
- Allergens as a required "none / contains" answer on each dish: a later release.
