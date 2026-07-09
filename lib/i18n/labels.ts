import type { Language } from "@/lib/types/shopping";

type LabelKey =
  | "appTitle"
  | "greeting"
  | "greetingSubtitle"
  | "cart"
  | "newChat"
  | "addToCart"
  | "checkout"
  | "trackOrder"
  | "needGift"
  | "showFlowers"
  | "proceedCheckout"
  | "checkoutIntent"
  | "errorTitle"
  | "errorBody"
  | "tryAgain"
  | "dismiss";

/**
 * Keys whose value is the SAME English string for every language. These are
 * standard commerce/app CONTROL labels (cart, checkout, add-to-cart, etc.) plus
 * brand/app chrome. They read naturally for Sinhala/Tamil/Tanglish/Singlish users and
 * keep the commerce UI predictable, so we intentionally do NOT localize them.
 */
const ENGLISH_EVERYWHERE = {
  appTitle: "Kapruka Genie",
  cart: "Cart",
  newChat: "New chat",
  addToCart: "Add to cart",
  checkout: "Checkout",
  proceedCheckout: "Proceed to checkout",
} as const;

const labels: Record<Language, Record<LabelKey, string>> = {
  english: {
    ...ENGLISH_EVERYWHERE,
    greeting: "Hi! I'm your Kapruka shopping concierge",
    greetingSubtitle: "Gifts, cakes, flowers & more — delivered across Sri Lanka",
    trackOrder: "Track my order",
    needGift: "Need a gift",
    showFlowers: "Show me flowers",
    errorTitle: "Something went wrong",
    errorBody:
      "I couldn't reach the Kapruka store just now — this can happen with a busy connection. Please try again in a moment.",
    tryAgain: "Try again",
    dismiss: "Dismiss",
    checkoutIntent: "I'd like to proceed to checkout with the items in my cart.",
  },
  sinhala: {
    ...ENGLISH_EVERYWHERE,
    greeting: "ආයුබෝවන්! මම ඔබේ Kapruka සාප්පු සහායක",
    greetingSubtitle: "ත්‍යාග, කේක්, මල් — ශ්‍රී ලංකාව පුරා බෙදාහැරීම",
    trackOrder: "මගේ ඇණවුම ට්‍රැක් කරන්න",
    needGift: "ත්‍යාගයක් අවශ්‍යයි",
    showFlowers: "මල් පෙන්වන්න",
    errorTitle: "යමක් වැරදිලා",
    errorBody:
      "මට මේ මොහොතේ Kapruka වෙළඳසැලට සම්බන්ධ විය නොහැකි විය. කරුණාකර මොහොතකින් නැවත උත්සාහ කරන්න.",
    tryAgain: "නැවත උත්සාහ කරන්න",
    dismiss: "ඉවත් කරන්න",
    checkoutIntent: "මගේ Cart එකේ තියන බඩු එක්ක checkout කරන්න ඕනේ.",
  },
  tamil: {
    ...ENGLISH_EVERYWHERE,
    greeting: "வணக்கம்! நான் உங்கள் Kapruka shopping concierge",
    greetingSubtitle:
      "பரிசுகள், கேக், மலர்கள் — இலங்கை முழுவதும் delivery",
    trackOrder: "என் order-ஐ track செய்",
    needGift: "எனக்கு gift வேணும்",
    showFlowers: "flowers காட்டு",
    errorTitle: "ஏதோ தவறு நடந்துவிட்டது",
    errorBody:
      "இப்போ Kapruka store-க்கு connect ஆக முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் try செய்யுங்கள்.",
    tryAgain: "மீண்டும் try செய்",
    dismiss: "Close",
    checkoutIntent: "என் cart-ல உள்ள items-ஐ checkout செய்ய விரும்புகிறேன்.",
  },
  tanglish: {
    ...ENGLISH_EVERYWHERE,
    greeting: "Vanakkam! Naan unga Kapruka shopping concierge",
    greetingSubtitle:
      "Gifts, cakes, flowers — Sri Lanka fulla deliver panrom",
    trackOrder: "En order ah track pannanum",
    needGift: "Enaku gift venum",
    showFlowers: "Flowers ah kaattu",
    errorTitle: "Aiyo, edho thappu aachu",
    errorBody:
      "Ippo Kapruka store ku connect aagala — connection busy ah irukkalam. Konjam wait pannitu, apram try pannunga.",
    tryAgain: "Aparam try pannunga",
    dismiss: "Close pannunga",
    checkoutIntent: "En cart la irukkara items a checkout panna virumbureen.",
  },
  singlish: {
    ...ENGLISH_EVERYWHERE,
    greeting: "Ayubowan! Mama thamai oyage Kapruka shopping concierge",
    greetingSubtitle:
      "Gifts, cakes, flowers — Sri Lanka pura okkotama deliver karanawa",
    trackOrder: "Mage order eka track karanna",
    needGift: "Mata gift ekak one",
    showFlowers: "Mata mal tikak pennanna",
    errorTitle: "Aiyo, mokak hari weradila",
    errorBody:
      "Mata dæn Kapruka store ekata connect wenna bæ una — connection eka busy wela wage. Poddak inna, passe ayemath try karanna.",
    tryAgain: "Ayemath try karanna",
    dismiss: "Close karanna",
    checkoutIntent: "Mage cart eke thiyana items ekka checkout karanna one.",
  },
};

export function t(language: Language, key: LabelKey) {
  return labels[language][key] ?? labels.english[key];
}
