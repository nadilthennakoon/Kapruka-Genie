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
  | "proceedCheckout";

const labels: Record<Language, Record<LabelKey, string>> = {
  english: {
    appTitle: "Kapruka Genie",
    greeting: "Hi! I'm your Kapruka shopping concierge",
    greetingSubtitle: "Gifts, cakes, flowers & more — delivered across Sri Lanka",
    cart: "Cart",
    newChat: "New chat",
    addToCart: "Add to cart",
    checkout: "Checkout",
    trackOrder: "Track my order",
    needGift: "Need a gift",
    showFlowers: "Show me flowers",
    proceedCheckout: "Proceed to checkout",
  },
  sinhala: {
    appTitle: "Kapruka Genie",
    greeting: "ආයුබෝවන්! මම ඔබේ Kapruka සාප්පු සහායක",
    greetingSubtitle: "ත්‍යාග, කේක්, මල් — ශ්‍රී ලංකාව පුරා බෙදාහැරීම",
    cart: "කරත්තය",
    newChat: "නව සංවාදය",
    addToCart: "කරත්තයට එක් කරන්න",
    checkout: "ගෙවීම",
    trackOrder: "මගේ ඇණවුම ට්‍රැක් කරන්න",
    needGift: "ත්‍යාගයක් අවශ්‍යයි",
    showFlowers: "මල් පෙන්වන්න",
    proceedCheckout: "ගෙවීමට ඉදිරියට",
  },
  tanglish: {
    appTitle: "Kapruka Genie",
    greeting: "Hi! Mama oya Kapruka shopping concierge",
    greetingSubtitle: "Gifts, cakes, flowers — Sri Lanka ekata deliver",
    cart: "Cart",
    newChat: "New chat",
    addToCart: "Cart ekata add karanna",
    checkout: "Checkout",
    trackOrder: "Order eka track karanna",
    needGift: "Gift ekak one",
    showFlowers: "Mal pennanna",
    proceedCheckout: "Checkout ekata yanna",
  },
};

export function t(language: Language, key: LabelKey) {
  return labels[language][key] ?? labels.english[key];
}
