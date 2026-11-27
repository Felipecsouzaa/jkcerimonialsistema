"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Cliente Supabase no navegador (área logada). */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
