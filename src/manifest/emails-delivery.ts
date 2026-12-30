/**
 * The emails about an order that is brought to the door, in the languages the
 * app ships: its confirmation, that it was called off, that it could not be
 * brought, and its receipt.
 *
 * That the driver has set off, that the food was handed over and that nobody
 * was there are Deliveries' own emails, with the page it keeps of each stop:
 * the kitchen says none of them a second time.
 *
 * `{{…}}` are the outbox's variables, the same in every language. Drafts
 * until a native speaker has read them (`translations/status/<tag>.json`).
 */
import type { Tag } from "./labels.ts";

/** The outbox's kinds for an order that is brought. */
export const DELIVERY_KINDS = ["delivery-confirmation", "delivery-confirmation-phone", "delivery-cancelled", "delivery-not-delivered", "delivery-receipt"] as const;
export type DeliveryKind = (typeof DELIVERY_KINDS)[number];

interface DeliveryWords {
  /** The fee's row, what is left for the door, and where it goes. */
  fee: string;
  toPay: string;
  to: string;
  confirmName: string;
  confirmPhoneName: string;
  confirmPreheader: string;
  confirmBody: string;
  phoneBody: string;
  cancelledName: string;
  notName: string;
  notSubject: string;
  notPreheader: string;
  notBody: string;
  notMoney: string;
  receiptName: string;
  receiptHeading: string;
}

/** No email prints a personal column, so the street stays out: the order's page shows it to whoever ordered. */
const AREA = "{{order.area_name}}";

export const DELIVERY_WORDS: Record<Tag, DeliveryWords> = {
  "en-US": {
    fee: "Delivery fee",
    toPay: "To pay at the door",
    to: `We bring it to the address you gave us (${AREA}).`,
    confirmName: "Order confirmation (delivery)",
    confirmPhoneName: "Order confirmation (delivery, by phone)",
    confirmPreheader: "At your door {{order.deliver_at.relative_day}} at about {{order.deliver_at.time}}",
    confirmBody: "We've got your order #{{order.number}}. It should be at your door {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, at about {{order.deliver_at.time}}.",
    phoneBody: "Here is the order you placed by phone: #{{order.number}}. It should be at your door {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, at about {{order.deliver_at.time}}.",
    cancelledName: "Cancelled (delivery)",
    notName: "Not delivered",
    notSubject: "We couldn't deliver #{{order.number}}",
    notPreheader: "Call us and we'll sort it out",
    notBody: "We couldn't hand over your order #{{order.number}}, and it isn't coming again.",
    notMoney: "If you've already paid for it, call us on {{practice.phone}} and we'll sort that out with you.",
    receiptName: "Receipt (delivery)",
    receiptHeading: "Thanks for your order #{{order.number}}.",
  },
  "de-DE": {
    fee: "Liefergebühr",
    toPay: "An der Tür zu zahlen",
    to: `Wir bringen sie zu der Adresse, die du uns genannt hast (${AREA}).`,
    confirmName: "Bestellbestätigung (Lieferung)",
    confirmPhoneName: "Bestellbestätigung (Lieferung, Telefon)",
    confirmPreheader: "{{order.deliver_at.relative_day}} gegen {{order.deliver_at.time}} an deiner Tür",
    confirmBody: "Wir haben deine Bestellung #{{order.number}}. Sie sollte {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, gegen {{order.deliver_at.time}} bei dir sein.",
    phoneBody: "Hier ist deine telefonische Bestellung: #{{order.number}}. Sie sollte {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, gegen {{order.deliver_at.time}} bei dir sein.",
    cancelledName: "Storniert (Lieferung)",
    notName: "Nicht zugestellt",
    notSubject: "Wir konnten #{{order.number}} nicht zustellen",
    notPreheader: "Ruf uns an, dann klären wir das",
    notBody: "Wir konnten deine Bestellung #{{order.number}} nicht übergeben, und sie kommt nicht noch einmal.",
    notMoney: "Wenn du sie schon bezahlt hast, ruf uns unter {{practice.phone}} an, dann klären wir das mit dir.",
    receiptName: "Beleg (Lieferung)",
    receiptHeading: "Danke für deine Bestellung #{{order.number}}.",
  },
  "fr-FR": {
    fee: "Frais de livraison",
    toPay: "À payer à la porte",
    to: `Nous l’apportons à l’adresse que vous nous avez donnée (${AREA}).`,
    confirmName: "Confirmation de commande (livraison)",
    confirmPhoneName: "Confirmation de commande (livraison, téléphone)",
    confirmPreheader: "À votre porte {{order.deliver_at.relative_day}} vers {{order.deliver_at.time}}",
    confirmBody: "Nous avons votre commande #{{order.number}}. Elle devrait être à votre porte {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, vers {{order.deliver_at.time}}.",
    phoneBody: "Voici la commande passée par téléphone : #{{order.number}}. Elle devrait être à votre porte {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, vers {{order.deliver_at.time}}.",
    cancelledName: "Annulée (livraison)",
    notName: "Non livrée",
    notSubject: "Nous n’avons pas pu livrer #{{order.number}}",
    notPreheader: "Appelez-nous et nous réglerons cela",
    notBody: "Nous n’avons pas pu remettre votre commande #{{order.number}}, et elle ne sera pas représentée.",
    notMoney: "Si vous l’avez déjà payée, appelez-nous au {{practice.phone}} et nous réglerons cela avec vous.",
    receiptName: "Reçu (livraison)",
    receiptHeading: "Merci pour votre commande #{{order.number}}.",
  },
  "da-DK": {
    fee: "Leveringsgebyr",
    toPay: "At betale ved døren",
    to: `Vi bringer den til den adresse, du har givet os (${AREA}).`,
    confirmName: "Ordrebekræftelse (levering)",
    confirmPhoneName: "Ordrebekræftelse (levering, telefon)",
    confirmPreheader: "Ved din dør {{order.deliver_at.relative_day}} omkring kl. {{order.deliver_at.time}}",
    confirmBody: "Vi har din bestilling #{{order.number}}. Den er efter planen ved din dør {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, omkring kl. {{order.deliver_at.time}}.",
    phoneBody: "Her er den bestilling, du afgav pr. telefon: #{{order.number}}. Den er efter planen ved din dør {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, omkring kl. {{order.deliver_at.time}}.",
    cancelledName: "Annulleret (levering)",
    notName: "Ikke leveret",
    notSubject: "Vi kunne ikke levere #{{order.number}}",
    notPreheader: "Ring til os, så finder vi en løsning",
    notBody: "Vi kunne ikke aflevere din bestilling #{{order.number}}, og den kommer ikke igen.",
    notMoney: "Har du allerede betalt for den, så ring til os på {{practice.phone}}, så finder vi en løsning.",
    receiptName: "Kvittering (levering)",
    receiptHeading: "Tak for din bestilling #{{order.number}}.",
  },
  "cs-CZ": {
    fee: "Poplatek za doručení",
    toPay: "K zaplacení u dveří",
    to: `Přivezeme ji na adresu, kterou jste nám dali (${AREA}).`,
    confirmName: "Potvrzení objednávky (doručení)",
    confirmPhoneName: "Potvrzení objednávky (doručení, telefon)",
    confirmPreheader: "U vašich dveří {{order.deliver_at.relative_day}} kolem {{order.deliver_at.time}}",
    confirmBody: "Vaši objednávku #{{order.number}} máme. U vašich dveří by měla být {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, kolem {{order.deliver_at.time}}.",
    phoneBody: "Tady je vaše telefonická objednávka #{{order.number}}. U vašich dveří by měla být {{order.deliver_at.relative_day}}, {{order.deliver_at.day_month}}, kolem {{order.deliver_at.time}}.",
    cancelledName: "Zrušeno (doručení)",
    notName: "Nedoručeno",
    notSubject: "Objednávku #{{order.number}} se nepodařilo doručit",
    notPreheader: "Zavolejte nám a vyřešíme to",
    notBody: "Vaši objednávku #{{order.number}} se nám nepodařilo předat a znovu ji už nepřivezeme.",
    notMoney: "Pokud jste ji už zaplatili, zavolejte nám na {{practice.phone}} a vyřešíme to s vámi.",
    receiptName: "Účtenka (doručení)",
    receiptHeading: "Děkujeme za objednávku #{{order.number}}.",
  },
  "ar-EG": {
    fee: "رسوم التوصيل",
    toPay: "المطلوب دفعه عند الباب",
    to: `نوصله إلى العنوان الذي أعطيتنا إياه (${AREA}).`,
    confirmName: "تأكيد الطلب (توصيل)",
    confirmPhoneName: "تأكيد الطلب (توصيل، بالهاتف)",
    confirmPreheader: "عند بابك {{order.deliver_at.relative_day}} حوالي الساعة {{order.deliver_at.time}}",
    confirmBody: "وصلنا طلبك #{{order.number}}. من المتوقع أن يكون عند بابك {{order.deliver_at.relative_day}}، {{order.deliver_at.day_month}}، حوالي الساعة {{order.deliver_at.time}}.",
    phoneBody: "هذا هو الطلب الذي قدّمته هاتفيًا: #{{order.number}}. من المتوقع أن يكون عند بابك {{order.deliver_at.relative_day}}، {{order.deliver_at.day_month}}، حوالي الساعة {{order.deliver_at.time}}.",
    cancelledName: "أُلغي (توصيل)",
    notName: "لم يُسلَّم",
    notSubject: "لم نتمكن من توصيل #{{order.number}}",
    notPreheader: "اتصل بنا وسنجد حلًا",
    notBody: "لم نتمكن من تسليمك الطلب #{{order.number}}، ولن نحضره مرة أخرى.",
    notMoney: "إن كنت قد دفعت ثمنه، فاتصل بنا على {{practice.phone}} وسنسوّي الأمر معك.",
    receiptName: "الإيصال (توصيل)",
    receiptHeading: "شكرًا على طلبك #{{order.number}}.",
  },
  "zh-CN": {
    fee: "配送费",
    toPay: "送达时支付",
    to: `送到你留下的地址（${AREA}）。`,
    confirmName: "订单确认（配送）",
    confirmPhoneName: "订单确认（配送，电话）",
    confirmPreheader: "{{order.deliver_at.relative_day}} {{order.deliver_at.time}} 左右送到",
    confirmBody: "已收到你的订单 #{{order.number}}。预计 {{order.deliver_at.relative_day}}，{{order.deliver_at.day_month}} {{order.deliver_at.time}} 左右送到。",
    phoneBody: "这是你电话下的订单：#{{order.number}}。预计 {{order.deliver_at.relative_day}}，{{order.deliver_at.day_month}} {{order.deliver_at.time}} 左右送到。",
    cancelledName: "已取消（配送）",
    notName: "未送达",
    notSubject: "订单 #{{order.number}} 未能送达",
    notPreheader: "请致电我们，我们来处理",
    notBody: "我们未能将订单 #{{order.number}} 交给你，也不会再次配送。",
    notMoney: "如果你已经付款，请致电 {{practice.phone}}，我们会和你一起处理。",
    receiptName: "收据（配送）",
    receiptHeading: "感谢你的订单 #{{order.number}}。",
  },
  "zh-TW": {
    fee: "外送費",
    toPay: "送達時付款",
    to: `送到你留下的地址（${AREA}）。`,
    confirmName: "訂單確認（外送）",
    confirmPhoneName: "訂單確認（外送，電話）",
    confirmPreheader: "{{order.deliver_at.relative_day}} {{order.deliver_at.time}} 左右送到",
    confirmBody: "已收到你的訂單 #{{order.number}}。預計 {{order.deliver_at.relative_day}}，{{order.deliver_at.day_month}} {{order.deliver_at.time}} 左右送到。",
    phoneBody: "這是你電話下的訂單：#{{order.number}}。預計 {{order.deliver_at.relative_day}}，{{order.deliver_at.day_month}} {{order.deliver_at.time}} 左右送到。",
    cancelledName: "已取消（外送）",
    notName: "未送達",
    notSubject: "訂單 #{{order.number}} 未能送達",
    notPreheader: "請致電我們，我們來處理",
    notBody: "我們未能將訂單 #{{order.number}} 交給你，也不會再次外送。",
    notMoney: "如果你已經付款，請致電 {{practice.phone}}，我們會和你一起處理。",
    receiptName: "收據（外送）",
    receiptHeading: "感謝你的訂單 #{{order.number}}。",
  },
};
