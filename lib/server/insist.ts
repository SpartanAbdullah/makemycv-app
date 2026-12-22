/** Do a write that must not be lost, up to three times with a short wait. Only for writes that are safe to repeat. Throws when the last try failed. */
export async function insist<T>(write: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await write();
    } catch (err) {
      if (i >= tries) throw err;
      await new Promise((r) => setTimeout(r, 150 * i));
    }
  }
}

/** Credits were taken for something that never ran, and could not be given back. The caller says so and tells the owner. */
export class NotGivenBackError extends Error {
  constructor() {
    super("credits_not_given_back");
    this.name = "NotGivenBackError";
  }
}
