
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://djizdhjzxdyeeyktnbch.supabase.co";

const supabasePublishableKey = "sb_publishable_B88Frsmj4Je2gU61q1nxTg_UXnoJr6P";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
});
