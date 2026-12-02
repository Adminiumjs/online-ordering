/**
 * The legal lines the app carries itself, in the eight languages
 * it ships: the order button's words, the line that says a takeaway order has
 * no right of withdrawal, the legal-guarantee box above the button, and the
 * rule that says whether the kitchen's EU consumer parts show. They are copied
 * word for word from `@adminiumjs/legal-kit` (its `BUTTON_WORDS.order`,
 * `NO_WITHDRAWAL.foodForSetTime`, `GUARANTEE` and `euOnFormula`), so the later
 * move to the kit is one import. Product research, not legal advice.
 *
 *   - The button (BGB 312j(3)): every press that makes a diner owe money,
 *     paid now, at pickup or by a gift card, reads these words, never the
 *     amount (the amount stands above the button). The words never switch off.
 *   - No right of withdrawal (BGB 312g(2) nos. 2 and 9): food is prepared
 *     for the pickup time the diner chose, and spoils. The line says there is
 *     no right of withdrawal, never that an order "can't be returned".
 *   - The legal guarantee (EGBGB Art. 246a s. 1(1) no. 11): a takeaway meal is
 *     goods, so the box is shown above the button while the EU parts are on
 *     (whether a meal needs it is unsure; it is cheap to show). Since 27
 *     September 2026 the EU's harmonised notice (Implementing Regulation (EU)
 *     2025/1960, Annex I) is a fixed graphic per language; these words stand
 *     in its place until a person checks them against it.
 *
 * Shared by the order page and the confirmation e-mails, so the two never
 * disagree. Drafts until a native speaker has read them.
 */
import type { Tag } from "../manifest/labels.ts";

/** The order button's words: "Order and pay", "Zahlungspflichtig bestellen". Never with the amount in them. */
export const ORDER_BUTTON: Record<Tag, string> = {
  "en-US": "Order and pay",
  "de-DE": "Zahlungspflichtig bestellen",
  "fr-FR": "Commande avec obligation de paiement",
  "da-DK": "Ordre med betalingsforpligtelse",
  "cs-CZ": "Objednávka zavazující k platbě",
  "ar-EG": "اطلب مع الالتزام بالدفع",
  "zh-CN": "下单并付款",
  "zh-TW": "下單並付款",
};

/**
 * The locked line for food prepared for a set time (BGB 312g(2) nos. 2 and 9; Directive 2011/83/EU Art. 16(d) and
 * (l)). Shown while the EU parts are on: above the order button and in the order confirmations.
 */
export const NO_WITHDRAWAL: Record<Tag, string> = {
  "en-US": "No right of withdrawal: food prepared for a set time",
  "de-DE": "Kein Widerrufsrecht: Speisen, die für einen festen Zeitpunkt zubereitet werden",
  "fr-FR": "Pas de droit de rétractation : des plats préparés pour une heure fixée",
  "da-DK": "Ingen fortrydelsesret: mad tilberedt til et fast tidspunkt",
  "cs-CZ": "Od smlouvy nelze odstoupit: jídlo připravené na pevně daný čas",
  "ar-EG": "لا يوجد حق في الانسحاب: طعام يُحضَّر لموعد محدد",
  "zh-CN": "不享有撤销权：为指定时间制作的餐食",
  "zh-TW": "不享有撤銷權：為指定時間製作的餐點",
};

/** The legal-guarantee box above the order button (EU only). */
export interface Guarantee {
  title: string;
  paras: [string, string];
  /** Set where the language is not an official EU one: the box's label that says it is a translation. */
  translation: string | null;
}

export const GUARANTEE: Record<Tag, Guarantee> = {
  "en-US": {
    title: "Legal guarantee",
    paras: [
      "If an item is faulty, or isn't what we described, the law gives you at least two years from delivery to have it put right. That is the legal guarantee, and it costs you nothing.",
      "You can ask for a repair or a replacement first. If neither works, you can have a price reduction or your money back. Any promise of our own comes on top of this and never replaces it.",
    ],
    translation: null,
  },
  "de-DE": {
    title: "Gesetzliche Gewährleistung",
    paras: [
      "Ist ein Artikel mangelhaft oder nicht so, wie wir ihn beschrieben haben, haben Sie nach dem Gesetz mindestens zwei Jahre ab Lieferung das Recht, dass er in Ordnung gebracht wird. Das ist die gesetzliche Gewährleistung, und sie kostet Sie nichts.",
      "Sie können zuerst eine Reparatur oder einen Ersatz verlangen. Gelingt beides nicht, können Sie den Preis mindern oder Ihr Geld zurückverlangen. Ein eigenes Versprechen von uns kommt hinzu und ersetzt dies nie.",
    ],
    translation: null,
  },
  "fr-FR": {
    title: "Garantie légale de conformité",
    paras: [
      "Si un article est défectueux ou ne correspond pas à notre description, la loi vous donne au moins deux ans à compter de la livraison pour le faire mettre en conformité. C'est la garantie légale, et elle ne vous coûte rien.",
      "Vous pouvez d'abord demander une réparation ou un remplacement. Si aucun des deux n'est possible, vous pouvez obtenir une réduction du prix ou être remboursé. Tout engagement de notre part s'y ajoute et ne la remplace jamais.",
    ],
    translation: null,
  },
  "da-DK": {
    title: "Lovpligtig reklamationsret",
    paras: [
      "Hvis en vare er mangelfuld eller ikke er, som vi beskrev den, giver loven dig mindst to år fra levering til at få det udbedret. Det er den lovpligtige reklamationsret, og den koster dig intet.",
      "Du kan først bede om reparation eller ombytning. Hvis ingen af delene lykkes, kan du få afslag i prisen eller pengene tilbage. Et løfte fra os selv kommer oven i dette og erstatter det aldrig.",
    ],
    translation: null,
  },
  "cs-CZ": {
    title: "Zákonná záruka",
    paras: [
      "Pokud je zboží vadné nebo neodpovídá našemu popisu, máte ze zákona nejméně dva roky od dodání na to, aby bylo dáno do pořádku. To je zákonná záruka a nic vás nestojí.",
      "Nejprve můžete žádat opravu nebo výměnu. Pokud se nepodaří ani jedno, máte nárok na slevu z ceny nebo vrácení peněz. Jakýkoli náš vlastní slib platí navíc a nikdy ji nenahrazuje.",
    ],
    translation: null,
  },
  "ar-EG": {
    title: "الضمان القانوني",
    paras: [
      "إذا كانت السلعة معيبة أو لا تطابق ما وصفناه، يمنحك القانون عامين على الأقل من تاريخ التسليم لإصلاح ذلك. هذا هو الضمان القانوني، ولا يكلفك شيئًا.",
      "يمكنك أن تطلب الإصلاح أو الاستبدال أولًا. وإذا تعذّر الأمران، يحق لك تخفيض السعر أو استرداد مالك. وأي وعد منا يأتي إضافةً إلى ذلك ولا يحل محله أبدًا.",
    ],
    translation: "ترجمة للاطلاع فقط",
  },
  "zh-CN": {
    title: "法定保证",
    paras: [
      "如果商品有缺陷，或与我们的描述不符，法律给您自交货起至少两年的时间要求修正。这就是法定保证，您无需为此支付任何费用。",
      "您可以先要求维修或更换。如果两者都不可行，您可以要求降价或退款。我们自己的任何承诺都在此之外，绝不取代它。",
    ],
    translation: "译文，仅供参考",
  },
  "zh-TW": {
    title: "法定保固",
    paras: [
      "如果商品有瑕疵，或與我們的描述不符，法律給您自交貨起至少兩年的時間要求修正。這就是法定保固，您無須為此支付任何費用。",
      "您可以先要求維修或更換。如果兩者都不可行，您可以要求降價或退款。我們自己的任何承諾都在此之外，絕不取代它。",
    ],
    translation: "譯文，僅供參考",
  },
};

/** The EU's member states (ISO 3166-1 alpha-2): a kitchen in one of them shows its EU parts unless it says not. */
export const EU_COUNTRIES = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"] as const;

/**
 * The `eu_on` formula: 1 while the EU parts show, empty (`div` by zero is empty) while they do not. On while the owner
 * says yes ("Sells to consumers in the EU", `sells_eu`), or said nothing and the kitchen's country (`home_country`, kept
 * as an upper-case code) is in the EU or not set yet: a kitchen that has not said where it is gets the EU parts, and
 * the kitchen screen asks for the country.
 */
export function euOnFormula(): Record<string, unknown> {
  const chunks: string[][] = [];
  for (let i = 0; i < EU_COUNTRIES.length; i += 8) chunks.push(EU_COUNTRIES.slice(i, i + 8));
  const inTheEu = { or: chunks.map((chunk) => ({ or: chunk.map((code) => ({ eq: ["home_country", code] })) })) };
  const yes = { or: [{ eq: ["sells_eu", true] }, { and: [{ isNull: "sells_eu" }, { or: [{ isNull: "home_country" }, inTheEu] }] }] };
  return { if: [yes, 1, { div: [0, 0] }] };
}

/** The same rule as `euOnFormula`, for a test: whether the EU parts show. */
export function euOn(sellsEu: boolean | null | undefined, country: string | null | undefined): boolean {
  if (sellsEu === true) return true;
  if (sellsEu === false) return false;
  if (country === null || country === undefined || country.trim() === "") return true;
  return (EU_COUNTRIES as readonly string[]).includes(country.trim().toUpperCase());
}
