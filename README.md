# Online Ordering

A kitchen's order page and its kitchen screens, installed into
[Adminium](https://adminium.dev). Diners order from the menu, pick a pickup
time and pay at the counter — or, once the kitchen takes payments, online as
they order; the kitchen confirms, cooks, shelves and hands over each order on
a tablet. With the Deliveries add-on the kitchen's own drivers bring orders to
the door as well. Adminium decides every price, total, order number, pickup slot and
status — the pages only ask.

**Pickup, and the kitchen's own vans.** By itself the app is for pickup alone.
With Deliveries beside it, and once a manager switches it on, an order can be
brought (see [Deliveries](#deliveries)); it works with no courier service. There
is no card form anywhere in it: an order is paid for at the counter, at the
door, or on Adminium's own pay page before. The one text message it sends is "your order is ready", to a
diner who asked for it (see [Texts](#texts)).

The demo is dressed as **Juniper Kitchen**, a fictional pickup kitchen on
Junction Ave serving bowls and pizza, at 11:40 on a Tuesday lunch rush.

**Live demo → [adminium.dev/demo/online-ordering](https://adminium.dev/demo/online-ordering)**

## What it needs

- Adminium **0.4.25** or later, on SQLite, Postgres or MySQL.
- Nothing else. Five add-ons are offered at install, and the app is whole
  without any of them:
  - **Offers & gift cards** — diners type a code at checkout, automatic offers
    reduce the order by themselves, and a gift card pays for all or part of an
    order, online or at the counter; and guests collect points and swap them
    for rewards (version 1.0.58 or later).
  - **Inventory** — a dish linked to a stock item is held when it is ordered,
    taken when the kitchen starts cooking, and runs out with its ingredient.
  - **Invoices & Receipts** — a diner is emailed a receipt when they pick up
    and the dashboard prints one.
  - **Holiday calendars** — the kitchen's Hours tab lists the coming public
    holidays, each a closure in a tap.
  - **Deliveries** — the kitchen's own drivers bring orders to the door: rounds,
    the driver's page on a phone, and what happened at each door (version 1.0.59
    or later; a later one puts an order on the next round by itself).

## What it does

**For diners** (the app's customer side):
- The menu, with each dish's options — a size to choose, up to five toppings —
  and its allergens. A dish with few portions left says so; a sold-out one
  says so and cannot be ordered.
- A pickup time from the kitchen's own slots: inside the opening hours, far
  enough ahead, never in a full or paused slot, today or tomorrow.
- Checkout with a name, an email and an optional phone. The prices, tax and
  total come from Adminium before the order is placed, and again as it is
  placed: a price that changed in between is shown, never charged blind.
  The order button reads "Order and pay" ("Zahlungspflichtig bestellen"), never
  the amount, which stands just above it. In the EU (the kitchen's country, or
  none set yet) the page says there is no right of withdrawal for food prepared
  for a set time, shows the legal guarantee, and marks prices "incl. VAT"; the
  confirmation e-mails carry the same lines.
- The kitchen's own legal notice, privacy notice and terms, written in
  Adminium (see [Legal texts](#legal-texts)): a band under the footer links
  each one written, "How your contract is made" sits folded above the total,
  and every order keeps the version of the texts its diner saw.
- Once a mobile is typed, and while the kitchen offers texts: a box of its
  own, "Text me when my order is ready", unticked and never needed to order.
- With Offers & gift cards: a code and a gift card at checkout, each priced by
  Adminium and shown as it answered; and a page to check what a gift card
  still holds. A card is taken when the order is placed, and what it took
  is put back when an order it paid for is cancelled.
- While the kitchen asks for reviews: a line at checkout saying it will e-mail once after the pickup, with one
  reminder, and a box "Don't ask me to review this order"; the e-mail's page to rate and review the order; and, once
  the kitchen has published one, its reviews on the home page and at `/reviews`.
- A confirmation email with a link to follow the order, and a page that follows
  it from "waiting for the kitchen" to "ready". While the kitchen has not taken
  it, the diner can cancel it there.
- Signing in with a link emailed to them, to see and reorder past orders.
- A large-order enquiry the kitchen calls back about.
- The order page in the kitchen's skin, colours and faces, its home page's
  sections in the kitchen's order, an announcement above every page, and the
  kitchen's Landing pages at `/pages/` (see
  [Skins, the home page and your pages](#skins-the-home-page-and-your-pages)).
- Once the kitchen takes payments (see below): "Pay now" beside "Pay when
  you pick up" at checkout. The order waits for its payment a few minutes,
  its pickup time kept; the diner pays on Adminium's pay page (a card or a
  wallet, never a bank transfer that takes days) and comes back to the
  order's page. A payment that didn't finish can be tried again, or the
  diner pays at pickup instead. The confirmation says what was paid, and is
  the receipt of it.

**For the kitchen** (the app's staff side, on a tablet):
- The board: new, confirmed, preparing and ready orders, each one tap from the
  next, with a chime for a new order. A ready order whose diner asked for a
  text says, in one small line, how that text went.
- The shelf and the hand-off: the amount to collect, and cash or card — and,
  with Offers & gift cards, a gift card for all of it or for a part.
- Slots: how full each pickup slot is, pausing one, or stopping online orders
  for the rest of the day.
- Today's menu: switching a dish or an option off, setting today's portions,
  marking a dish sold out.
- Phone orders, taken on the same menu and the same slots.
- With payments on: a "Paid" chip on an order paid online, and no payment
  step when it is handed over. A manager may refund it from its ticket (two
  steps: the amount and why, then one sentence). A paid order cancelled
  whose money has not gone back yet shows "Refund owed" above the board.
- Money the counter took, given back: on the ticket of an order picked up, a
  manager writes down what they hand back, in cash or on their own card
  terminal, up to what was taken there. It moves no money; the figures and
  the guest's points follow it.
- For a manager, while the law needs their word: the kitchen's country, and
  whether the menu's prices include VAT, with a step that converts them (each
  price at the rate the kitchen already adds, previewed first); and which
  legal texts are still missing.
- For a manager, the Reviews tab: what diners said after a pickup (kept by Forms & surveys), to publish, hide with a
  reason or answer, with what Adminium's filter found under a review that waits; the two switches, asking diners for
  a review and showing reviews on the order page; and how new reviews go out: check each one first, publish at once
  and hold flagged ones, or publish at once with no filter. Adminium's Super Admin and Admin can also delete a review
  for good, with a reason.
- For a manager, the Skin tab: the order page's skin, tagline, colours, faces,
  corners, home page sections, announcement and footer lines, previewed in a
  tab of their own and made live in one press.

**In the dashboard** (the Online ordering section): the Overview, the orders
and enquiries, the menu, the hours, closures and paused slots, the customers,
the emails and texts sent, and the settings — the kitchen's name, words and
photos, its country, its tax rate and whether its prices include VAT, its
slot size, whether it takes online orders and whether it offers the ready
text, and its skin. Each dish may be marked *Popular*.

With Point of Sale installed, the two apps can share one menu.

## Texts

Online Ordering sends one text: "your order is ready", from the business's own
Twilio or Telnyx account, connected in Adminium's **Settings → Texts**.
Adminium is never a party to it.

- **Only while texts can come.** The box shows only while Adminium has texts
  set up (a provider and a sender, texts not switched off). Settings, "Offer a
  text when an order is ready", is on by default; switch it off if the
  kitchen would rather not pay for texts on a provider the server's other apps
  use.
- **The diner's own yes.** Once a mobile is typed at checkout, a box of its
  own appears under it: "Text me when my order is ready". It is never
  ticked for them, never needed to order, and apart from the newsletter's
  tick. Adminium keeps the yes in its text consent log with the words shown
  and their version, for that number, and the text goes to that number,
  whatever number the diner's account holds. A number in mainland China (+86) takes
  no texts: the box is off there, and the number stays for a call.
- **After the Undo.** Pressing Ready starts the board's Undo; the text waits
  twenty seconds, past it, and an Undo drops it, so nothing is sent. The
  diner is waiting at the counter, so it may go at any hour.
- **What it says.** The kitchen's name, the order's number and that it is
  ready — no link, no code, no offer. Adminium adds the way to stop: "Reply
  STOP" from a number, or the kitchen's phone from a sender name. A STOP
  stops every text from the business.
- **On the board.** "Text sent", "Not sent: no number", "Not sent: they opted
  out", "Not sent: today's limit reached", or "Unknown, don't send again", read
  from Adminium's code for how the text ended.
- **Replies.** A diner may answer the text; a manager reads and answers it
  on Adminium's Texts page.

## Legal texts

The kitchen's legal notice, privacy notice and terms are kept in Adminium,
for this install, and written in **Studio › Legal texts** (the manager may
write them). The legal notice and the privacy notice are needed wherever the
kitchen is; the terms only while the order page shows the EU's parts for
consumers. Each published version is numbered and locked: the order page shows
the newest, links only the pages written (the band "Legal" under the footer,
`legal/terms` and the others), and every order keeps the version its diner
was shown, printed in its confirmation with when it was accepted. An order
taken by phone takes the newest version. Food prepared for a set time carries
no right of withdrawal, so there is no withdrawal page. The order button's
words and the fixed legal lines come from Adminium's legal kit. This is
product research, not legal advice.

## This app's words

Every word the app shows is in `translations/`, the folder Adminium reads from
0.3.99 (format `adminium-translations/1`), in eight languages: English (US),
German, French, Danish, Czech, Arabic (Egypt) and Chinese (Simplified and
Traditional). On a server, the people who run it can change any of these
words, add a language of their own, and switch one off; the app reads what
they wrote over its own words, offers the server's languages on both sides,
and shows English for a word nobody wrote in a language. Adminium is updated
first: an older one never names a change, and the app's own words stand.

- **The parts.** `translations/customer/<tag>.json` holds the order page's
  words, `staff/` the kitchen's, `shared/` the words both show (and any word
  no screen names in its source), and `manifest/` the dashboard's labels for
  this app, keyed by their English. A key is in one part only.
- **Changing a word.** Edit it in every language's file and run `npm test`.
  The build writes `manifest.json`'s labels from `translations/manifest`
  (`npm run manifest`), and a test fails when the two differ.
- **A new key.** Add it to every language's file of a part, then run
  `npm run words`: it moves the key to the part its screens name (a key the
  order page and the kitchen both name goes to `shared`), and `npm run words
  -- --check` says whether a file would change.
- **Plurals.** A word that counts is written `{count} item|{count} items`:
  one form for each of the language's plural categories as `Intl` names them,
  in the order zero, one, two, few, many, other. English, German and Danish
  take two forms, French three, Czech four, Arabic six and Chinese one.
- **The legal lines.** The order button's words, the no-withdrawal line and
  the guarantee box are the legal kit's, locked in its eight languages. In a
  language the server added they read the words written there for the kit,
  else the English.
- **Who has read them.** `translations/status/<tag>.json` says, for each
  language and each surface (the screens, the e-mails, the labels, the
  website's card, the legal lines), whether a native speaker has read it, and
  who. The folder is not shipped with it.
- **Checking it.** `adminium words check .` reads the folder as a server does;
  `src/i18n/translations-folder.test.ts` runs a copy of the server's reader
  over it.

`npm run words` is the shared app kit's `adminium-app words`
(`@adminiumjs/app-kit`). `scripts/words/config.mjs` says which source files
are the order page's and which the kitchen's.

## Skins, the home page and your pages

- **Skins.** Kitchen (the page's own), Soft, Poster and Menu Board, chosen in
  Kitchen settings or the kitchen screen's Skin tab. A kitchen's own skin
  package, chosen in Studio › Skins, is worn in place of a built-in one
  (`skins/fernlight/` is an example; the contract it fits is
  `public/skin-contract.json`, 1.6). Pages that price or order are drawn by the
  app under every skin: a package draws only their header and footer, and the
  order button keeps its words, face and shape.
- **The Skin tab** (a manager's): the tagline, colours held readable over the
  skin, faces, corners, the home page's six sections in any order, an
  announcement with a link, and the footer's own lines and social links.
  Preview opens the order page in a new tab; Make it live saves it.
- **Landing pages.** With the Landing pages add-on attached, each live page
  shows at `/pages/<address>` inside the order page's header and footer, named
  in its nav and footer.
- **Customer surfaces.** On a surface that is closed, for signed-in diners or
  for invited diners, the order page says so and keeps the legal pages open.

## Taking payments online

Online Ordering takes payments through the payment service you connect in
Adminium (Card payments for Stripe, Wallet payments for PayPal). Installing
or updating the app switches nothing on: someone who manages payments
switches Online Ordering on in Adminium's **Payments → Apps**. Until then the
order page and the kitchen read exactly as they always have.

- **The hold.** An order placed to pay now waits for its payment: it holds its
  pickup slot and its portions, and the kitchen does not see it yet. Unpaid
  after the kitchen's hold (Settings, "Minutes an order waits for its
  payment", 10 by default), it is cancelled as not paid in time — never while
  a payment for it is on its way — and its slot, its portions and any gift
  card money are let go. Paid, it reaches the board as a new order.
- **Gift cards.** A gift card still pays first; the rest is what is paid
  online. An order a gift card pays in full has nothing to pay online.
- **Refunds.** A paid order the diner cancels, or the kitchen cancels at
  closing, is refunded by itself; so is one cancelled by someone who may
  refund (the `manager` role carries that right; the install review shows it,
  and it can be unticked). Anyone else's cancel shows "Refund owed" until
  someone who may refund gives the money back. An order nobody collected
  keeps its money: refunding it is a person's call. A manager can turn the
  automatic refunds off in Hours ("Refund free cancellations
  automatically"): every paid cancel then shows "Refund owed".
- **What the counter took** goes back by hand: a manager presses "Give money
  back" on the ticket and writes down how much, how and why. An order that had
  money given back after its pickup can't be taken back to the shelf.
- **Given back before the pickup** (a dish ran out while the order cooked), it
  lowers what the order costs. Nobody is asked for it again at the hand-over,
  and the total and the tax on the receipt are those after it, with what came
  off in a line "Reduction". Money given back on the payment service's own page
  before the pickup counts the same. It is not a way to change how an order is paid: for that, cancel
  the order and take it anew. Cancelled or not collected, an order keeps the
  total it was placed with, and what went back is a refund as ever.
- **Trying it.** Someone who manages payments can rehearse the checkout in
  test mode: their orders are sample data, and go when the sample is removed.

## Deliveries

Install **Deliveries** beside the app and set it up: a van, a driver. Then, as a
manager on the kitchen's Hours tab, add the areas you drive to and switch on
"Deliver orders".

- **An area** has its postcodes, a fee, the least order, the minutes the way
  takes and, if you like, a sum from which it is free. What a diner agreed to
  stays on their order: a new fee counts for new orders.
- **The diner** picks pickup or delivery, says where, and picks a time. The time
  is when the food is there: the kitchen's own slots plus the minutes of the way.
  An address outside your areas is told so, with pickup beside it.
- **Paying**: online as they order, by gift card, or at the door, in cash or by
  card as you allow. The driver reads the amount to take. Allow neither, and an
  order is the kitchen's only once it is paid in full: Adminium holds it until
  then, whatever page or program sent it.
- **Money given back before the food is there** (a dish ran out) lowers what the
  order costs, the food first and the fee last. The driver is not told to take it.
  A gift card used after the food was ready lowers what the driver takes too: the
  kitchen's board tells Deliveries the new amount, so leave a board open.
- **The kitchen** cooks it like any order. When it is ready, its stop is there in
  Deliveries. When the driver sets off, the order says "On its way", and
  "Delivered" when it is handed over. Without signal, or without a driver's
  phone, the kitchen presses the same steps on the board. A delivery that is ready
  or on its way stays on the board, for days if need be, until somebody closes it.
- **What looks wrong is said on the card**, never stopped: a postcode outside the
  area, none at all where the area goes by postcodes, less than the area's least
  order, or a driver who handed over what you had cancelled or taken back.
- **The next round by itself**: where your Deliveries can do it, the order goes on
  the first round today that has room and is there in time. If there is none, it
  waits in Deliveries' list. You can switch this off there.
- **Cancelled**: a paid order gives everything back, the fee too. Cancelled when
  it is already on its way, money paid online is not returned by itself: a
  manager gives it back on the ticket, and the email asks the customer to call. **Not delivered** (nobody there, refused):
  what was paid stays until a manager decides.
- **Tax** on the fee follows the food's rate, inside the price or on top as your
  prices are. Where tax is added on top you can switch it off for the fee; your
  books then hold the fee without tax, apart from the food.
- **The address** is seen by the kitchen, by whoever plans the rounds, and by the
  driver while the round runs. It is emptied from the order 30 days after the
  order is over, or after its food was ready where nobody closed it; set another period in Adminium, under *Record keeping*. Deliveries
  lets the address on its note of the stop go after 30 days too; that number is set
  apart, under *Days and areas* in its set-up. A Deliveries from before it could keeps
  the address for 400 days, and so does the newest one for an order you make ready on
  Adminium's own Orders page and not on the kitchen's board. A diner who asks
  to be forgotten takes the addresses they saved with them.

Switch "Deliver orders" off, or switch Deliveries off for this app, and the page offers
pickup alone. An order that was already under way is finished on the board by hand.

## Guests' points

With **Offers & gift cards** (1.0.58 or later) in use and its points switched on, guests collect points with their
orders and swap them for the rewards you set there. One program holds for every app that gives points: a guest who
also collects at the till of Point of Sale, under the same e-mail address, is one member with one balance. Without
the add-on, or with its points off, nothing of this shows anywhere.

- **Nobody becomes a member without saying yes.** A guest signs in on "Order again" and presses Join, beside the terms
  you wrote in Offers (without terms there, nobody can join). An account or an order alone joins nobody.
- **A picked-up order brings points**, by the rate set in Offers, for what its dishes came to after reductions. The
  checkout tells a member how many. With Offers 1.0.62 or later it is the rate the order was placed at, also when you
  change it before the pickup; an older one takes the rate of the pickup. A hand-over taken back takes the points back;
  an order from before 0.3.13 brings none.
- **A refund takes back its part**, and a second one only what it adds: of money paid online or by gift card, and of
  what a manager writes down as given back at the counter.
- **The guest's page** shows the balance, what it is good for, when points end, and every point there was, with the
  reason you wrote when you changed them by hand (Offers 1.0.62 or later). A swap makes
  a reward that is theirs alone: used on an order at checkout, or undone until then. A cancelled order gives it back.
  They can leave at any time; their name and e-mail address then go from the program. Where Offers keeps an address
  for a while, because points are owed or were swapped lately, the page says so before they leave.
- **The kitchen sees** a guest's points on the order's ticket, and changes none: giving or taking points by hand is
  done in Offers.
- **The order page reads the program from Offers itself** (1.0.60 or later): a changed rate or changed terms show at
  once. Open the kitchen's screens once **as a manager** after you attach or update Offers: they tell the app that this
  Offers keeps points. With an older Offers they also carry the rate and the terms over, every ten minutes while open.
- **With the add-on switched off** (not removed), orders with nothing of Offers are taken, picked up and refunded as
  ever; a code, a gift card or a reward is refused, with words that say so. Switched on again, everybody has the points
  they had; orders picked up in between bring none.

## Installing it

Install Online Ordering from Adminium's app catalog and pick the database it
should use. Adminium creates the app's tables, the dashboard pages, the
`kitchen` and `manager` roles, the diners' browser key and the emails. Tick
sample data at the install step to start with Juniper Kitchen's Tuesday, or
add it later from the app's settings.

Once installed, the kitchen's screens are served at `/apps/ordering/staff/`
and the diners' side at `/apps/ordering/customer/`. A kitchen can also give
the diners' side a domain of its own.

### Updating to 0.3.16

0.3.16 needs **Adminium 0.4.25 or later**, as 0.3.15 did. It updates a 0.3.15 or a 0.3.14 install in place and keeps
every row; from 0.3.14, read the part on 0.3.15 below first. It adds two tables, the areas and the addresses a diner
saves, and columns to orders and to the settings. Orders already there are orders to collect, and their money is what
it was.

- **Nothing changes for your diners until you want it.** Delivery needs the Deliveries add-on, an area and the switch
  on the Hours tab.
- **The update asks you to allow** what the order page and the kitchen's roles do more: the areas, a diner's saved
  addresses and an order to the door. Leave "Allow this public access" ticked.
- **Money given back on the payment service's own page** before the hand-over lowers what an order costs too, as money
  given back in the kitchen's screens does since 0.3.15. Orders already handed over keep their figures.
- **"Still to collect today"** on the overview is what is really left to collect: orders paid in advance no longer
  count in it. "Average order" goes by what orders cost in the end.
- **A gift card taken at the counter** counts on the day it is taken from now on: an order of yesterday, paid by card
  today, is today's money in your books, also when they began today. Up to 0.3.15 it counted on the day the order was
  placed. Payments already there keep their day, so that nothing is booked twice. Adminium sets the day by its own
  clock: nobody can enter a card's payment for another day.
- **A skin package of your own** goes on working as it is.

### Updating to 0.3.15

0.3.15 needs **Adminium 0.4.25 or later** (0.3.14 needed 0.4.17): **update Adminium first; then Inventory, where you use
it, to 1.0.65 or later; then the app**. It updates a 0.3.14 install in place and keeps every row. It adds one column to
payments, what of it may still go back, and a few sums to orders, and fills them for the rows already there.

**Update the app and Inventory together.** Beside an Inventory older than 1.0.65 orders go on, but no stock is held for
them and none is used up, so no dish runs out by itself, and more can be sold than is on the shelf. The update window
says only that Inventory is too old for this version; that no stock is held, the kitchen's screens say for as long as
it is so. Once Inventory is updated, the orders taken, cooked or cancelled meanwhile are caught up by themselves within
a few minutes.

- **No more goes back than was paid**, whoever asks and however many at once. A payment more was given back of before
  the update stays as it is; nothing further goes back on it.
- **Money given back before the pickup is not asked for again.** Up to 0.3.14 an order paid in advance, of which a part
  was given back while it cooked, asked for that part again at the hand-over. From 0.3.15 the order costs that much
  less, also one that is on the board or the shelf during the update.
  Orders handed over before the update are not changed: Adminium can't know whether the money was really taken again. To
  look at them, open Adminium's Orders page at `/p/ordering-orders?f.asked_again=gt:0`. The list shows every order
  picked up where the counter noted money that had been given back before. For each of them, ask what happened:
  - *The guest paid again for something they didn't get* (a dish ran out): you owe them that sum. Give it back.
  - *Nobody took it, it was only noted:* write it down as given back all the same, so that the day's figures are right.
  - *The guest only changed how they paid* (the card given back, then cash): all is right. The order stays on the list.

  To give it back, open the order by its number on the kitchen's shelf and press "Give money back". The sum is only what
  was given back before the pickup and then asked for again: the ticket shows that refund, or, for a gift card, the order on
  Adminium's Orders page. The window proposes everything the counter took, so change the sum there. Use the same way
  (cash or card) as it was noted. The order then leaves the list.
  The guest's points stay as they are: the ones for that sum were gone with the first refund. (With 0.3.15 itself the
  correction took them a second time: put those back by hand in Offers & gift cards, the member, "Give or take points".)
- **The business's books**, where you connect them in Adminium, take this app's days: orders on the day they were
  picked up, money kept from orders cancelled or not collected, and each refund on its own day.
  Coming from 0.3.13 or older, the gift card payments already there get their order's day at the update, so that the
  books don't take them for new money.
- **A payment by gift card counts on the day its order was placed,** also when the counter takes the card days later
  (until 0.3.16, which takes the day of the payment). In
  the books that day's money grows then, with an entry of its own if the day has already gone in. One case needs a hand:
  an order placed before the books' first day, whose card is taken after it. The books lack that payment until an
  administrator sets its "Paid at" to the day the card was taken. The comparison says "Equal" meanwhile; the order
  stands in its list of those where what was sold and what was paid are not the same yet.
- **Points to check** list ten things to look at with a lawyer or a tax adviser. Nothing waits for them.

### Updating to 0.3.14

0.3.14 needs **Adminium 0.4.17 or later**, as 0.3.13 did: **update the app, then Offers & gift cards** where you use it.
It updates a 0.3.13 install in place and keeps every row. It adds columns to orders,
refunds and the points program's row, and fills those that are sums or days for the orders and refunds already there.

- **Money given back at the counter** is written down on the order's ticket, by a manager.
- **The kitchen's role** no longer keeps the points program's row, and nobody's role changes or deletes a payment or a
  refund: what is wrong is put right by the next one. Only the reason of a refund can still be corrected.
- **When an order was placed, picked up or cancelled, and its number,** are Adminium's to write, for a manager too.
- **Open the kitchen's screens once as a manager** after the update, and again after Offers' own.
- **"Collected" on the overview** is now less what was given back after the pickup.
- **The update asks you to allow** one new thing: the order page reads whether your Offers takes the rate an order was
  placed at. Leave "Allow this public access" ticked: the order page sends the rate with an order, and without your yes
  it takes no online orders.

### Updating to 0.3.13

0.3.13 needs **Adminium 0.4.17 or later** (0.3.12 needed 0.4.0-rc.8): **update Adminium first, then the app, then
Offers & gift cards** where you use it. It updates a 0.3.12 install in place and keeps every row: it adds the table
`points_rules` and three empty columns (`orders.points_on`, `orders.points_due`, `payment_refunds.points_on`).

- **Guests' points** (above) are new, and off until you switch them on in Offers & gift cards 1.0.58 or later. With an
  older one nothing changes: codes and gift cards work as before.
- **The update asks you to allow** three things: visitors' pages read the points program; the kitchen's roles keep it;
  and they read Offers' members and levels. Updating Offers asks to let a signed-in guest join, swap, undo and leave.
- **Offers switched off, not removed**, no longer stops orders: one with nothing of Offers is taken as ever.
- **Reload the kitchen's screens** after the update.

### Updating to 0.3.12

0.3.12 needs **Adminium 0.4.0-rc.8 or later**, as 0.3.11 did. It updates a 0.3.11 install in place, changes no table
and keeps every row. It is the first version licensed under MIT (earlier versions stay AGPL-3.0).

### Updating to 0.3.11

0.3.11 needs **Adminium 0.4.0-rc.8 or later**: update Adminium first, then the app. It updates a 0.3.10 install in
place and keeps every row: it adds two settings, how new reviews go out and when the kitchen answered the note about
it. A review already taken stays where it was.

- **Press Connect for Forms & surveys** after the update, on Studio › Apps › Online Ordering, and allow public
  access when Adminium asks: the order page's key then reads Forms & surveys' published reviews and totals, and the
  home page and `/reviews` show them.
- **New reviews are still checked first**, after the update and on a new install alike: each one waits in the Reviews
  tab until a manager publishes it. The tab asks once whether to publish at once instead and hold the ones Adminium's
  filter flags; the choice is in the tab's settings too, with "publish at once, no filter". A change applies to
  reviews sent after it.
- **What the filter found** shows under a review that waits: as advice while each one is checked first, as the reason
  it is held otherwise.
- **Delete** removes a review for good, with a reason from the same list as Hide. Only Adminium's Super Admin and
  Admin can do it; it can't be undone.
- **Off means off.** While "Show reviews on the order page" is off, the order page reads no review and no total, and
  a review sent then stays private for good.
- **The update asks you to allow** one new thing: the order page reads how new reviews go out.

**Moving from 0.3.9.** 0.3.10 can ask a diner for a review the morning after they pick up an order, by e-mail, with
one reminder four days later. Asking starts **off**, after this update and on a new install alike: a manager turns it on
in the kitchen's Reviews tab (Review requests › "Ask diners for a review"), or in the dashboard's settings. Forms &
surveys keeps the reviews: it is suggested and ticked at the update; without it nothing is asked. Allow the update its
wider reach when Adminium asks: the order page reads the kitchen's e-mail, its two review switches and its review-site
link, takes the diner's "Don't ask me to review this order" box with an order, and opens the review e-mail's page; and
the `manager` role reads and answers Forms & surveys' reviews and their totals. Nothing is published unless a manager
publishes it in the Reviews tab while "Show reviews on the order page" is on. It needs Adminium 0.3.99 or later, and
updates a 0.3.9 install in place, keeping every row; no order from before the update is ever asked.

**Moving from 0.3.8.** 0.3.9 needs Adminium 0.3.99: update Adminium first, then the app. It updates a 0.3.8 install in
place, changes no table and asks nothing new; orders, Landing pages, legal texts and the skin stay as they were.

**Moving from 0.3.7.** 0.3.8 needs Adminium 0.3.98: update Adminium first, then the app. It updates a 0.3.7 install in
place, changes no table and asks nothing new; orders, Landing pages, legal texts and the skin stay as they were.

**Moving from 0.3.6.** 0.3.7 needs Adminium 0.3.96: update Adminium first, then the app. It updates a 0.3.6 install in
place, changes no table and asks nothing new; orders, Landing pages, legal texts and the skin stay as they were.

**Moving from 0.3.5.** 0.3.6 needs Adminium 0.3.93: update Adminium first, then the app. It updates a 0.3.5 install in
place, changes no table and asks nothing new; orders, legal texts and the skin stay as they were.

**Moving from 0.3.4.** 0.3.5 updates a 0.3.4 install in place — update
Adminium to 0.3.89 first, then the app, and every copy of it on the same
server back to back (Adminium hands every copy the newest order page). The
update adds columns only: the look on the settings, a dish's *Popular* mark
(no on every dish), and an order's legal version, when it was accepted and
whether it was assumed (empty on every order already there). The order page
looks as it did: skin Kitchen, the home page's sections in their usual order,
no announcement, every new setting empty. There are no legal texts to carry
over: Studio → Legal texts and the kitchen screen say the legal notice and
the privacy notice are missing, and the terms too only while the EU parts
show. The update asks you to allow the manager to write the legal texts and
the order page to read the look and send the version. See `CHANGELOG.md`.

**Moving from 0.3.3.** 0.3.4 updates a 0.3.3 install in place, on the same
Adminium (0.3.76 or later). It brings the law for food ordered online: the
order button says "Order and pay", the line that food prepared for a set time
carries no right of withdrawal (in the EU), and prices that include VAT. No
figure moves on the update: a manager answers on the kitchen screen whether
the prices already include VAT, or converts them there. See `CHANGELOG.md`.

**Moving from 0.3.2.** 0.3.3 adds paying online and the ready text, and
updates a 0.3.2 install in place: update Adminium to 0.3.76 first, then the
app. The update adds columns and keeps every row: the settings' two payment
settings and the switch for the ready text (on), an order's online money, the
state it waits for its payment in and the box for the ready text (unticked on
every order already there), a diner's mobile (empty for everyone already
there), a payment's online reference and service, a refund's state, and how
each text ended. Every gift card payment and refund already there stays a
gift card's, and nothing is written in the text consent log: no diner was
asked before. The update asks you to allow the order page's two new doors
(placing an order to pay now, and paying at pickup instead), the box for
texts on both, and the manager's rights to refund and to read and answer
texts. Payments stay off until someone switches the app on in Payments, and
no box for texts shows until texts are set up in Adminium's Settings → Texts.

**Moving from 0.3.1.** 0.3.2 changes no table and updates a 0.3.1 install in
place: update Adminium to 0.3.49 first, then the app. A kitchen may then
install the app once per database: each install's screens open at their own
address (`/apps/ordering/<name>/staff/`) and say which install they are on
every call, and each install's order page keeps its own cart. Carts diners
already hold on the first install's page are kept.

**Moving from 0.3.0.** 0.3.1 updates a 0.3.0 install in place: update
Adminium to 0.3.38 first, then the app. The update adds a diner's language
and their yes to the kitchen's news (no for everyone already there), and the
tick an order was placed with. Nothing is dropped, renamed or rewritten, and
nothing is written in the consent log: no diner of 0.3.0 was ever asked. From
0.3.1 the checkout asks "Email me news and offers", unticked; a tick is kept
in Adminium's consent log for the diner, and every email the kitchen sends
about an order or an enquiry is service mail, which the do-not-email list
never stops. The update asks you to allow one new thing on the order page:
that tick.

**Moving from 0.2.x.** 0.3.0 updates a 0.2.x install in place: update
Adminium to 0.3.20 first, then the app. Every order, dish, slot and customer
is kept as it is. Orders gain what was taken off, what was paid and what is
still owed; an order placed before the update owes its whole total, as it did.
Nothing changes for diners or the kitchen until an add-on is switched on: tick
Offers & gift cards or Inventory in the app's settings whenever you like, and
untick it again to go back.

**Coming from 0.1.x?** 0.2.0 is a different app on new tables, and it cannot
update a 0.1.x install in place. Uninstall 0.1.x first (its tables stay unless
you choose to drop them), then install 0.2.0. Nothing is carried over from the
old tables.

## Local development

```bash
npm install
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173).

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check and build to `dist/`. With no Adminium configured (no `VITE_ADMINIUM_*`), this build runs on the built-in sample kitchen, as the website's card does. |
| `npm run build:demo` | Build the website's card, at base `/demo/online-ordering/app/`. |
| `npm run build:surface` | Build the two sides Adminium serves (`dist-surface/`). |
| `npm run manifest` | Write `manifest.json` from `src/manifest/`. |
| `npm run sample` | Write the sample bundle (`seeds/ordering.sample.json`) from `src/sample/`. |
| `npm run demo-rules` | Write the rules the built-in sample kitchen plays, from `manifest.json`. |
| `npm test` | Run the suite. |
| `npm run contract` | Run the contract against a built Adminium checkout (`ADMINIUM_REPO`, and `ADD_ONS_REPO` for the add-ons), on SQLite and, with `TEST_POSTGRES_URL` / `TEST_MYSQL_URL`, Postgres and MySQL. |
| `npm run e2e` | Walk the order page and the kitchen in a browser (Playwright). |
| `npm run visual` | Shoot every state of the order page and the kitchen against the committed screenshots, with axe (`e2e/visual/`). |

`manifest.json` is written from the typed modules in `src/manifest/`; edit
those and run `npm run manifest`. A test fails when the two disagree.

## Project structure

```
manifest.json  what Adminium installs (written from src/manifest/)
translations/  every word the app shows, by part and language (see "This app's words")
seeds/         the sample bundle Adminium adds on request (written from src/sample/)
skin-contracts/ every released skin contract (the newest is public/skin-contract.json)
skins/         fernlight, an example of a kitchen's own skin package
e2e/           the browser walks; e2e/visual/ the screenshots and what moved them
src/
  manifest/    the tables and their rules, the pages and the Overview, the roles,
               the diners' doors, the emails, the add-ons it works better with
  app/         the shell each side boots into
  data/        the two doors the screens go through: the order page's (the
               public API) and the kitchen's (the staff session)
  diner/       the order page's screens, its skin slots and the built-in skins
  kitchen/     the kitchen's screens
  state/       what each screen holds, and the writes it makes
  demo/        the built-in sample kitchen: the manifest's rules played in the
               browser, for the website's card (never in a hosted build)
  sample/      Juniper Kitchen's Tuesday, the sample both the bundle and the
               card are made from
  contract/    the contract with a built Adminium (`npm run contract`)
  i18n/        the 8-locale runtime: the shipped words, the words changed in Adminium
  legal/       the order button's words and the fixed legal lines (Adminium's legal kit)
  lib/         formatting, the kitchen's clock, the order helpers
  components/  overlays, toasts, icons, primitives
  styles/      design tokens and stylesheets
  testing/     the product's manifest validator, vendored for the tests
public/fonts/  self-hosted Manrope + JetBrains Mono and each skin's faces (woff2, with their OFL texts)
```

## License

[MIT](LICENSE) © 2026 Online Ordering. An example app for Adminium.

## Building on this app with a coding agent

The Adminium skills teach Claude Code, Codex and other agents to build and change an app:
`npx skills add Adminiumjs/skills` — https://github.com/Adminiumjs/skills
