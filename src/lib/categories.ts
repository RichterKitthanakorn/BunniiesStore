export const CREDIT_CATEGORIES = [
  {
    id: "bank-to-truemoney",
    label: "แลกเงินธนาคาร ➔ ทรูมันนี่",
    shortLabel: "ธนาคาร ➔ ทรูมันนี่",
    description: "เครดิตการแลกเงินจากบัญชีธนาคารไปยังทรูมันนี่วอเลต โอนไว ปลอดภัย",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    activeBg: "bg-emerald-600 text-white border-emerald-600",
    dotColor: "bg-emerald-500",
  },
  {
    id: "icloud-pawn",
    label: "จำนำไอคราว",
    shortLabel: "จำนำไอคราว",
    description: "เครดิตรับจำนำไอคราว ประเมินไว ยอดสูง เชื่อถือได้",
    badgeBg: "bg-violet-50 text-violet-700 border-violet-200",
    activeBg: "bg-violet-600 text-white border-violet-600",
    dotColor: "bg-violet-500",
  },
  {
    id: "credit-exchange",
    label: "แลกสินเชื่อ",
    shortLabel: "แลกสินเชื่อ",
    description: "เครดิตแลกวงเงินสินเชื่อเป็นเงินสด ชัดเจน โปร่งใส",
    badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
    activeBg: "bg-amber-600 text-white border-amber-600",
    dotColor: "bg-amber-500",
  },
] as const;

export type CreditCategoryId = (typeof CREDIT_CATEGORIES)[number]["id"];

export const CATEGORY_MAP: Record<CreditCategoryId, (typeof CREDIT_CATEGORIES)[number]> = {
  "bank-to-truemoney": CREDIT_CATEGORIES[0],
  "icloud-pawn": CREDIT_CATEGORIES[1],
  "credit-exchange": CREDIT_CATEGORIES[2],
};

export function isValidCategory(value: string): value is CreditCategoryId {
  return value === "bank-to-truemoney" || value === "icloud-pawn" || value === "credit-exchange";
}
