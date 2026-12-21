/**
 * What each payment provider keeps, for working out what a pack nets.
 * NOT used at runtime to charge anyone: the provider charges its own fee.
 * This is the arithmetic behind docs/karak-credits-2026-12.md and its test.
 *
 * Sources and dates are in that document. Two honest limits:
 *  - Ziina's help page says its fees "include 5% VAT" and its fees page says
 *    fees are "subject to" 5% VAT. Both readings are computed.
 *  - PayPal's UAE fee page could not be read (it refuses automated readers).
 *    Its figures here come from secondary sources and are marked unverified.
 */

/** AED is pegged to the US dollar. */
export const AED_PER_USD = 3.6725;

export type FeeModel = {
  id: string;
  label: string;
  verified: boolean;
  /** Percentage of the amount. */
  percent: number;
  /** Fixed fee in fils (AED) per payment. */
  fixedMinor: number;
  /** VAT charged on top of the fee (0.05) or already inside it (0). */
  vatOnFee: number;
  /** A further percentage lost turning the money into AED in a UAE bank account. */
  conversionPercent: number;
};

export const FEE_MODELS: FeeModel[] = [
  { id: "ziina_uae_incl_vat", label: "Ziina, UAE card, VAT inside the fee", verified: true, percent: 2.6, fixedMinor: 100, vatOnFee: 0, conversionPercent: 0 },
  { id: "ziina_uae_plus_vat", label: "Ziina, UAE card, VAT on top of the fee", verified: true, percent: 2.6, fixedMinor: 100, vatOnFee: 0.05, conversionPercent: 0 },
  { id: "ziina_intl_incl_vat", label: "Ziina, international card (+1.5%), VAT inside", verified: true, percent: 4.1, fixedMinor: 100, vatOnFee: 0, conversionPercent: 0 },
  { id: "paypal_domestic", label: "PayPal, payer in the UAE, charged in USD (UNVERIFIED rate)", verified: false, percent: 3.4, fixedMinor: Math.round(0.3 * AED_PER_USD * 100), vatOnFee: 0, conversionPercent: 3.0 },
  { id: "paypal_international", label: "PayPal, payer abroad, charged in USD (UNVERIFIED rate)", verified: false, percent: 4.4, fixedMinor: Math.round(0.3 * AED_PER_USD * 100), vatOnFee: 0, conversionPercent: 3.0 },
];

export type Net = { feeMinor: number; netMinor: number; keptPercent: number };

/** What is left of `amountMinor` (fils) after the provider's fee and any conversion. */
export function netOf(amountMinor: number, model: FeeModel): Net {
  const fee = (amountMinor * model.percent) / 100 + model.fixedMinor;
  const withVat = fee * (1 + model.vatOnFee);
  const afterFee = amountMinor - withVat;
  const afterConversion = afterFee * (1 - model.conversionPercent / 100);
  const netMinor = Math.round(afterConversion);
  return { feeMinor: amountMinor - netMinor, netMinor, keptPercent: Math.round((netMinor / amountMinor) * 1000) / 10 };
}

/** The price PayPal charges for an AED price: PayPal cannot charge in AED, so it is the dollar amount at the peg. */
export const usdFor = (aedMinor: number): string => (aedMinor / 100 / AED_PER_USD).toFixed(2);
