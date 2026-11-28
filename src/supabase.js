import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://wcupdrncyvinqxeqrniu.supabase.co";
const supabasePublishableKey = "sb_publishable_rHhujfeIlvRtsls2Pl7Yig_Zk3koYQQ";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
