// Turns whatever went wrong (GraphQL errors from Amplify, a thrown network
// error, a database timeout) into a message a user can act on.

type ErrorLike = { message?: string } | string | null | undefined;

export function errorMessage(err: unknown, fallback = "Something went wrong. Try again in a moment."): string {
  let message = "";
  if (Array.isArray(err)) {
    message = (err[0] as ErrorLike as { message?: string })?.message ?? "";
  } else if (typeof err === "string") {
    message = err;
  } else if (err && typeof err === "object" && "message" in err) {
    message = String((err as { message: unknown }).message ?? "");
  }

  if (/resum|communications link|timed out|timeout|throttl/i.test(message)) {
    return "The database is waking up. Wait about 15 seconds and try again.";
  }
  if (/network|failed to fetch|load failed/i.test(message)) {
    return "Can't reach the server. Check your internet connection and try again.";
  }
  if (/no current user|not signed in|unauthorized|token.*expired/i.test(message)) {
    return "Your session ran out. Refresh the page and sign in again.";
  }
  return message || fallback;
}
