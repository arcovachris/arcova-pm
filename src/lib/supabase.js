import { createClient } from "@supabase/supabase-js";
import { mockSupabase } from "./mockSupabase";

// Public demo build: no backend at all. Everything runs against in-memory sample data.
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!DEMO_MODE && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn(
    "Supabase credentials not found. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local"
  );
}

export const supabase = DEMO_MODE ? mockSupabase : createClient(supabaseUrl || "", supabaseAnonKey || "");
