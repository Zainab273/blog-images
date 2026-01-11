// config.js
const SUPABASE_URL = 'https://hflthyxjyxwgpezpodoy.supabase.co'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmbHRoeXhqeXh3Z3BlenBvZG95Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgxMDYwMjksImV4cCI6MjA4MzY4MjAyOX0.2UEcv5XF_01iCsRDfLDTsrL9Xk9w1N8NH1o_gG-sVow';

const { createClient } = supabase;
// Yahan SUPABASE_KEY hi hona chahiye jo upar define kiya hai
const client = createClient(SUPABASE_URL, SUPABASE_KEY);

window.supabase = client;