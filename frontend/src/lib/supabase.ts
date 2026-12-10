/// <reference types="vite/client" />
import {createClient} from '@supabase/supabase-js';
const url=String(import.meta.env.VITE_SUPABASE_URL||'').trim();
const key=String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||'').trim();
export const supabase = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)&&key.startsWith('sb_publishable_')
  ? createClient(url,key,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})
  : null;
export const authRedirect=()=>location.origin+location.pathname;
