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
  | "errorTitle"
  | "errorBody"
  | "tryAgain"
  | "dismiss";

/**
 * Keys whose value is the SAME English string for every language. These are
 * standard commerce/app CONTROL labels (cart, checkout, add-to-cart, etc.) plus
 * brand/app chrome. They read naturally for Sinhala/Tanglish users and keep the
 * commerce UI predictable, so we intentionally do NOT localize them. The rest of
 * the keys carry natural-language / conversational copy and ARE localized.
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
  },
  tanglish: {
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
  },
};

export function t(language: Language, key: LabelKey) {
  return labels[language][key] ?? labels.english[key];
}
