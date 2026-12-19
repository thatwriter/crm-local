const SUPABASE_URL = "https://eqtednlbmhylyrwupidb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_J3RDO-e3xOHmLH-fAf6ulw_Amh6t4ns";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const API_URL = 'https://old-paper-b9c8.abyssdeep11.workers.dev/';

const sb = window.supabase.createClient(API_URL, '');