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
