/**
 * The key the free tailoring trial is remembered under for someone with no
 * account (owner's decision 8, 21 Dec 2026): a keyed hash of the address,
 * never the address itself.
 *
 * A plain hash would not do: there are only about four billion IPv4
 * addresses, so anyone holding a list of plain hashes could work every one
 * of them back in minutes. This is an HMAC with a secret that lives only in
 * the server's environment, so the stored value cannot be turned back into
 * an address without that secret, and it means nothing outside this app.
 *
 * The secret is TRIAL_HASH_SECRET, or the database's service key when that
 * is not set (it is already a server-only secret; nothing of it is stored:
 * it only keys the hash). With neither there is no key and so no trial.
 */
import { createHmac } from "node:crypto";

type Env = Record<string, string | undefined>;

export function trialKey(ip: string, env: Env = process.env): string | null {
  const secret = env.TRIAL_HASH_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (secret.length < 16 || !ip) return null;
  return `h1_${createHmac("sha256", secret).update(`trial:tailor:${ip}`, "utf8").digest("hex").slice(0, 40)}`;
}
