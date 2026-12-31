# Changelog

What changed in each release of Online Ordering, for the kitchen that runs it. Earlier releases are described in the
README.

## 0.3.16

It needs **Adminium 0.4.25 or later**, as 0.3.15 did. It updates a kitchen on 0.3.15 or 0.3.14 in place and keeps every
row.

- **Bring orders to the door, with your own drivers.** Install the Deliveries add-on, add the areas you drive to and
  switch it on: diners then choose between pickup and delivery. Each area has its fee, its least order and its minutes.
- **The time counts the way.** A diner picks when the food should be there, and the kitchen sees when it has to be ready.
- **Paid online, by gift card or at the door.** The driver reads what to take, and you choose cash, card or both.
- **The driver's phone moves the order.** On its way, delivered or nobody there: the board and the diner's page follow
  by themselves. Every step can be pressed in the kitchen too.
- **On the next round by itself,** where your version of Deliveries can do it.
- **Phone orders** can be deliveries as well, with the addresses the guest had before.
- **The delivery fee is in the figures**: with its tax, on the receipt and in your books.
- **Addresses don't stay.** An order's address is emptied 30 days after it is over, or after the period you set.
- **Money given back while it cooks is not taken at the door.** It lowers what the order costs, for the driver, the
  board, the diner's page and your books, as it does at the counter since 0.3.15.
- **Pay first, if you like.** Allow neither cash nor card at the door, and no order reaches the kitchen before it is paid.
- **The receipt says what came off.** With money given back before the hand-over, a line "Reduction" stands between the
  dishes and the total.
- **Given back on the payment service's own page** before the hand-over: that lowers what the order costs too.
- **A correction takes no points twice.** An order from before 0.3.15 whose money was asked for again is put right at the
  counter, and its guest's points stay as they are.
- **A gift card counts on the day you take it.** An order placed yesterday and paid today at the counter with a gift card
  is today's money, in the app's figures and in your books. Up to 0.3.15 it counted on the day the order was placed.
  Adminium sets that day by its own clock, and nobody can enter another. Payments already there keep their day.
- **"Still to collect today"** no longer counts what was paid in advance.
- **Without Deliveries nothing changes**: a kitchen to collect from, as before.

## 0.3.15 (December 2026)

It needs **Adminium 0.4.25 or later** (0.3.14 needed 0.4.17): update Adminium first; then Inventory, where you use it,
to 1.0.65 or later; then the app. It updates a kitchen on 0.3.14 in place and keeps every row.

**Update the app and Inventory together:** with an older Inventory orders go on, but no stock is held for them and no
dish runs out by itself. The kitchen's screens say so until it is updated; then those orders are caught up by themselves.

- **Never more given back than was paid.** Adminium refuses a refund larger than what that payment paid less what
  already went back, by cash, card, gift card or online, also when two people press at once. A refund the payment
  service never sent doesn't count.
- **Money given back before the pickup is not asked for again.** When a dish ran out and you gave back its part of an
  order already paid, the counter was told to collect that sum at the hand-over. Now the order costs that much less: at
  the hand-over, on the order page, on the receipt and in your figures. Orders still open at the update come out right.
  Orders handed over before it are left as they were noted; the README says how to find and correct them. Before a pickup,
  give money back in the kitchen's screens, not on the payment service's own page.
- **Your day in your books.** Where you connect the business's books in Adminium, each day's orders, their tax, the
  money by the way it came and every refund go there, and Adminium compares the two for you. A payment by gift card
  counts on the day its order was placed; coming from 0.3.13 or older, earlier ones get that day at the update.
- **A stock movement names the order it was for,** so that a batch called back leads to who had it (Inventory 1.0.65 or
  later).
- **Points to check.** What this app decided for every kitchen and a lawyer or a tax adviser should look at in your
  country, ten short points, under the app in Adminium.

## 0.3.14 (December 2026)

It needs **Adminium 0.4.17 or later**, as 0.3.13 did: update the app, then Offers & gift cards. It updates a kitchen on
0.3.13 in place and keeps every row.

- **Give money back at the counter.** On the ticket of an order picked up, a manager writes down what they hand back,
  in cash or on their own card terminal: up to what the counter took, with a reason. The guest's points and the
  "Collected" figures follow it. An order with money given back after its pickup can't be taken back to the shelf.
- **An order brings the points it was placed at.** Change the rate in Offers & gift cards (1.0.62 or later), and orders
  already placed still count as the page said then. The order page reads the program from Offers itself, so a change
  shows at once.
- **"Every point" says why.** A guest reads the reason you wrote when you changed their points by hand, the reward's
  name, and where else they collected. Before they leave, the page says what is kept and for how long.
- **Payments and refunds stay as they were made.** No role of the app changes or deletes one, except to correct a
  refund's reason, and only a manager's screens keep the points program's row.
- **"Collected" on the overview** is less what was given back after the pickup.

## 0.3.13 (December 2026)

It needs **Adminium 0.4.17 or later** (0.3.12 needed 0.4.0-rc.8): update Adminium first, then the app, then Offers &
gift cards. It updates a kitchen on 0.3.12 in place and keeps every row.

- **Guests collect points.** With Offers & gift cards 1.0.58 or later and its points switched on, a guest joins on
  their "Order again" page with a press of their own, a picked-up order brings points, and a refund takes back its
  part. The page shows what they have, what it is good for and when it ends; they swap points for a reward, undo it,
  and leave. At checkout a reward goes on the order with one press.
- **One program with your other apps.** A guest who collects at the till of Point of Sale under the same e-mail address
  is one member with one balance.
- **The kitchen sees a guest's points** on the order's ticket.
- **Offers & gift cards switched off, not removed,** no longer stops orders: one with nothing of it is taken as ever,
  and a code, a gift card or a reward is refused with words that say it can't be used right now.
- **A page left open during an update** says so and offers "Load again", instead of going blank.
- **Without Offers & gift cards nothing changes.**
- **The update asks you to allow** visitors' pages to read the points program, and the kitchen's roles to keep it and to
  read Offers' members and levels. Open the kitchen's screens once after you switch points on.

## 0.3.12 (December 2026)

It needs **Adminium 0.4.0-rc.8 or later**, as 0.3.11 did. It updates a kitchen on 0.3.11 in place and keeps every row.

- Licensed under MIT from this version (earlier versions stay AGPL-3.0); built on Adminium's MIT packages 0.4.4.

## 0.3.11 (December 2026)

It needs **Adminium 0.4.0-rc.8 or later** (0.3.10 needed 0.3.99): update Adminium first. It updates a kitchen on
0.3.10 in place and keeps every row: it adds two settings, and a review already taken stays where it was.

- **How new reviews go out.** The Reviews tab's settings choose one of three: check each one first, publish at once
  and hold the ones Adminium's filter flags, or publish at once with no filter. Every kitchen starts on "check each
  one first", after this update and on a new install alike, and the tab asks once whether to publish at once
  instead. A change applies to reviews sent after it.
- **What the filter found.** Under a review that waits, the Reviews tab says what Adminium's filter found in it (a web
  address, a phone number, shouting, abuse, the same words as another review): as advice while each one is checked
  first, as the reason it is held otherwise.
- **Delete a review for good**, with a reason from the same list as Hide. Only Adminium's Super Admin and Admin can;
  the tab says it can't be undone.
- **The diner is told where it went.** After sending, the review page says it is on the kitchen's site now, or that
  the kitchen checks it before it goes up, as Adminium answered.
- **Off means off.** While "Show reviews on the order page" is off, the order page reads no review and no total, and
  a review sent then stays private for good.
- **The review e-mail's stars** read in the diner's own digits ("★★ ٢/٥" in Arabic).
- **After the update,** press Connect for Forms & surveys on Studio › Apps › Online Ordering and allow public access
  when Adminium asks, so the order page shows the published reviews and totals.
- **The update asks for one thing:** the order page reads how new reviews go out.

## 0.3.10 (December 2026)

It needs **Adminium 0.3.99 or later**, as 0.3.9 did. It updates a kitchen on 0.3.9 in place and keeps every row: no
order from before the update is ever asked for a review.

- **Ask diners for a review.** The morning after a pickup (10:00), a diner who ordered online gets one e-mail asking
  how it was, with stars to tap, and one reminder four days later if no review came. A pickup taken back drops both.
  An order the kitchen made is asked only when a manager ticked that they told the diner as they made it. Every e-mail
  carries a way to say no, and checkout says it beside the diner's own box, "Don't ask me to review this order".
- **Asking starts off**, after this update and on a new install alike. A manager turns it on in the kitchen's Reviews
  tab (Review requests › "Ask diners for a review"), or in the dashboard's settings, after adding the kitchen's
  e-mail there (the e-mails and the order page name it as the way to say no).
- **Forms & surveys keeps the reviews.** It is suggested and ticked at the update; without it nothing is asked.
- **The update asks for more.** Allow it in the dashboard: the order page reads the kitchen's e-mail, its two review
  switches and its review-site link, takes the diner's box with an order, and opens the review e-mail's page; the
  `manager` role reads and answers Forms & surveys' reviews and their totals.
- **Nothing is published by itself.** A review waits in the Reviews tab until a manager publishes it, and only while
  "Show reviews on the order page" is on; a review sent while it is off stays with the kitchen. Once one is
  published, the home page shows the newest three and `/reviews` shows them all, with the average and how they were
  checked. A manager can hide one with a reason (never for its stars) and answer it.

## 0.3.9 (December 2026)

It needs **Adminium 0.3.99 or later** (0.3.8 needed 0.3.98): update Adminium first. It updates a kitchen on 0.3.8 in
place, changes no table and asks nothing new: orders, your Landing pages, the legal texts and the skin stay as they
were.

- **Change the app's words in Adminium.** Every word on the order page and the kitchen's screens, and the app's labels
  in the dashboard, can be changed in Studio › Translations, for this install or for every install on the server. A
  word you change stays changed when the app is updated.
- **The server's own languages.** A language added on the server is offered on the order page and in the kitchen, by
  its own name. Until its words are written there, the screens show them in English.
- **The legal lines stay locked.** The order button, the no-withdrawal line and the guarantee box keep the legal kit's
  wording in its eight languages. In a language added on the server they show the wording written there, else the
  English; "How your contract is made" is in English there.
- **Counting words in French and Czech.** Words that count ("3 dishes", "2 left today") now carry a form for every
  case French and Czech have, so each number reads as those languages say it.

## 0.3.8 (December 2026)

It needs **Adminium 0.3.98 or later** (0.3.7 needed 0.3.96): update Adminium first. It updates a kitchen on 0.3.7 in
place, changes no table and asks nothing new: orders, your Landing pages, the legal texts and the skin stay as they
were.

- **Dishes in the Visitors tab.** Opening a dish's sheet on the order page counts as a look at that dish, so Adminium's
  Visitors tab can show which dishes diners look at. Lists such as the menu itself are not counted.
- **The order page's screens by name.** The order page tells Adminium which screen a diner is shown (home, menu, cart,
  checkout and the rest), with a legal page and one of your Landing pages as screens of their own.
- **The visit banner and "Visit counting".** Where Adminium asks diners before counting, the order page shows its
  banner in Adminium's own words, and "Visit counting" sits beside the legal pages so a diner can change or stop it.

## 0.3.7

It needs **Adminium 0.3.96 or later** (0.3.6 needed 0.3.93): update Adminium first. It updates a kitchen on 0.3.6 in
place, changes no table and asks nothing new: orders, your Landing pages, the legal texts and the skin stay as they
were.

- **Landing pages in the site page format.** The order page asks Adminium for the pages you make with Landing pages in
  the new site page format, and draws them with the renderer Adminium draws its own pages with. A server that still
  sends the older page format is drawn as before, so your pages keep showing whichever one Adminium serves.
- **The skin contract is 1.4.** It only says the order page takes its pages in the site format (kit 1.3). A skin
  written for 1.0 to 1.3 works unchanged, and a skin's own pages may now be written in the site format too.
- A page may show any of the site format's icons, the arrows, menu, search, bag, cutlery, coffee, scissors, camera,
  music, gift, home and info among them.

## 0.3.6

It needs **Adminium 0.3.93 or later** (0.3.5 needed 0.3.89): update Adminium first. It updates a kitchen on 0.3.5 in
place, changes no table and asks nothing new: orders, the legal texts, the skin and your words stay as they were.

- **Skins that use only the published contract may be under any licence.** The licence says so now in plain words
  (AGPL section 7 permission). The files of the skins built into Online Ordering are MIT, so a copy may reuse them.
- **The Skin pane says who chose the skin.** When a skin package is worn, or was chosen by the server's admin for
  every kitchen, the pane names it and, for people who may manage add-ons, links to Studio, Skins.
- **The skin contract is 1.3.** The contract's button follows the order page's corner radius.
- **The built-in looks are listed in the skin contract** (Kitchen, Soft, Poster, Menu Board), so a copy of Online
  Ordering can be asked to wear one by name for a single visit. Nothing is stored by that.

## 0.3.5

Your legal texts kept **in Adminium**, for this kitchen, as numbered versions, and an order page you can dress: three
built-in skins, your own colours and faces, the home page's sections in your order, an announcement, your Landing
pages and customer surfaces. It needs **Adminium 0.3.89 or later** (0.3.4 needed 0.3.76): update Adminium first. It
updates a kitchen on 0.3.4 in place. This is product research, not legal advice: the legal texts are your own, and the
app writes none of them.

### Updating

1. **Update Adminium to 0.3.89 or later first**, then the app. The add-ons stay where they were (Offers & gift cards,
   Inventory, Invoices & Receipts, Holiday calendars).
2. **Update every copy of the app on one server back to back.** Adminium hands every copy the newest order page it
   holds, so a copy still on 0.3.4 is already shown this one. It keeps taking orders as it did (the kitchen's own
   look, no legal band, nothing new sent with an order), and it looks and reads as this release only once it is
   updated too.
3. **Adminium asks before it updates.** The manager role may now write this kitchen's legal texts in Studio (and no
   other kitchen's), the order page may read your look and its settings (on every customer surface, so a closed one
   can still name the kitchen) and a dish's popular mark, and an order may carry the version of the legal texts the
   diner saw. Allow them, or the update stops.
4. **There are no legal texts to import.** 0.3.4 kept none of its own (its order button's words and its fixed lines
   are Adminium's legal kit, never yours), so the update copies nothing: **Studio › Legal texts** lists the legal
   notice and the privacy notice as missing, and the terms too while your order page shows the EU's parts. The
   kitchen screen tells a manager the same. Until you publish them, the order page links none of them, and a page
   reached by its address says "Juniper Kitchen has not written this page yet." (your kitchen's name). Orders go
   through meanwhile. The business named on the texts is your kitchen's name, address and phone from Settings until
   you name it in Studio.
5. **The order page looks as it did.** The skin stays **Kitchen**, the page's own; the home page shows its sections in
   their usual order; there is no announcement; no dish is marked popular; every new setting is added empty. One
   thing is new at checkout whatever you choose: the folded "How your contract is made" above the total (and "Before
   you order, read: …" once your terms or privacy notice exist).
6. **Check your own texts.** If you edited an order confirmation e-mail (*online*, *taken by phone*, *paid by gift
   card*, *paid online*) in Adminium and it lacks one of the new legal blocks (keep this e-mail, the terms, the
   no-withdrawal line, the legal guarantee, the version and when it was accepted), Adminium adds the app's own block
   at the end of the mail it sends; your edited copy stays as you wrote it. Every e-mail's foot now names the
   business as Adminium keeps it for this kitchen.

**What the update adds.** Columns only; nothing is dropped, renamed or rewritten, and no figure moves:

- Settings: a tagline, the accent (light and dark), the skin, and your theme over it (a second accent, the page and
  surface colours, each light and dark; the heading and text faces; the corners; the home page's sections; the
  announcement, its link and its link's words; the footer's contact lines and links). All empty.
- Dishes: *Popular*, a yes or no, no on every dish already there (Point of Sale, sharing your menu, writes nothing to
  it).
- Orders: the version of the legal texts an order was placed under, when the diner accepted them, and whether the
  version was assumed. Empty on every order already there: an order placed before the update keeps no version.

### Your legal texts live in Adminium

- **You write and publish them in Studio › Legal texts**: a legal notice and a privacy notice, needed wherever the
  kitchen is, and your terms, needed only while your order page shows the EU's parts for consumers (your country is in
  the EU, or not set yet, or you sell to consumers in the EU). A published version is locked. Food prepared for a set
  time carries no right of withdrawal, so there is no withdrawal information and no "Cancel a contract" in this app.
- **Each order keeps the version** of the texts the diner saw when they pressed "Order and pay", and its confirmation
  prints that version's terms with "The legal texts that apply are version N." and when the diner accepted them, never
  a text published since. An order taken by phone takes the newest version, with no acceptance.
- **If you publish new texts while a diner is ordering**, the press within two hours still orders under the texts the
  page showed; after that nothing is ordered, the page reads the new texts and says "Our legal texts changed while
  you were ordering. Nothing is ordered yet: read them as they are now, then press “Order and pay” again."
- **The legal band** ("Legal", under the footer on every page of the order page, also under a skin) links each text
  once it is written, and each opens on its own page (`legal/legal-notice`, `legal/terms`, `legal/privacy`) with its
  headings, lists and links; "Back to checkout" when it was opened from checkout.
- **"How your contract is made"**: the steps from the menu to a confirmed order, in every language the page speaks,
  folded above the total at checkout and open on the terms page.
- **The fixed legal lines now come from Adminium's legal kit**, one source for every app: "Order and pay"
  ("Zahlungspflichtig bestellen" in German), "No right of withdrawal: food prepared for a set time" and the legal
  guarantee, in the same words as 0.3.4.
- **The kitchen screen tells a manager** which texts are still missing, in the same words as Studio; a cook is told
  nothing.

### The button that orders

- Both presses that make a duty to pay, "Order and pay" under the total and the press again after a price changed,
  are Adminium's locked contract button: the words, the face and the shape never change, the amount is never on it
  (it stands just above, in mono), and its colour follows the skin's accent, or yours. While it can't be pressed yet
  it stays reachable with Tab and says why. A large-order enquiry is not an order, and its button is unchanged.

### Skins

- **Kitchen settings › Skin**, or the Skin tab below, chooses the order page's skin: **Kitchen** (the page's own, as
  before), **Soft** (rounded, on a sage ground, the theme switch in the phone menu), **Poster** (outlines, stickers and
  big type) or **Menu Board** (Online Ordering's own: a printed menu, its specials board and the week's hours in a
  ruled table). Each redraws the header, footer, home page and dish cards, reads in light and dark, on a phone and in
  Arabic, and is held to AA. Checkout, the cart, an order's page and the other pages that price or order take the
  skin's colours and faces only. The fonts ship with their OFL texts.
- **A dish marked popular**: Dishes › *Popular*. Poster puts a "Popular" sticker on it (still under reduced
  motion); the other skins draw nothing for it.
- **The gift card balance** stays linked from the footer's Order column only, while gift cards are on, in every skin;
  never from the header.
- **Your name and accent.** Settings take a tagline under the name and an accent colour, light and dark. Left empty,
  the page shows its own red.

### The Skin tab

On the kitchen screen, **Skin** beside Hours (and in Adminium's sidebar, offered only to people who may change the
settings: the manager; a cook who opens its address is told "The skin is a manager's to set."): what diners see of
the order page, set without a build of your own. Nothing changes for diners until you press **Make it live** ("Live.
Diners see it now."); **Preview** opens the order page in a new tab with your unsaved changes, marked "Preview: not
live", with Make it live there too.

- **The skin**: Kitchen, Soft, Poster or Menu Board, each thumbnail drawn in your colours, faces and corners.
- **The tagline**: one short line under the kitchen's name, in the header and the footer.
- **Colours**: the accent, a second accent, the page background and the surface, each a light value and an optional
  dark one. A colour that would make text hard to read is shown as a nearby one that keeps it readable, and the tab
  says so.
- **Faces and corners**: headings and text from the chosen skin's own faces, Manrope or the device's own; square,
  slightly rounded or round corners.
- **Home page sections**: the welcome, today and pick-up, featured dishes, the menu's sections, the opening hours and
  finding us, in your order, each shown or hidden. While the kitchen is closed only the welcome, the hours and finding
  us show. Hidden hours or finding us also leave the header, the phone menu and the footer.
- **Announcement**: one line above the header on every page, with an optional link to the menu, Order again, Large
  orders, the hours, Find us, or an https: or mailto: address.
- **Footer**: your own contact lines (shown in place of the "©" line) and links to your pages on Instagram, Facebook,
  Pinterest, LinkedIn or Mastodon (https: only).

A field that can't be saved keeps **Make it live** off, and the bar names it. Preview opens the page at its own
address with a one-time number after `#`, never in the address a server sees. A copy of the app not yet updated says
"Update Online Ordering to choose a skin and its colours here".

### Your own skin package

Attached to Online Ordering in Studio › Apps, a package is worn in place of the built-in skin, for that copy of the
app only. One that does not fit the page or breaks a rule (a remote picture, a script, hidden controls, text that can't
be read) is not worn: the page keeps its own look, and Studio says why. `?skin=off` on the page's address shows it
without the package. Your colours and corners still apply over a package, held to its own colours; its faces stay. On
every page that prices or orders (checkout, the cart, an order's page, Find your order, your orders, large orders, the
gift card balance, the legal pages) a package draws only the header and footer; the order button, the total, the legal
band and the lines above the button are always the page's own, as are a dish's sheet and the cart drawer.
`skins/fernlight/` is an example package.

### Landing pages and customer surfaces

- **Your Landing pages inside the order page.** With the Landing pages add-on attached to Online Ordering and switched
  on, each live page shows at `/pages/<its address>` inside the page's header and footer, in the skin it wears, and the
  header, the phone menu and the footer name them (in the order Adminium lists them). A draft, a page switched off and
  an address nobody made show the page's own "That page isn't on the menu.". Without the add-on nothing changes.
- **Customer surfaces** (set on the app's page in Studio): the order page on its own domain, for everyone, for diners
  who sign in, for the diners you invite, or switched off. Switched off: "This page is closed", with the legal pages
  still open. For diners who sign in: "Juniper Kitchen keeps this page for its diners. Sign in with your email to see
  it." above the page's own sign-in. Someone signed in whom you have not invited reads "This page is for invited
  diners", who is signed in, "Call Juniper Kitchen" (when the kitchen has a phone) and "Sign in with another address".
  Behind any of these the header names none of your places, the footer drops its Order and kitchen columns, and the
  announcement and your Landing pages are gone; the cart, the theme, the language and the legal band stay. A sign-in
  link for another of your surfaces, opened here, goes to that surface. A surface whose key was taken back shows only
  that the page is closed. The kitchen's public settings are now readable on every surface, nothing else.

### Easier to read and to use

- Every field, pick-up time, chip, stepper, radio and icon button on the order page has an edge that reads at 3:1, in
  light and dark.
- The page's theme, language and your accent are set before it first paints.
- The kitchen screen's tabs sit in one main landmark for screen readers.

### Fixed

- **Two copies of the app on the dashboard's host no longer share a diner's theme and language, or the kitchen
  screen's sound switch.** At `/apps/ordering/<name>/…` each copy keeps its own, as it already kept its own cart and
  last order. The page at its bare address or on its own domain keeps what people had.

### For skin authors

The order page's skin contract is **1.2** (`public/skin-contract.json`; packages written for 1.0 and 1.1 keep
working). Slots: `header`, `footer` (with the week's `hours`, the legal links read-only from 1.1, and the optional
`lines` and `social` from 1.2), `home.hero`, `home.strip`, `home.featured` (it must place the `vat` host),
`home.categories`, `home.hours`, `home.findus`, `dish.card` (a dish: its name, price, words, tags, picture, what is
left, sold out, and `popular`) and `announcement` (1.2: `text`, and `link` with `label` and a checked `to`). Free pages:
home, menu, not found and your pages (`page`, links to them are `page:<address>` routes); every other page, the legal
pages (1.1) and the gate (1.2) included, is a rules page, where a package draws only the header and footer. A dish's
or a section's own colour is not given to a skin.

### Known limits

- The kitchen's logo can't be set yet: Adminium serves at most four pictures on the settings, and the four photos take
  them. The header and footer draw a logo once one is served.
- The demo's sample legal texts are English in every language, and say they are samples.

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
