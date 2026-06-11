export interface WelcomeLanguageBlock {
  languageLabel: string;
  title: string;
  intro: string;
  capabilities: string[];
  signInAdvantages: string;
}

export const WELCOME_COPY: WelcomeLanguageBlock[] = [
  {
    languageLabel: "English",
    title: "Welcome to Kapruka Genie",
    intro:
      "Kapruka Genie is your AI shopping concierge for Kapruka — Sri Lanka's leading online gift and delivery store. Tell us the story behind your purchase and we'll find the right product, handle delivery, and guide you to checkout.",
    capabilities: [
      "Search gifts, cakes, flowers, and more across Kapruka",
      "Recommend products for any occasion or budget",
      "Add items to your cart and validate delivery dates & cities",
      "Place orders and track existing orders in chat",
      "Chat in English, Sinhala, Tamil, and more",
    ],
    signInAdvantages:
      "Sign in to save chat history, reuse your delivery details on future orders, and pick up where you left off — guest mode works too, but your chat is lost when you close the tab.",
  },
  {
    languageLabel: "සිංහල",
    title: "Kapruka Genie වෙත සාදරයෙන් පිළිගනිමු",
    intro:
      "Kapruka Genie යනු Kapruka — ශ්‍රී ලංකාවේ ප්‍රමුඛ online තෑගි සහ බෙදාහැරීමේ සාප්පුව — සඳහා ඔබේ AI සාප්පු සහායකයාය. ඔබට අවශ්‍ය දේ පිළිබඳව කියන්න; අපි නිවැරදි product එක සොයා, delivery සකස් කර, checkout දක්වා මඟ පෙන්වමු.",
    capabilities: [
      "Kapruka හි තෑගි, කේක්, මල් සහ තවත් බොහෝ දේ සොයන්න",
      "ඕනෑම අවස්ථාවකට හෝ budget එකකට product නිර්දේශ කරන්න",
      "Cart එකට එකතු කර delivery දිනය සහ නගරය තහවුරු කරන්න",
      "ඇණවුම් කර chat හරහා order track කරන්න",
      "ඉංග්‍රීසි, සිංහල, දමිළ සහ තවත් භාෂාවලින් chat කරන්න",
    ],
    signInAdvantages:
      "Sign in කළොත් chat ඉතිහාසය, ඔබේ delivery විස්තර සුරකිනවා, පසුව එකම තැනින් ඉදිරියට යන්න පුළුවන්. Guest mode එකත් පුළුවන් — නමුත් tab එක වැසුවොත් chat එක නැති වෙනවා.",
  },
  {
    languageLabel: "தமிழ்",
    title: "Kapruka Genie-க்கு வரவேற்கிறோம்",
    intro:
      "Kapruka Genie என்பது Kapruka — இலங்கையின் முன்னணி online gift மற்றும் delivery கடை —க்கான உங்கள் AI shopping concierge. நீங்கள் எதற்காக வாங்குகிறீர்கள் என்று சொல்லுங்கள்; சரியான product-ஐத் தேடி, delivery-ஐ ஏற்பாடு செய்து, checkout வரை வழிகாட்டுவோம்.",
    capabilities: [
      "Kapruka-வில் gifts, cakes, flowers மற்றும் பலவற்றைத் தேடுங்கள்",
      "எந்த occasion-க்கும், budget-க்கும் product பரிந்துரைகள்",
      "Cart-இல் சேர்த்து delivery தேதி மற்றும் நகரத்தைச் சரிபாருங்கள்",
      "Order செய்து chat-இல் order track செய்யுங்கள்",
      "English, Sinhala, Tamil மற்றும் பிற மொழிகளில் chat செய்யுங்கள்",
    ],
    signInAdvantages:
      "Sign in செய்தால் chat history, delivery விவரங்கள் சேமிக்கப்படும், பிறகு தொடரலாம். Guest mode-உம் செய்யலாம் — ஆனால் tab மூடினால் chat இழக்கப்படும்.",
  },
];

export const WELCOME_ACTIONS = {
  signIn: "Sign in",
  continueGuest: "Continue as guest",
  getStarted: "Get started",
} as const;
