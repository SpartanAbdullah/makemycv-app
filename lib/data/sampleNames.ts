// The made-up organisations of the sample CVs (2026-12-21).
//
// Rule (owner + Muse): a real organisation beside invented figures is a
// claim about that organisation, so sample CVs use made-up employers,
// clients and schools. Each name below was searched for before it was
// used (docs/fictional-samples-2026-12.md has what was found); a new one is
// searched the same way and added here. The marketing site's sample card
// uses the same names.
//
// REAL_ORGANISATIONS is the other half: names that must not appear in
// sample data again. It is a guard list, not a complete register; a name
// that slips past it is still wrong.

export const SAMPLE_ORGANISATIONS = {
  banking: ["Tareef Bank", "Mishkat Bank"],
  audit: ["Qaws Audit & Advisory"],
  automotive: ["Rimal Motors Group"],
  rideHailing: ["NasimRide"],
  property: ["Zahra Bay Properties", "Ramla Developments"],
  retail: ["Qantara Malls"],
  hospitality: ["Hotel Lazord Downtown", "Mahara Bay Resort", "Safa Tree Hotels"],
  construction: ["Sanad Ridge Contracting", "Hajar Peak Civil Engineering", "Indus Ridge Engineering"],
  payments: ["QafilaPay"],
  itServices: ["Nilgiri Softworks", "Shevaroy Systems"],
  telecom: ["Wameed Telecom"],
  logistics: ["Dhow Line Logistics", "Sandline Deliveries"],
  universities: [
    "Sidra Valley University",
    "Ghaf Valley University",
    "Hafeet Technical University",
    "Thames Bridge Business School",
    "Cedar Coast University",
    "Levant Coast University",
    "Ravi Plains University",
    "Coromandel Coast Institute of Technology",
  ],
} as const;

/** The same organisations as the Arabic and Urdu personas write them. */
export const SAMPLE_ORGANISATIONS_ARABIC_SCRIPT = [
  "مجموعة رمال للسيارات",
  "زهرة باي العقارية",
  "قوس للتدقيق والاستشارات",
  "بنك مشكاة",
  "سند ريدج للمقاولات",
  "قنطرة مولز",
  "جامعة حفيت التقنية",
  "جامعة وادي الغاف",
  "ڈھاؤ لائن لاجسٹکس",
  "سینڈ لائن ڈیلیوریز",
] as const;

/**
 * Real employers, clients and schools that were in sample data, or are
 * likely to be reached for. Latin names are matched as whole words, without
 * regard to case.
 */
export const REAL_ORGANISATIONS = [
  "Emirates NBD", "ENBD", "Mashreq", "First Abu Dhabi Bank", "ADCB", "HSBC", "Standard Chartered",
  "Al-Futtaim", "Al Futtaim", "Majid Al Futtaim", "Chalhoub", "Landmark Group", "Lulu", "Carrefour", "Noon",
  "KPMG", "Deloitte", "PwC", "Ernst & Young", "McKinsey", "Accenture",
  "Careem", "Noor Ride", "NoorRide", "Uber", "Talabat", "Deliveroo",
  "Aldar", "Emaar", "Nakheel", "DAMAC", "Meraas", "Sobha",
  "Address Downtown", "Atlantis", "Rotana", "Jumeirah Group", "Marriott", "Hilton", "Hyatt", "Accor",
  "ALEC", "Khansaheb", "Descon", "Arabtec", "Al Naboodah",
  "Network International", "Infosys", "Tata Consultancy", "TCS", "Wipro",
  "Etisalat", "e&", "du Telecom", "ADNOC", "DEWA", "TAQA", "Mubadala", "DP World", "Aramex",
  "Emirates Airline", "Emirates Group", "Etihad", "flydubai",
  "Apple Pay", "Samsung Pay",
  "American University of Sharjah", "University of Sharjah", "United Arab Emirates University", "Khalifa University",
  "Zayed University", "Heriot-Watt", "Middlesex University", "London Business School", "INSEAD",
  "American University of Beirut", "Lebanese American University", "University of the Punjab", "Anna University",
  "University of Karachi", "Dubai Corporation for Ambulance Services",
] as const;

/** Real organisations as they were written in the Arabic-script personas. */
export const REAL_ORGANISATIONS_ARABIC_SCRIPT = [
  "ديلويت", "بنك المشرق", "الفطيم", "أبوظبي الوطنية للطاقة", "إعمار", "الدار العقارية", "أدنوك",
  "الإمارات دبي الوطني", "جامعة الإمارات العربية المتحدة", "جامعة الشارقة",
  "الجامعة الأمريكية", "طيران الإمارات", "الاتحاد للطيران",
  // Left off on purpose: the Arabic spellings of Noon, Careem and Etisalat
  // are everyday words ("communications", "generous") or sit inside other
  // words, and a substring match on them fires on honest text.
] as const;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Real organisations named in `text`. Empty when it is clean. */
export function realOrganisationsIn(text: string): string[] {
  const found: string[] = [];
  for (const name of REAL_ORGANISATIONS) {
    // "e&" and names with punctuation have no word edge of their own.
    const re = new RegExp(`(^|[^A-Za-z0-9])${escape(name)}($|[^A-Za-z0-9&])`, "i");
    if (re.test(text)) found.push(name);
  }
  for (const name of REAL_ORGANISATIONS_ARABIC_SCRIPT) if (text.includes(name)) found.push(name);
  return found;
}
