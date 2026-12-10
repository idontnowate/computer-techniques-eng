// sync_groups.mjs — ينسخ بصمات الكروبات وأسماءها المشفرة من data/seed.json إلى Supabase.
// يشتغل من GitHub Actions (groups.yml) لمن يتغيّر tools/groups.stamp، ويحتاج SUPABASE_SECRET_KEY.
import fs from 'node:fs';
const cfg = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const URL_ = cfg.match(/supabaseUrl:\s*'([^']+)'/)[1];
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!KEY) { console.error('SUPABASE_SECRET_KEY missing'); process.exit(1); }
const H = { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' };
if (!KEY.startsWith('sb_')) H.Authorization = `Bearer ${KEY}`;
const seed = JSON.parse(fs.readFileSync(new URL('../data/seed.json', import.meta.url), 'utf8'));
for (const g of seed.groups) {
    const r = await fetch(`${URL_}/rest/v1/groups?id=eq.${encodeURIComponent(g.id)}`, {
        method: 'PATCH', headers: H, body: JSON.stringify({ keys: g.keys, names_enc: g.names_enc }) });
    const rows = r.ok ? await r.json() : [];
    if (!r.ok || rows.length !== 1) { console.error(g.id, r.status, r.ok ? 'row not found' : await r.text()); process.exit(1); }
    console.log(g.id, 'ok', g.keys.length);
}
