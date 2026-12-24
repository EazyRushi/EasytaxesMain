// Neon Auth for the blog approval screen. Loaded on demand so public pages don't download it.

const AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;

import type { VanillaBetterAuthClient } from "@neon/neon-js/auth";

let clientPromise: Promise<VanillaBetterAuthClient> | null = null;

export function authConfigured() {
  return Boolean(AUTH_URL);
}

function authClient() {
  if (!AUTH_URL) throw new Error("Sign-in isn't configured yet (VITE_NEON_AUTH_URL is missing).");
  clientPromise ??= import("@neon/neon-js/auth").then((m) => m.createAuthClient(AUTH_URL) as VanillaBetterAuthClient);
  return clientPromise;
}

/** The signed-in reviewer's JWT, or null when signed out. Tokens last 15 minutes; this refreshes them. */
export async function getToken(): Promise<string | null> {
  const client = await authClient();
  const { data } = await client.getSession();
  return data?.session?.token ?? null;
}

export async function signInWithEmail(email: string, password: string) {
  const client = await authClient();
  const { error } = await client.signIn.email({ email, password });
  if (error) throw new Error(error.message ?? "Sign-in failed. Check your email and password.");
}

export async function signInWithGoogle() {
  const client = await authClient();
  await client.signIn.social({ provider: "google", callbackURL: `${window.location.origin}/blog-review` });
}

export async function signOut() {
  const client = await authClient();
  await client.signOut();
}

/** Creates a reviewer account. Neon Auth emails a one-time code that must be entered before sign-in works. */
export async function signUpWithEmail(name: string, email: string, password: string) {
  const client = await authClient();
  const { error } = await client.signUp.email({ name, email, password });
  if (error) throw new Error(error.message ?? "Couldn't create the account.");
}

// Neon Auth ships Better Auth's email-OTP plugin, but its types don't come through @neon/neon-js.
type ApiResult = Promise<{ error: { message?: string } | null }>;
interface EmailOtpApi {
  emailOtp: {
    verifyEmail(args: { email: string; otp: string }): ApiResult;
    sendVerificationOtp(args: { email: string; type: "email-verification" }): ApiResult;
  };
}

export async function verifyEmailCode(email: string, otp: string) {
  const client = (await authClient()) as unknown as EmailOtpApi;
  const { error } = await client.emailOtp.verifyEmail({ email, otp });
  if (error) throw new Error(error.message ?? "That code didn't work. Check it or request a new one.");
}

export async function resendEmailCode(email: string) {
  const client = (await authClient()) as unknown as EmailOtpApi;
  const { error } = await client.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
  if (error) throw new Error(error.message ?? "Couldn't send a new code.");
}
