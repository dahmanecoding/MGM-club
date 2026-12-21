import { createClient } from "@supabase/supabase-js";
import { isPasswordRecoveryLanding } from "./recovery-route.js";

// Capture the landing intent before Auth consumes and clears its URL fragment.
export const passwordRecoveryLanding = isPasswordRecoveryLanding(location.href);

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY.");
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
