/* names.js — بصمة «الاسم + الرمز الشخصي» (لتسجيل الدخول بدون حفظ الأسماء نفسها)
 *
 * الأسماء لا تُخزَّن في التطبيق. يُخزَّن بدلها «بصمة» لكل طالب (PBKDF2-SHA256، 100 ألف تكرار)
 * محسوبة من اسمه ورمزه الشخصي معًا، فلا يكفي معرفة اسم زميلك حتى تدخل باسمه.
 * الطالب يكتب اسمه ورمزه ← نحسب البصمة ← نبحث عنها في الكروبات.
 *
 * الرمز: 6 حروف/أرقام إنكليزية يطلعه المشرف لكل طالب (بدون الحروف المتشابهة مثل O و0 و I و1).
 * لكل طالب بصمتان: [الاسم الكامل، أول ثلاثة أسماء]، حتى يكفيه الاسم الثلاثي.
 * يجب أن تطابق هذه الخطوات ملف tools/name_keys.py حرفيًا.
 */
(function () {
    const SALT = 'cte-eng-2026';
    const ITER = 100000;

    // توحيد الكتابة: الهمزات، التاء المربوطة، الياء، التشكيل، والأسماء المركبة (عبد الله، جعفر الصادق)
    function tokens(name) {
        const s = String(name || '')
            .replace(/[ً-ْـ]/g, '')       // التشكيل والتطويل
            .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىی]/g, 'ي').replace(/ک/g, 'ك')
            .replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ء/g, '')
            .replace(/[^ء-ي\s]/g, ' ')         // أي شيء غير الحروف العربية
            .trim().split(/\s+/).filter(Boolean);
        const out = [];
        for (let i = 0; i < s.length; i++) {
            const w = s[i];
            if (out.length && w.length > 2 && w.startsWith('ال')) { out[out.length - 1] += w; continue; }   // عبد الحسين، جعفر الصادق، خير الله
            if ((w === 'عبد' || w === 'ابو' || w === 'ذو') && i + 1 < s.length) { out.push(w + s[++i]); continue; }   // عبد علي، ذو الفقار
            out.push(w);
        }
        return out;
    }

    // الرمز الشخصي: أحرف كبيرة، بدون فراغات وشرطات، والأرقام العربية ← إنكليزية
    const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const normCode = c => String(c || '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0)
        .toUpperCase().replace(/[^A-Z0-9]/g, '');
    function genCode() {
        const r = crypto.getRandomValues(new Uint8Array(6));
        return [...r].map(x => CODE_ABC[x % CODE_ABC.length]).join('');
    }

    async function hash(text, salt) {
        const enc = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', enc.encode(text), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt || SALT), iterations: ITER, hash: 'SHA-256' }, key, 128);
        return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    // بصمتا الطالب: [الاسم الكامل + الرمز، الثلاثي + الرمز] — الثلاثي null إذا الاسم أقل من 3 أجزاء
    async function keys(name, code, salt) {
        const t = tokens(name), c = normCode(code);
        if (!t.length || !c) return [null, null];
        const full = await hash(t.join('') + '#' + c, salt);
        const three = t.length > 3 ? await hash(t.slice(0, 3).join('') + '#' + c, salt) : t.length === 3 ? full : null;
        return [full, three];
    }
    // مفتاح المحادثة: نفس الطريقة بملح ثاني، فما ينعرف من البصمة العامة. يبقى على جهاز الطالب،
    // والقاعدة تحفظ بس SHA-256 إله (supabase/chat.sql). المشرف يحسبه للكل من القائمة المشفرة.
    const CHAT_SALT = 'cte-chat-2026';
    const chatKeys = (name, code) => keys(name, code, CHAT_SALT);
    async function sha256(text) {
        const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    // هل البصمة المحفوظة عند الطالب بعدها موجودة؟ يرجع الكروب اللي بيه (أو null إذا انحذف أو تغيّر رمزه)
    const owner = (full, groups) => (groups || []).find(g => (g.keys || []).some(k => k && (k[0] === full || k[1] === full))) || null;
    const hit = (k, full, three) => k[0] === full || (k[1] && (k[1] === full || k[1] === three));
    // يبحث عن الطالب: يرجع { group, admin } — group = null إذا الاسم أو الرمز غلط
    // الحساب (keys) ياخذ وقت بالموبايل، فينحسب مرة وحدة، و check تعيد المطابقة على أي قائمة بلحظتها
    const match = async (name, code, groups, admins) => check(await keys(name, code), groups, admins);
    function check([full, three], groups, admins) {
        if (!full) return { group: null, admin: false };
        let group = null;
        for (const g of groups) { if ((g.keys || []).some(k => hit(k, full, three))) { group = g; break; } }
        return { group, admin: !!group && (admins || []).some(k => hit(k, full, three)), key: group ? full : null };
    }
    async function find(name, code, groups) { return (await match(name, code, groups)).group; }

    // ===== قائمة الأسماء المشفرة (للمشرف فقط) =====
    // كل كروب فيه names_enc = base64(iv[12] + AES-GCM(JSON [[الاسم، الرمز], ...]))، والمفتاح من كلمة مرور المشرف
    // (القوائم القديمة كانت أسماء فقط؛ entry يوحّد الشكلين)
    const entry = e => Array.isArray(e) ? [String(e[0] || ''), String(e[1] || '')] : [String(e || ''), ''];
    const ADMIN_SALT = 'cte-admin-names-2026';
    const ADMIN_ITER = 200000;
    const b64 = u8 => btoa(String.fromCharCode(...u8));
    const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    async function adminKey(password) {
        const enc = new TextEncoder();
        const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode(ADMIN_SALT), iterations: ADMIN_ITER, hash: 'SHA-256' },
            base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    async function decryptNames(key, blob) {
        if (!blob) return [];
        const u = unb64(blob);
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12));
        return JSON.parse(new TextDecoder().decode(pt)).map(entry);
    }
    async function encryptNames(key, names) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(names))));
        const u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12);
        return b64(u);
    }
    // فتح القائمة: يرجع المفتاح إذا كلمة المرور صحيحة (تُجرَّب على أول كروب فيه أسماء)
    async function unlock(password, groups) {
        const key = await adminKey(password);
        const g = groups.find(x => x.names_enc);
        if (g) await decryptNames(key, g.names_enc);   // يرمي خطأ إذا كلمة المرور غلط
        return key;
    }

    window.NameKey = { owner, tokens, normCode, genCode, keys, chatKeys, sha256, find, match, check, unlock, decryptNames, encryptNames };
})();
