/**
 * Area bundle: **surface** — the order page as one of the kitchen's places on
 * the web. One of the kitchen's own pages at `/pages/<address>` while it is
 * read (`page.*`), and the customer surface's gate (`gate.*`). The diner's
 * register, as the rest of the order page (`du` in German, `vous` in French,
 * plural `vy` in Czech).
 *
 * `en-US` is the source of truth. The other seven are drafts until a native
 * speaker has read them (`../review-status.json`).
 */
const EN = {
  "page.loading": "Loading the page",
  "gate.closed.title": "This page is closed",
  "gate.closed.line": "{kitchen} isn't taking orders here just now. The legal pages below are still open.",
  "gate.closed.alone": "There is nothing to show here just now. Please try again later.",
  "gate.member.title": "This page is for invited diners",
  "gate.member.line": "You're signed in as {email}, which isn't on {kitchen}'s list.",
  "gate.member.call": "Call {kitchen}",
  "gate.member.other": "Sign in with another address",
  "gate.signin.why": "{kitchen} keeps this page for its diners. Sign in with your email to see it.",
};

export const surface = {
  "en-US": EN,
  "de-DE": {
    "page.loading": "Die Seite wird geladen",
    "gate.closed.title": "Diese Seite ist geschlossen",
    "gate.closed.line": "{kitchen} nimmt hier gerade keine Bestellungen an. Die rechtlichen Seiten unten sind weiter erreichbar.",
    "gate.closed.alone": "Hier gibt es gerade nichts zu sehen. Bitte versuch es später noch einmal.",
    "gate.member.title": "Diese Seite ist für eingeladene Gäste",
    "gate.member.line": "Du bist als {email} angemeldet. Diese Adresse steht nicht auf der Liste von {kitchen}.",
    "gate.member.call": "{kitchen} anrufen",
    "gate.member.other": "Mit einer anderen Adresse anmelden",
    "gate.signin.why": "{kitchen} hält diese Seite für die eigenen Gäste bereit. Melde dich mit deiner E-Mail an, um sie zu sehen.",
  },
  "fr-FR": {
    "page.loading": "Chargement de la page",
    "gate.closed.title": "Cette page est fermée",
    "gate.closed.line": "{kitchen} ne prend pas de commandes ici pour le moment. Les pages légales ci-dessous restent ouvertes.",
    "gate.closed.alone": "Il n’y a rien à voir ici pour le moment. Veuillez réessayer plus tard.",
    "gate.member.title": "Cette page est réservée aux clients invités",
    "gate.member.line": "Vous êtes connecté avec {email}, qui ne figure pas sur la liste de {kitchen}.",
    "gate.member.call": "Appeler {kitchen}",
    "gate.member.other": "Se connecter avec une autre adresse",
    "gate.signin.why": "{kitchen} réserve cette page à ses clients. Connectez-vous avec votre e-mail pour la voir.",
  },
  "da-DK": {
    "page.loading": "Siden indlæses",
    "gate.closed.title": "Denne side er lukket",
    "gate.closed.line": "{kitchen} tager ikke imod bestillinger her lige nu. De juridiske sider nedenfor er stadig åbne.",
    "gate.closed.alone": "Der er intet at se her lige nu. Prøv igen senere.",
    "gate.member.title": "Denne side er for inviterede gæster",
    "gate.member.line": "Du er logget ind som {email}, som ikke står på {kitchen}s liste.",
    "gate.member.call": "Ring til {kitchen}",
    "gate.member.other": "Log ind med en anden adresse",
    "gate.signin.why": "{kitchen} holder denne side for sine gæster. Log ind med din e-mail for at se den.",
  },
  "cs-CZ": {
    "page.loading": "Načítá se stránka",
    "gate.closed.title": "Tato stránka je zavřená",
    "gate.closed.line": "{kitchen} tu teď nepřijímá objednávky. Právní stránky níže jsou dál otevřené.",
    "gate.closed.alone": "Teď tu není nic k zobrazení. Zkuste to prosím později.",
    "gate.member.title": "Tato stránka je pro pozvané hosty",
    "gate.member.line": "Jste přihlášeni jako {email} a tato adresa není na seznamu {kitchen}.",
    "gate.member.call": "Zavolat {kitchen}",
    "gate.member.other": "Přihlásit se jinou adresou",
    "gate.signin.why": "{kitchen} má tuto stránku pro své hosty. Přihlaste se svým e-mailem, abyste ji viděli.",
  },
  "ar-EG": {
    "page.loading": "جارٍ تحميل الصفحة",
    "gate.closed.title": "هذه الصفحة مغلقة",
    "gate.closed.line": "لا يستقبل {kitchen} طلبات هنا الآن. الصفحات القانونية أدناه لا تزال متاحة.",
    "gate.closed.alone": "لا يوجد ما يُعرض هنا الآن. يُرجى المحاولة لاحقًا.",
    "gate.member.title": "هذه الصفحة للضيوف المدعوين",
    "gate.member.line": "أنت مسجّل الدخول باسم {email}، وهذا العنوان ليس ضمن قائمة {kitchen}.",
    "gate.member.call": "اتصل بـ{kitchen}",
    "gate.member.other": "سجّل الدخول بعنوان آخر",
    "gate.signin.why": "يخصص {kitchen} هذه الصفحة لضيوفه. سجّل الدخول ببريدك الإلكتروني لرؤيتها.",
  },
  "zh-CN": {
    "page.loading": "正在加载页面",
    "gate.closed.title": "此页面已关闭",
    "gate.closed.line": "{kitchen} 目前不在这里接受订单。下方的法律页面仍可打开。",
    "gate.closed.alone": "这里暂时没有可显示的内容。请稍后再试。",
    "gate.member.title": "此页面仅供受邀顾客使用",
    "gate.member.line": "你以 {email} 登录，该地址不在 {kitchen} 的名单上。",
    "gate.member.call": "致电 {kitchen}",
    "gate.member.other": "用其他地址登录",
    "gate.signin.why": "{kitchen} 的这个页面只供其顾客使用。请用你的邮箱登录后查看。",
  },
  "zh-TW": {
    "page.loading": "正在載入頁面",
    "gate.closed.title": "此頁面已關閉",
    "gate.closed.line": "{kitchen} 目前不在這裡接受訂單。下方的法律頁面仍可開啟。",
    "gate.closed.alone": "這裡暫時沒有可顯示的內容。請稍後再試。",
    "gate.member.title": "此頁面僅供受邀顧客使用",
    "gate.member.line": "你以 {email} 登入，該地址不在 {kitchen} 的名單上。",
    "gate.member.call": "致電 {kitchen}",
    "gate.member.other": "用其他地址登入",
    "gate.signin.why": "{kitchen} 的這個頁面只供其顧客使用。請用你的電子郵件登入後查看。",
  },
};
