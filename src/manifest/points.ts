/**
 * What this app decided for everybody and a lawyer or a tax adviser should look at in the kitchen's own country.
 * Adminium lists them for the owner under "Points to check"; nothing waits for a mark. A changed text or choice raises
 * the point's `rev`, which opens it again for whoever marked it.
 */
import { l } from "./labels.ts";

type Ask = "lawyer" | "tax";
const point = (key: string, ask: Ask, where: string[], title: string, does: string, why: string, choice: string, countries?: string[]) => ({
  key, rev: 1, ask, ...(countries === undefined ? {} : { countries }), where, title: l(title), does: l(does), why: l(why), choice: l(choice),
});

export const POINTS = {
  repository: "https://github.com/Adminiumjs/online-ordering",
  country: { table: "settings", column: "home_country" },
  list: [
    point("no-withdrawal", "lawyer", ["legal:terms", "email:ordering-order-confirmation"], "No right of withdrawal for food", "The order page and the confirmation say that food made for a set time has no 14-day right of withdrawal.", "The exception is EU law, but its wording differs by country, and packed goods that keep may not fall under it.", "The sentence stands above the button on every order.", ["EU"]),
    point("legal-guarantee", "lawyer", ["legal:terms"], "The box about the legal guarantee", "Above the order button stands a short box about the legal guarantee, in our own words.", "Since September 2026 the EU has a fixed notice for shops that sell goods. Whether a takeaway meal needs it is not clear.", "The box is shown to be safe. The official picture is not used.", ["EU"]),
    point("one-tax-rate", "tax", ["setting:settings.tax_rate", "setting:settings.tax_mode"], "One tax rate for every dish", "Every dish on an order carries the one rate from the settings, on the receipt and in the books too.", "In many countries food and drinks, or eating in and taking away, have different rates.", "One rate for the whole menu. Dishes with another rate don't belong on this order page."),
    point("counter-money", "tax", ["email:ordering-order-receipt"], "Money taken at the counter", "The kitchen notes what was paid in cash or by card at the counter. The app is no certified till and signs nothing.", "Some countries ask for a certified till or a signed receipt for every sale.", "Where yours does, ring the sale up in your own till as well."),
    point("not-collected", "lawyer", ["email:ordering-card-money-kept"], "Orders nobody collected", "What was paid online or by gift card stays with you until a person gives it back.", "Whether you may keep all of it depends on your terms and your country.", "Nothing goes back by itself, because the food was made."),
    point("kept-money", "tax", ["email:ordering-card-money-kept"], "Tax on money you keep", "In the books, money kept from an order nobody collected counts as a sale with its tax.", "In some countries such money is damages and carries no tax.", "Booked with the tax of the order, so that no tax is missing."),
    point("review-mails", "lawyer", ["setting:settings.reviews_on", "words:customer:co.reviews.line", "email:ordering-review-request"], "Mails that ask for a review", "Once switched on, a diner gets one mail that asks for a review and one reminder, unless they said no at checkout.", "In some countries such a mail is advertising and needs a yes beforehand.", "Off until you switch it on. The checkout says it and offers a no."),
    point("newsletter-tick", "lawyer", ["words:customer:co.optIn", "words:customer:co.optIn.note"], "The tick for news by mail", "One tick at checkout is enough. No second mail asks the diner to confirm it.", "Courts in some countries want proof that the address belongs to the person, which a second mail gives.", "One tick, kept with its wording and the time. Every mail has a link to stop them.", ["DE", "AT"]),
    point("allergens", "lawyer", ["words:customer:sheet.contains", "words:customer:sheet.noteHint"], "Allergens on the menu", "A dish shows the allergens you typed. One without any shows nothing, and nobody is warned that it is missing.", "In the EU and other countries a buyer must be able to read the allergens before ordering.", "What a dish contains is yours to say. Go through the menu once before you open."),
    point("keeping", "lawyer", ["legal:privacy"], "How long orders are kept", "Orders, payments and refunds stay with the name on them, also when a diner asks to be forgotten. The diner's account is emptied.", "Tax law wants sales kept for years, and privacy law wants personal data gone as soon as possible. The periods differ by country.", "Kept, because they are records of a sale. Say in your privacy notice how long."),
    point("delivery-fee-tax", "tax", ["setting:settings.tax_on_fee"], "Tax on the delivery fee", "The delivery fee carries the same tax rate as the food. Where tax is added on top, you can switch the tax on the fee off.", "In many countries delivery follows the rate of what is delivered, in some it has a rate of its own or none.", "Taxed at the order's rate, in a line of its own in the books."),
    point("delivery-address", "lawyer", ["legal:privacy"], "How long a delivery address is kept", "The address on an order is emptied 30 days after the order is over. You set another number in Adminium, under Record keeping. The sale itself stays. Deliveries keeps its own note of the stop, with the address, for 400 days.", "Privacy law wants an address gone once nobody needs it. A dispute about a delivery may need it for a while.", "30 days, and at once when a diner asks to be forgotten. Say the number in your privacy notice."),
    point("not-delivered", "lawyer", ["email:ordering-delivery-not-delivered"], "Food that could not be handed over", "When nobody opens or the food is refused at the door, you close the order as not delivered. What was paid, the delivery fee too, stays with you until a person gives it back.", "Whether you may keep all of it depends on your terms, on whose fault it was and on your country.", "Nothing goes back by itself. You decide for each order, up to what was paid."),
  ],
};
