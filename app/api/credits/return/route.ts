import { NextResponse } from "next/server";
import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { currentUser, notFound } from "@/lib/server/accountHttp";
import { checkout, logCreditsError } from "@/lib/server/creditsHttp";
import { isPackId } from "@/lib/credits/pricing";

/**
 * Where the provider sends the person back. `p` is our own payment id. It
 * proves nothing: this route asks the provider what happened (settle) and
 * only for a payment that belongs to the signed-in person. Then it goes to
 * /credits with ONE closed-list word, so no id is left in the address bar.
 */
export const runtime = "nodejs";

const WORD: Record<string, string> = {
  paid: "paid",
  already_paid: "paid",
  pending: "pending",
  failed: "failed",
  cancelled: "cancelled",
  // Never "you were not charged" for these three: money did move.
  refunded: "refunded",
  mismatch: "checking",
  no_account: "checking",
  not_found: "unknown",
  off: "unknown",
  provider_error: "pending",
};

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  const url = new URL(request.url);
  const to = (word: string) => NextResponse.redirect(new URL(`/credits?back=${word}`, url.origin), 303);
  try {
    const user = await currentUser(request);
    if (!user) return to("signed_out");
    const { outcome, packId } = await checkout.settle(url.searchParams.get("p") ?? "", user.id);
    const word = WORD[outcome] ?? "unknown";
    // On a payment that went through, the pack's name too (one of three
    // closed-list words), so the thank-you screen can say what was added.
    // Still no id, amount or anything about the person in the address.
    return to(word === "paid" && isPackId(packId) ? `paid&pack=${packId}` : word);
  } catch {
    logCreditsError("api/credits/return", "server_error");
    return to("pending");
  }
}
