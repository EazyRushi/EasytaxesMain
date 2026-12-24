import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    // Public pages must still build and render without these (prerendering, preview deployments);
    // only sign-in and the client dashboard need them.
    console.error('Missing Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). Sign-in is disabled.');
}

export const supabase = createClient(
    supabaseUrl || 'https://missing-config.supabase.co',
    supabaseAnonKey || 'missing-anon-key',
);
