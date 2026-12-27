/* lab-cp.js — أداتا مختبر المعالج (v92): لوحة الإدخال والإخراج، وجدول أوامر 8085 الكامل
 * يتحمّل أول ما تنفتح وحدة منهن (lab.js ← toolPage). المحاكي نفسه بـ lab.js (Lab.kit.cpu)، وهنا اللوحة والمنافذ والتحديات، والجدول ومنفّذ كامل لأمثلة «قبل وبعد».
 */
(function () {
    'use strict';
    const K = window.Lab.kit, S = K.S;
    const { esc, I, IC, hx, hx2, h2, h4, idea, segBtns, bindSeg, bindSwitches, every, subPage, digitSVG, motionOn, toast, ltr, eq, card, reads, preChips, bindPre, front, quizBox, rnd, pick, mix } = K;
    const { MEM, assemble, cpuLoad, cpuStep, cpuTick, cpuReset, expHTML, listHTML } = K.cpu;
    // العمليات اللي تبدأ برقم داخل نص عربي تنعزل باتجاهها حتى ما ينقلب ترتيبها
    const NU = /[0-9][0-9A-F.]*H?(?:\s?[+−×÷=]\s?[0-9A-Za-z][0-9A-F.]*H?)+|[01]{4} [01]{4}/g, T = (ar, en) => K.T(ar.replace(NU, '<span class="ltr">$&</span>'), en);
    const b8 = v => { const s = v.toString(2).padStart(8, '0'); return s.slice(0, 4) + ' ' + s.slice(4); };   // 1010 0110
    const mark = (b, is) => b.querySelectorAll('[data-pre]').forEach(x => x.classList.toggle('on', !!is(x.getAttribute('data-pre'))));
    const smooth = () => (motionOn() ? 'smooth' : 'auto');
    const HEX7 = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg', 'abcefg', 'cdefg', 'adef', 'bcdeg', 'adefg', 'aefg'];

    // ===================================================================== لوحة الإدخال والإخراج
    // المنفذ 00H يقرأ المفاتيح S7–S0، و 01H يكتب على المصابيح D7–D0، و 02H يكتب رقمين ست عشريين على الشاشة
    const EX = [
        ['mir', T('مرآة المفاتيح', 'Switch mirror'), T('كل مصباح يتبع المفتاح الذي تحته. اضغط المفاتيح وراقب.', 'Each lamp follows the switch below it. Tap the switches and watch.'), [
            'LOOP:   IN 00H        ; A ← S',
            '        OUT 01H       ; LED ← A',
            '        JMP LOOP']],
        ['cnt', T('عدّاد', 'Counter'), T('تعدّ الشاشة من 00 إلى FF ثم تعود إلى الصفر. الحلقة WAIT تؤخر العدّ حتى تراه العين.', 'The display counts from 00 to FF and starts again. The WAIT loop slows it down so the eye can follow.'), [
            '        MVI A, 00H    ; A ← 0',
            'LOOP:   OUT 02H       ; 7-SEG ← A',
            '        MVI B, 50H    ; B ← 80',
            'WAIT:   DCR B         ; B ← B − 1',
            '        JNZ WAIT      ; Z = 0 → WAIT',
            '        INR A         ; A ← A + 1',
            '        JMP LOOP']],
        ['run', T('ضوء متحرك', 'Running light'), T('التعليمة RLC تدوّر بتات A خانة واحدة، فينتقل الضوء من مصباح إلى الذي يليه.', 'RLC rotates A by one place, so the light moves from one lamp to the next.'), [
            '        MVI A, 01H    ; A ← 0000 0001',
            'LOOP:   OUT 01H       ; LED ← A',
            '        MVI B, 40H    ; B ← 64',
            'WAIT:   DCR B         ; B ← B − 1',
            '        JNZ WAIT      ; Z = 0 → WAIT',
            '        RLC           ; A7 → A0',
            '        JMP LOOP']],
        ['lock', T('قفل برقم سري', 'Code lock'), T('تضيء المصابيح كلها فقط عندما تضبط المفاتيح على 1010 0101، أي A5H.', 'All the lamps light only when the switches are set to 1010 0101, which is A5H.'), [
            'LOOP:   IN 00H        ; A ← S',
            '        CPI 0A5H      ; A = A5H → Z = 1',
            '        JZ OPEN       ; Z = 1 → OPEN',
            '        MVI A, 00H    ; A ← 0',
            '        OUT 01H       ; LED OFF',
            '        JMP LOOP',
            'OPEN:   MVI A, 0FFH   ; A ← FFH',
            '        OUT 01H       ; LED ON',
            '        JMP LOOP']],
        ['alarm', T('جهاز إنذار', 'Alarm'), T('المفتاح S7 يشغّل الجهاز، و S0 هو الباب، و S1 هو النافذة. يضيء الإنذار إذا فُتح أحدهما والجهاز يعمل:', 'S7 arms the alarm, S0 is the door and S1 is the window. The alarm lights if either is open while it is armed:') + eq('F = S7 · (S0 + S1)'), [
            'LOOP:   IN 00H        ; A ← S',
            '        MOV B, A      ; B ← S',
            '        ANI 03H       ; S1, S0',
            '        JZ OFF        ; S1 = S0 = 0 → OFF',
            '        MOV A, B      ; A ← S',
            '        ANI 80H       ; S7',
            '        JZ OFF        ; S7 = 0 → OFF',
            '        MVI A, 0FFH   ; A ← FFH',
            '        OUT 01H       ; LED ON',
            '        JMP LOOP',
            'OFF:    XRA A         ; A ← 0',
            '        OUT 01H       ; LED OFF',
            '        JMP LOOP']],
        ['ones', T('عدّ المفاتيح', 'Count the ones'), T('تعرض الشاشة عدد المفاتيح المرفوعة. تُخرج RLC البتات واحدًا بعد آخر إلى علم الحمل CY.', 'The display shows how many switches are up. RLC moves the bits one by one into the carry flag CY.'), [
            'LOOP:   IN 00H        ; A ← S',
            '        MVI B, 08H    ; 8 BITS',
            '        MVI C, 00H    ; C ← 0',
            'NEXT:   RLC           ; CY ← A7',
            '        JNC SKIP      ; CY = 0 → SKIP',
            '        INR C         ; C ← C + 1',
            'SKIP:   DCR B         ; B ← B − 1',
            '        JNZ NEXT      ; Z = 0 → NEXT',
            '        MOV A, C      ; A ← C',
            '        OUT 02H       ; 7-SEG ← C',
            '        JMP LOOP']]
    ].map(([id, n, d, src]) => ({ id, n, d, src: src.join('\n') }));
    const par = v => { let p = 0; for (let x = v; x; x >>= 1) p ^= x & 1; return p; };
    // التحديات: p المنفذ اللي ينفحص، f الناتج المطلوب، t قيم المفاتيح بالفحص
    const CH = [
        { t: T('المصابيح تعكس المفاتيح: المصباح يضيء عندما يكون مفتاحه 0، وينطفئ عندما يكون 1.', 'The lamps show the opposite of the switches: a lamp is on when its switch is 0 and off when it is 1.'), p: 1, f: v => v ^ 255, h: T('التعليمة CMA تقلب كل بتات A.', 'CMA flips every bit of A.'), s: ['CMA           ; A ← NOT A'] },
        { t: T('المصابيح D3 إلى D0 تتبع مفاتيحها، والمصابيح D7 إلى D4 مطفأة دائمًا.', 'Lamps D3 to D0 follow their switches, and D7 to D4 are always off.'), p: 1, f: v => v & 15, h: T('التعليمة ANI مع القناع 0FH تُبقي البتات الأربعة الأولى وتصفّر الباقي.', 'ANI with the mask 0FH keeps the four low bits and clears the rest.'), s: ['ANI 0FH       ; 0000 1111'] },
        { t: T('الشاشة تعرض رقم المفاتيح مضافًا إليه 1.', 'The display shows the switch number plus 1.'), p: 2, f: v => v + 1 & 255, h: T('استعمل INR A ثم أرسل الناتج إلى منفذ الشاشة 02H.', 'Use INR A, then send the result to the display port 02H.'), s: ['INR A         ; A ← A + 1'] },
        { t: T('الشاشة تعرض رقم المفاتيح وخانتاه متبادلتان: إذا كانت المفاتيح A6H تظهر 6A.', 'The display shows the switch number with its two digits swapped: A6H shows as 6A.'), p: 2, f: v => v >> 4 | (v & 15) << 4, h: T('كل خانة ست عشرية أربعة بتات، فدوّر A أربع مرات.', 'A hex digit is four bits, so rotate A four times.'), s: ['RLC', 'RLC', 'RLC', 'RLC           ; 4 BITS'] },
        { t: T('المصابيح كلها تضيء إذا كانت المفاتيح كلها 1، وإلا فكلها مطفأة.', 'All lamps light if every switch is 1; otherwise all are off.'), p: 1, f: v => (v === 255 ? 255 : 0), h: T('قارن A مع 0FFH بالتعليمة CPI، ثم اقفز حسب علم الصفر Z.', 'Compare A with 0FFH using CPI, then jump on the zero flag Z.'),
            s: ['CPI 0FFH      ; A = FFH → Z = 1', 'JZ ON         ; Z = 1 → ON', 'MVI A, 00H    ; A ← 0', 'OUT 01H       ; LED OFF', 'JMP LOOP', 'ON:     MVI A, 0FFH   ; A ← FFH'] },
        { t: T('الشاشة تعرض 01 إذا كان عدد المفاتيح المرفوعة فرديًا، و 00 إذا كان زوجيًا (بت التكافؤ).', 'The display shows 01 if an odd number of switches is up and 00 if it is even (a parity bit).'), p: 2, f: v => par(v), h: T('التعليمة ORA A لا تغيّر A لكنها تضبط الأعلام. بعدها P = 1 يعني عددًا زوجيًا من الواحدات.', 'ORA A leaves A unchanged but sets the flags. After it, P = 1 means an even number of ones.'),
            s: ['ORA A         ; P ← PARITY', 'MVI A, 00H    ; A ← 0', 'JPE SHOW      ; P = 1 → SHOW', 'INR A         ; A ← 1', 'SHOW:'] }
    ];
    const chSrc = (c, body) => ['LOOP:   IN 00H        ; A ← S'].concat(body.map(x => (/^\w+:/.test(x) ? x : '        ' + x)), [`        OUT ${h2(c.p)}       ; ${c.p === 1 ? 'LED' : '7-SEG'} ← A`, '        JMP LOOP']).join('\n').replace(/SHOW:\n {8}OUT/, 'SHOW:   OUT');
    const SPD = [[700, 1], [150, 1], [50, 20]];   // [ملي ثانية، تعليمات بكل مرة]: السريع 400 تعليمة بالثانية حتى الأضواء تتبع المفاتيح فورًا
    const IO = { ex: 'mir', spd: 2, on: true, sw: 0b10100101 ^ 0b00000011, led: 0, dsp: null, bad: null, edit: false, txt: '', ch: 0, done: {}, res: null, hint: false, q: {} };
    const cpu = { running: 0, io: { read: p => (p === 0 ? IO.sw : (IO.bad = p, 255)), write: (p, v) => { if (p === 1) IO.led = v; else if (p === 2) IO.dsp = v; else IO.bad = p; } } };
    const ioReset = () => { cpuReset(cpu); IO.led = 0; IO.dsp = null; IO.bad = null; };
    const ioLoad = src => { const e = cpuLoad(cpu, src); if (!e) { IO.led = 0; IO.dsp = null; IO.bad = null; } return e; };
    // فحص حل التحدي: نفس البرنامج على لوحة مخفية بست حالات للمفاتيح، ولازم الناتج يستقر على المطلوب
    function ioTest(src, ch) {
        const st = { sw: 0, v: null, seen: null }, c = { running: 0, io: { read: p => (p === 0 ? st.sw : 255), write: (p, v) => { if (p === ch.p) { st.v = v; if (st.seen) st.seen.add(v); } } } };
        const errs = cpuLoad(c, src);
        if (errs) return { errs };
        for (const v of [0b00000101, 0b11111111, 0, 0b10100110, 0b01111111, 0b11010000]) {
            st.sw = v; st.seen = null;
            for (let i = 0; i < 900 && !c.halted; i++) { if (i === 600) st.seen = new Set(); cpuStep(c); }
            if (c.err) return { v, err: c.err };
            const want = ch.f(v), steady = c.halted || ![...st.seen].some(x => x !== want);
            if (st.v !== want || !steady) return { v, want, got: st.v, halt: c.halted, blink: st.v === want };
        }
        return { ok: true };
    }
    const LX = [777.5, 678, 578.5, 479.5, 380, 281, 182, 82.5];   // مواقع المصابيح والمفاتيح بصورة اللوحة، من البت 0 إلى 7
    const dspSVG = () => (IO.dsp == null ? ['', ''] : [HEX7[IO.dsp >> 4], HEX7[IO.dsp & 15]]).map((s, i) => digitSVG(609 + i * 109, 36, 56, 97, 11, s)).join('');
    function ioFace() {
        let s = `<text class="io-c" x="170" y="89">8085</text><circle class="io-r" cx="326.5" cy="79" r="13"/><g data-dsp>${dspSVG()}</g>`;
        LX.forEach((x, b) => {
            s += `<g class="io-l${IO.led >> b & 1 ? ' on' : ''}" data-l="${b}"><circle class="g" cx="${x}" cy="206" r="47"/><circle class="b" cx="${x}" cy="206" r="28"/><ellipse class="h" cx="${x - 9}" cy="188" rx="8" ry="4.500"/><text x="${x}" y="217">D${b}</text></g>` +
                `<g class="io-s${IO.sw >> b & 1 ? ' on' : ''}" data-in="${b}" role="switch" tabindex="0" aria-checked="${!!(IO.sw >> b & 1)}" aria-label="S${b}"><rect class="hit" x="${x - 49}" y="318" width="98" height="188"/><rect class="k" x="${x - 17}" y="363" width="34" height="42" rx="7"/><path class="n" d="M${x - 8} 378H${x + 8}M${x - 8} 390H${x + 8}"/><text class="v" x="${x}" y="336">${IO.sw >> b & 1}</text><text x="${x}" y="495">S${b}</text></g>`;
        });
        return s + `<g class="lt-bt io-b" data-act="run" role="button" tabindex="0"><rect class="hit" x="390" y="34" width="80" height="112"/><circle class="b" cx="430" cy="79" r="30"/><path class="i" d=""/><text x="430" y="136">RUN</text></g>` +
            `<g class="lt-bt io-b" data-act="reset" role="button" tabindex="0" aria-label="${T('إعادة', 'Reset')}"><rect class="hit" x="470.500" y="34" width="80" height="112"/><circle class="b" cx="510.500" cy="79" r="30"/><path class="i r" d="M521 71A13 13 0 1 0 523.500 80M522 62V72H512"/><text x="510.500" y="136">RST</text></g>`;
    }
    function ioPage(body) {
        const F = '<rect x="83" y="46" width="175" height="65" rx="8" fill="#243243"/><rect x="591" y="20" width="92" height="129" rx="8" fill="#12241b"/><rect x="700" y="20" width="92" height="129" rx="8" fill="#12241b"/>' + LX.map(x => `<circle cx="${x}" cy="206" r="36" fill="#0e3b25" stroke="#d7e2ee" stroke-width="7"/><rect x="${x - 27}" y="349" width="54" height="117" rx="7" fill="#1b2c33"/>`).join('') + '<circle cx="430" cy="79" r="29" fill="#2f7bf6"/><circle cx="510" cy="79" r="29" fill="#f5a524"/>';
        body.innerHTML = front('io', 860, 516, T('لوحة الإدخال والإخراج', 'I/O board'), F) +
            `<div class="cpu-ctl"><button class="btn" data-act="step">${IC.step} ${T('خطوة', 'Step')}</button><button class="btn" data-act="run"></button><button class="btn ghost" data-act="reset">${IC.reset} ${T('إعادة', 'Reset')}</button></div>` +
            segBtns('mini cpu-speed', [[0, T('بطيء', 'Slow')], [1, T('متوسط', 'Medium')], [2, T('سريع', 'Fast')]], IO.spd) +
            card(T('المنافذ الآن', 'The ports now'), '<div data-pt></div>', { cls: 'lab-res' }) + `<div class="card" data-exp></div>` +
            card(T('البرنامج', 'Program'), `<div data-ex>${preChips(EX.map(e => [e.id, e.n]), IO.ex)}</div><div class="lab-desc" data-ds></div><div data-ls></div><div data-ed hidden><textarea class="cpu-src" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" dir="ltr" rows="12" aria-label="${T('محرر البرنامج', 'Program editor')}"></textarea><div data-err></div><div class="btns"><button class="btn sm" data-act="load">${T('جمّع وشغّل', 'Assemble and run')}</button><button class="btn sm ghost" data-act="cancel">${T('إغلاق المحرر', 'Close the editor')}</button></div></div>`, { side: 1, k: 'prog', end: `<button class="btn sm ghost io-e" data-act="edit">${I('pen')} ${T('تعديل', 'Edit')}</button>` }) +
            card(T('تحديات البرمجة', 'Programming challenges'), '<div data-ch></div>', { pic: 'cpu', k: 'ch' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'io' }) +
            idea(T('المعالج لا يرى المفاتيح والمصابيح مباشرة، بل يتعامل مع أرقام منافذ. التعليمة IN تنسخ بايتًا من منفذ إلى المركّم A، والتعليمة OUT تنسخ A إلى منفذ. كل بت في البايت يقابل مفتاحًا أو مصباحًا واحدًا، والحلقة الدائمة تجعل البرنامج يراقب المفاتيح باستمرار. بهذه الطريقة تعمل الأجهزة التي فيها متحكم: الغسالة والمصعد وإشارة المرور.',
                'The processor does not see switches and lamps directly; it talks to port numbers. IN copies a byte from a port into the accumulator A, and OUT copies A to a port. Every bit of the byte matches one switch or lamp, and the endless loop keeps the program watching the switches. Devices with a controller work the same way: washing machines, lifts and traffic lights.'));
        const $ = q => body.querySelector(q), face = $('.lt-face'), pt = $('[data-pt]'), exp = $('[data-exp]'), ls = $('[data-ls]'), ed = $('[data-ed]'), src = $('.cpu-src'), errb = $('[data-err]');
        let tick = 0, led = -1, dsp = -1;
        face.innerHTML = ioFace();
        const live = () => cpu.running && IO.spd === 2;
        const paint = () => {   // اللوحة فقط: خفيفة لأنها تتحدث 20 مرة بالثانية
            if (led !== IO.led) { led = IO.led; face.querySelectorAll('[data-l]').forEach(g => g.classList.toggle('on', !!(led >> +g.getAttribute('data-l') & 1))); }
            if (dsp !== IO.dsp) { dsp = IO.dsp; $('[data-dsp]').innerHTML = dspSVG(); }
        };
        const ports = () => {
            const row = (p, n, v) => `<tr><td>${p}</td><td class="n">${n}</td><td class="mono">${v == null ? '—' : b8(v)}</td><td class="mono"><b>${v == null ? '—' : hx2(v) + 'H'}</b></td></tr>`;
            pt.innerHTML = `<table class="lab-tbl io-t">${row('IN 00H', T('المفاتيح', 'Switches'), IO.sw)}${row('A', T('المركّم', 'Accumulator'), cpu.r[7])}${row('OUT 01H', T('المصابيح', 'Lamps'), IO.led)}${row('OUT 02H', T('الشاشة', 'Display'), IO.dsp)}</table>` +
                (IO.bad != null ? `<p class="lab-err">${T(`المنفذ ${h2(IO.bad)} غير موصول بأي جهاز على هذه اللوحة.`, `Port ${h2(IO.bad)} is not connected to anything on this board.`)}</p>` : '');
        };
        const regs = () => `<div class="io-g">${reads([[hx2(cpu.r[0]), 'B'], [hx2(cpu.r[1]), 'C'], [hx(cpu.pc, 4), 'PC'], [`${cpu.f.Z} ${cpu.f.CY}`, 'Z CY']])}</div>`;
        const draw = () => {
            paint(); ports();
            face.classList.toggle('run', !!cpu.running);
            $('.lt-face [data-act="run"] .i').setAttribute('d', cpu.running ? 'M423 67V91M437 67V91' : 'M423 66L443 79L423 92Z');
            $('.lt-face [data-act="run"]').setAttribute('aria-label', cpu.running ? T('إيقاف', 'Pause') : T('تشغيل', 'Run'));
            $('.cpu-ctl [data-act="run"]').innerHTML = cpu.running ? `${IC.pause} ${T('إيقاف', 'Pause')}` : `${IC.play} ${T('تشغيل', 'Run')}`;
            if (live()) { if (exp.getAttribute('data-m') !== 'live') { exp.setAttribute('data-m', 'live'); exp.innerHTML = `<p class="lab-desc io-n">${T('البرنامج يعمل الآن بسرعة 400 تعليمة في الثانية. اختر «بطيء» أو اضغط «خطوة» لترى التعليمات واحدة بعد أخرى.', 'The program is running at 400 instructions a second. Choose “Slow” or press “Step” to see the instructions one by one.')}</p>`; list(); } }
            else { exp.setAttribute('data-m', ''); exp.innerHTML = expHTML(cpu) + regs(); list(); }
        };
        const list = () => { const o = ls.firstElementChild, y = o ? o.scrollTop : 0; ls.innerHTML = live() ? listHTML(Object.assign({}, cpu, { halted: true, lastPc: -1 })) : listHTML(cpu); if (y) ls.firstElementChild.scrollTop = y; };
        const stop = () => { if (cpu.running) { clearInterval(cpu.running); cpu.running = 0; } };
        const step = n => { for (let i = 0; i < n && !cpu.halted; i++) cpuTick(cpu); };
        const start = () => {
            stop();
            cpu.running = every(SPD[IO.spd][0], face, () => {
                step(SPD[IO.spd][1]); tick++;
                if (cpu.halted) { stop(); IO.on = false; draw(); } else if (live()) { paint(); if (tick % 5 === 0) ports(); } else draw();
            });
        };
        const showEx = () => {
            const e = EX.find(x => x.id === IO.ex);
            mark($('[data-ex]'), id => id === IO.ex);
            $('[data-ds]').innerHTML = e ? e.d : T('برنامجك أنت.', 'Your own program.');
            ed.hidden = !IO.edit; ls.hidden = IO.edit; $('[data-act="edit"]').hidden = IO.edit; $('[data-ds]').hidden = IO.edit;
        };
        const edit = (txt, to) => { IO.edit = true; if (txt != null) IO.txt = txt; src.value = IO.txt; errb.innerHTML = ''; showEx(); if (to) $('[data-k="prog"]').scrollIntoView({ block: 'start', behavior: smooth() }); };
        const shown = e => `<div class="lab-err">${e.map(x => `<div>${esc(x)}</div>`).join('')}</div>`;
        const load = txt => {   // يرجع الأخطاء، أو يحمّل البرنامج ويشغّله
            const e = ioLoad(txt);
            if (e) return e;
            const k = EX.find(x => x.src === txt);
            IO.ex = k ? k.id : 'my'; IO.on = true; exp.removeAttribute('data-m'); showEx(); start(); draw();
            return null;
        };
        const chal = () => {
            const c = CH[IO.ch], r = IO.res, v2 = v => (v == null ? '—' : c.p === 1 ? b8(v) : hx2(v));
            $('[data-ch]').innerHTML = `<div class="lt-pre io-k" dir="ltr">${CH.map((_, i) => `<button data-c="${i}"${i === IO.ch ? ' class="on"' : ''} aria-label="${T('التحدي', 'Challenge')} ${i + 1}${IO.done[i] ? ' ' + T('محلول', 'solved') : ''}">${i + 1}${IO.done[i] ? I('check', 14) : ''}</button>`).join('')}</div><p class="lab-desc">${c.t}</p>` +
                (IO.hint ? `<p class="lab-desc io-h">${I('bulb', 18)} <span>${c.h}</span></p>` : '') +
                (!r ? '' : r.errs ? shown(r.errs) : r.ok ? `<p class="msg ok">${T('صحيح! نجح برنامجك مع كل حالات المفاتيح.', 'Correct! Your program passed every switch setting.')}</p>`
                    : r.err ? shown([r.err]) : `<div class="lab-err"><div>${T('عندما تكون المفاتيح', 'With the switches at')} ${ltr(b8(r.v))}</div><div>${T('المطلوب', 'Expected')}: ${ltr(v2(r.want))}</div><div>${T('ناتج برنامجك', 'Your program gave')}: ${ltr(v2(r.got))}</div>${r.halt ? `<div>${T('توقف البرنامج بعد أول قراءة. أضف JMP إلى بدايته حتى يستمر في مراقبة المفاتيح.', 'The program stopped after its first reading. Add a JMP back to the start so it keeps watching the switches.')}</div>` : r.blink ? `<div>${T('القيمة تتبدل باستمرار ولا تستقر.', 'The value keeps changing and never settles.')}</div>` : ''}</div>`) +
                `<div class="btns"><button class="btn sm" data-act="check">${T('افحص برنامجي', 'Check my program')}</button><button class="btn sm ghost" data-act="begin">${T('ابدأ الكتابة', 'Start writing')}</button>${IO.hint ? `<button class="btn sm ghost" data-act="sol">${T('الحل', 'Solution')}</button>` : `<button class="btn sm ghost" data-act="hint">${T('تلميح', 'Hint')}</button>`}</div>`;
        };
        const act = (a, key) => {   // key: الضغطة من لوحة المفاتيح، فالتركيز يروح للمحرر ويرجع منه
            const c = CH[IO.ch];
            if (a === 'step') { stop(); IO.on = false; if (cpu.halted) toast(T('انتهى البرنامج. اضغط «إعادة» حتى يبدأ من جديد.', 'The program has finished. Press “Reset” to start again.')); else step(1); draw(); }
            else if (a === 'run') { if (cpu.running) { stop(); IO.on = false; } else { if (cpu.halted) ioReset(); IO.on = true; start(); } draw(); }
            else if (a === 'reset') { ioReset(); if (cpu.running) exp.removeAttribute('data-m'); draw(); }
            else if (a === 'edit') { edit(cpu.src); if (key) src.focus({ preventScroll: true }); }
            else if (a === 'cancel') { IO.edit = false; showEx(); if (key) $('[data-act="edit"]').focus({ preventScroll: true }); }
            else if (a === 'load') { const e = load(src.value); errb.innerHTML = e ? shown(e) : `<p class="lab-ok">${T('تم. البرنامج يعمل على اللوحة.', 'Done. The program is running on the board.')}</p>`; if (!e) IO.txt = src.value; }
            else if (a === 'begin') edit(chSrc(c, ['; …']), true);
            else if (a === 'hint') { IO.hint = true; chal(); }
            else if (a === 'sol') { const t = chSrc(c, c.s); IO.res = null; load(t); edit(t, true); chal(); }
            else if (a === 'check') {
                const t = IO.edit ? src.value : cpu.src;
                IO.res = ioTest(t, c);
                if (IO.res.ok) { IO.done[IO.ch] = 1; if (cpu.src !== t || !cpu.running) load(t); }
                chal();
            }
        };
        body.addEventListener('click', e => {
            const a = e.target.closest('[data-act]'), k = e.target.closest('[data-c]');
            if (a && a.closest('.lab-q')) return;   // أزرار السؤال إلها معالجها
            if (a) act(a.getAttribute('data-act'), !e.detail);
            else if (k) { IO.ch = +k.getAttribute('data-c'); IO.res = null; IO.hint = false; chal(); }
        });
        face.addEventListener('keydown', e => { const a = e.target.closest('[data-act]'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(a.getAttribute('data-act')); } });
        bindSwitches(face, id => {
            const b = +id, g = face.querySelector(`[data-in="${b}"]`);
            IO.sw ^= 1 << b;
            const v = IO.sw >> b & 1;
            g.classList.toggle('on', !!v); g.setAttribute('aria-checked', String(!!v)); g.querySelector('.v').textContent = v;
            ports();
        });
        bindSeg($('.cpu-speed'), v => { IO.spd = +v; if (cpu.running) start(); draw(); });
        bindPre($('[data-ex]'), id => { IO.edit = false; IO.ex = id; load(EX.find(x => x.id === id).src); });
        src.addEventListener('input', () => { IO.txt = src.value; });
        quizBox($('[data-quiz]'), IO.q, () => {
            const v = 1 + rnd(254), H = x => hx2(x & 255) + 'H', rev = parseInt(v.toString(2).padStart(8, '0').split('').reverse().join(''), 2), k = rnd(4), n = [...v.toString(2)].filter(x => x === '1').length;
            if (k === 0) return Object.assign({ h: `<p class="q">${T(`المفاتيح من S7 إلى S0 هي ${ltr(b8(v))}. ما قيمة A بعد ${ltr('IN 00H')}؟`, `The switches S7 to S0 are ${b8(v)}. What is A after IN 00H?`)}</p>`, why: eq(`${b8(v)} = <b>${H(v)}</b>`) }, mix(H(v), [H(rev), H(v ^ 255), H(v + 1), H(v - 1), H(v ^ 16)]));
            if (k === 1) return Object.assign({ h: `<p class="q">${T(`${ltr(`A = ${H(v)}`)} ثم نُفّذت ${ltr('OUT 01H')}. كم مصباحًا يضيء؟`, `A = ${H(v)}, then OUT 01H runs. How many lamps light up?`)}</p>`, why: eq(`${H(v)} = ${b8(v)}`) + `<p class="lab-desc">${T('كل بت قيمته 1 يضيء مصباحه.', 'Every bit that is 1 lights its lamp.')}</p>` }, mix(String(n), [n + 1, n - 1, 8 - n, n + 2, n - 2].filter(x => x >= 0 && x <= 8).map(String)));
            if (k === 2) return Object.assign({ h: `<p class="q">${T(`${ltr(`A = ${H(v)}`)}. ما قيمة A بعد ${ltr('ANI 0FH')}؟`, `A = ${H(v)}. What is A after ANI 0FH?`)}</p>`, why: eq(`${b8(v)} AND 0000 1111`) + eq(`= ${b8(v & 15)} = <b>${H(v & 15)}</b>`) }, mix(H(v & 15), [H(v & 240), H(v), H(v | 15), H(v ^ 15), H(v >> 4), H((v & 15) + 16), H((v & 15) ^ 1)]));
            const w = (v << 1 | v >> 7) & 255;
            return Object.assign({ h: `<p class="q">${T(`${ltr(`A = ${H(v)}`)}. ما قيمة A بعد ${ltr('RLC')}؟`, `A = ${H(v)}. What is A after RLC?`)}</p>`, why: eq(`${b8(v)} → <b>${b8(w)}</b> = ${H(w)}`) + `<p class="lab-desc">${T('كل بت ينتقل خانة إلى اليسار، والبت D7 يرجع إلى D0.', 'Every bit moves one place left, and D7 comes back at D0.')}</p>` }, mix(H(w), [H(v << 1), H(v >> 1 | v << 7), H(w ^ 1), H(v), H(w + 2)]));
        });
        cpu.running = 0;
        if (!cpu.prog) ioLoad(EX[0].src);
        if (IO.edit) src.value = IO.txt;
        showEx(); chal();
        if (IO.on && !cpu.halted) start();
        draw();
    }

    // ===================================================================== جدول أوامر 8085
    const CAT = { mv: T('نقل البيانات', 'Data transfer'), ar: T('الحساب', 'Arithmetic'), lg: T('المنطق', 'Logic'), br: T('القفز والاستدعاء', 'Jumps and calls'), st: T('المكدس', 'Stack'), io: T('الإدخال والتحكم', 'I/O and control') };
    const RS = ['B', 'C', 'D', 'E', 'H', 'L', 'M', 'A'], RP = ['B', 'D', 'H', 'SP'], CC = ['NZ', 'Z', 'NC', 'C', 'PO', 'PE', 'P', 'M'], CF = ['Z = 0', 'Z = 1', 'CY = 0', 'CY = 1', 'P = 0', 'P = 1', 'S = 0', 'S = 1'];
    const FL = ['S', 'Z', 'AC', 'P', 'CY'];
    // [الاسم، الصيغة، القسم، نمط الشفرة، الحجم، الزمن T، الزمن مع M، الأعلام S Z AC P CY (* تتغير، - ثابتة)، الرمز، الشرح]
    // حروف النمط: d الوجهة، s المصدر، p زوج السجلات، n رقم
    const INS = [], add = (k, tpl, c, pat, sz, t, tm, fl, sy, ar, en) => INS.push({ k, tpl, c, pat, sz, t, tm, fl, sy, d: T(ar, en) });
    add('MOV', 'MOV {d}, {s}', 'mv', '01dddsss', 1, '4', '7', '-----', 'r1 ← r2', 'انسخ محتوى المصدر r2 إلى الوجهة r1، ويبقى المصدر كما هو.', 'Copy the source r2 into the destination r1; the source does not change.');
    add('MVI', 'MVI {d}, {n}', 'mv', '00ddd110', 2, '7', '10', '-----', 'r ← n', 'ضع الرقم n مباشرة في السجل.', 'Put the number n straight into the register.');
    add('LXI', 'LXI {p}, {w}', 'mv', '00pp0001', 3, '10', '', '-----', 'rp ← nn', 'ضع رقمًا من 16 بتًا في زوج سجلات. تُستعمل كثيرًا لتجهيز عنوان في HL.', 'Put a 16-bit number into a register pair, often to prepare an address in HL.');
    add('LDA', 'LDA {w}', 'mv', '00111010', 3, '13', '', '-----', 'A ← [addr]', 'اقرأ بايتًا من الذاكرة إلى المركّم A.', 'Read a byte from memory into the accumulator A.');
    add('STA', 'STA {w}', 'mv', '00110010', 3, '13', '', '-----', '[addr] ← A', 'اكتب محتوى المركّم A في الذاكرة.', 'Write the accumulator A to memory.');
    add('LDAX', 'LDAX {p}', 'mv', '000p1010', 1, '7', '', '-----', 'A ← [rp]', 'اقرأ إلى A من العنوان الموجود في الزوج BC أو DE.', 'Read into A from the address held in BC or DE.');
    add('STAX', 'STAX {p}', 'mv', '000p0010', 1, '7', '', '-----', '[rp] ← A', 'اكتب A في العنوان الموجود في الزوج BC أو DE.', 'Write A to the address held in BC or DE.');
    add('LHLD', 'LHLD {w}', 'mv', '00101010', 3, '16', '', '-----', 'L ← [addr],  H ← [addr + 1]', 'اقرأ بايتين متتاليين من الذاكرة: الأول إلى L والثاني إلى H.', 'Read two bytes in a row from memory: the first into L, the second into H.');
    add('SHLD', 'SHLD {w}', 'mv', '00100010', 3, '16', '', '-----', '[addr] ← L,  [addr + 1] ← H', 'اكتب L ثم H في موقعين متتاليين من الذاكرة.', 'Write L then H to two places in a row in memory.');
    add('XCHG', 'XCHG', 'mv', '11101011', 1, '4', '', '-----', 'HL ↔ DE', 'بدّل محتوى الزوج HL مع الزوج DE.', 'Swap the contents of HL and DE.');
    add('ADD', 'ADD {s}', 'ar', '10000sss', 1, '4', '7', '*****', 'A ← A + r', 'اجمع السجل مع A، والناتج في A.', 'Add the register to A; the result stays in A.');
    add('ADI', 'ADI {n}', 'ar', '11000110', 2, '7', '', '*****', 'A ← A + n', 'اجمع الرقم n مع A.', 'Add the number n to A.');
    add('ADC', 'ADC {s}', 'ar', '10001sss', 1, '4', '7', '*****', 'A ← A + r + CY', 'اجمع السجل وعلم الحمل مع A. تفيد في جمع أعداد أكبر من بايت واحد.', 'Add the register and the carry flag to A. Used to add numbers longer than one byte.');
    add('ACI', 'ACI {n}', 'ar', '11001110', 2, '7', '', '*****', 'A ← A + n + CY', 'اجمع الرقم n وعلم الحمل مع A.', 'Add the number n and the carry flag to A.');
    add('SUB', 'SUB {s}', 'ar', '10010sss', 1, '4', '7', '*****', 'A ← A − r', 'اطرح السجل من A. إذا حدث استلاف يصبح علم الحمل 1.', 'Subtract the register from A. A borrow sets the carry flag.');
    add('SUI', 'SUI {n}', 'ar', '11010110', 2, '7', '', '*****', 'A ← A − n', 'اطرح الرقم n من A.', 'Subtract the number n from A.');
    add('SBB', 'SBB {s}', 'ar', '10011sss', 1, '4', '7', '*****', 'A ← A − r − CY', 'اطرح السجل وعلم الحمل من A. تفيد في طرح أعداد أكبر من بايت واحد.', 'Subtract the register and the carry flag from A. Used to subtract numbers longer than one byte.');
    add('SBI', 'SBI {n}', 'ar', '11011110', 2, '7', '', '*****', 'A ← A − n − CY', 'اطرح الرقم n وعلم الحمل من A.', 'Subtract the number n and the carry flag from A.');
    add('INR', 'INR {d}', 'ar', '00ddd100', 1, '4', '10', '****-', 'r ← r + 1', 'زد السجل بمقدار 1. علم الحمل لا يتغير.', 'Add 1 to the register. The carry flag does not change.');
    add('DCR', 'DCR {d}', 'ar', '00ddd101', 1, '4', '10', '****-', 'r ← r − 1', 'أنقص السجل بمقدار 1. تُستعمل مع JNZ لعدّ مرات الحلقة.', 'Subtract 1 from the register. Used with JNZ to count the turns of a loop.');
    add('INX', 'INX {p}', 'ar', '00pp0011', 1, '6', '', '-----', 'rp ← rp + 1', 'زد زوج السجلات بمقدار 1. لا يتغير أي علم.', 'Add 1 to the register pair. No flag changes.');
    add('DCX', 'DCX {p}', 'ar', '00pp1011', 1, '6', '', '-----', 'rp ← rp − 1', 'أنقص زوج السجلات بمقدار 1. لا يتغير أي علم، لذلك لا تكفي وحدها لإنهاء حلقة.', 'Subtract 1 from the register pair. No flag changes, so it cannot end a loop on its own.');
    add('DAD', 'DAD {p}', 'ar', '00pp1001', 1, '10', '', '----*', 'HL ← HL + rp', 'اجمع زوج السجلات مع HL، والناتج في HL.', 'Add the register pair to HL; the result stays in HL.');
    add('DAA', 'DAA', 'ar', '00100111', 1, '4', '', '*****', 'A ← BCD(A)', 'صحّح ناتج جمع عددين بترميز BCD: تُضاف 6 إلى كل خانة تجاوزت 9.', 'Correct the sum of two BCD numbers: 6 is added to each digit that passed 9.');
    add('ANA', 'ANA {s}', 'lg', '10100sss', 1, '4', '7', '**1*0', 'A ← A AND r', 'نفّذ AND بين كل بت في A ونظيره في السجل.', 'AND each bit of A with the matching bit of the register.');
    add('ANI', 'ANI {n}', 'lg', '11100110', 2, '7', '', '**1*0', 'A ← A AND n', 'نفّذ AND مع الرقم n. تفيد في إبقاء بتات معينة وتصفير الباقي.', 'AND with the number n. Used to keep some bits and clear the rest.');
    add('ORA', 'ORA {s}', 'lg', '10110sss', 1, '4', '7', '**0*0', 'A ← A OR r', 'نفّذ OR بين كل بت في A ونظيره في السجل.', 'OR each bit of A with the matching bit of the register.');
    add('ORI', 'ORI {n}', 'lg', '11110110', 2, '7', '', '**0*0', 'A ← A OR n', 'نفّذ OR مع الرقم n. تفيد في جعل بتات معينة 1.', 'OR with the number n. Used to set some bits to 1.');
    add('XRA', 'XRA {s}', 'lg', '10101sss', 1, '4', '7', '**0*0', 'A ← A XOR r', 'نفّذ XOR بين كل بت في A ونظيره في السجل. لذلك تصفّر XRA A المركّم ببايت واحد.', 'XOR each bit of A with the matching bit of the register. So XRA A clears the accumulator in one byte.');
    add('XRI', 'XRI {n}', 'lg', '11101110', 2, '7', '', '**0*0', 'A ← A XOR n', 'نفّذ XOR مع الرقم n. تفيد في قلب بتات معينة.', 'XOR with the number n. Used to flip some bits.');
    add('CMP', 'CMP {s}', 'lg', '10111sss', 1, '4', '7', '*****', 'A − r', 'قارن السجل مع A بلا تغييره. إذا تساويا فإن Z = 1، وإذا كان A أصغر فإن CY = 1.', 'Compare the register with A without changing A. Equal gives Z = 1; A smaller gives CY = 1.');
    add('CPI', 'CPI {n}', 'lg', '11111110', 2, '7', '', '*****', 'A − n', 'قارن الرقم n مع A بلا تغييره. إذا تساويا فإن Z = 1، وإذا كان A أصغر فإن CY = 1.', 'Compare the number n with A without changing A. Equal gives Z = 1; A smaller gives CY = 1.');
    add('RLC', 'RLC', 'lg', '00000111', 1, '4', '', '----*', 'A0 ← A7,  CY ← A7', 'دوّر بتات A خانة إلى اليسار: البت A7 يرجع إلى A0 ويُنسخ في CY.', 'Rotate A one place left: bit A7 comes back at A0 and is copied into CY.');
    add('RRC', 'RRC', 'lg', '00001111', 1, '4', '', '----*', 'A7 ← A0,  CY ← A0', 'دوّر بتات A خانة إلى اليمين: البت A0 يرجع إلى A7 ويُنسخ في CY.', 'Rotate A one place right: bit A0 comes back at A7 and is copied into CY.');
    add('RAL', 'RAL', 'lg', '00010111', 1, '4', '', '----*', 'A0 ← CY,  CY ← A7', 'دوّر A إلى اليسار من خلال علم الحمل: الحمل يدخل إلى A0، والبت A7 يخرج إلى الحمل.', 'Rotate A left through the carry: the carry enters at A0 and bit A7 leaves into the carry.');
    add('RAR', 'RAR', 'lg', '00011111', 1, '4', '', '----*', 'A7 ← CY,  CY ← A0', 'دوّر A إلى اليمين من خلال علم الحمل: الحمل يدخل إلى A7، والبت A0 يخرج إلى الحمل.', 'Rotate A right through the carry: the carry enters at A7 and bit A0 leaves into the carry.');
    add('CMA', 'CMA', 'lg', '00101111', 1, '4', '', '-----', 'A ← NOT A', 'اقلب كل بتات A، أي متمم 1.', 'Flip every bit of A, which is the 1’s complement.');
    add('CMC', 'CMC', 'lg', '00111111', 1, '4', '', '----*', 'CY ← NOT CY', 'اقلب علم الحمل.', 'Flip the carry flag.');
    add('STC', 'STC', 'lg', '00110111', 1, '4', '', '----1', 'CY ← 1', 'اجعل علم الحمل 1.', 'Set the carry flag to 1.');
    add('JMP', 'JMP {w}', 'br', '11000011', 3, '10', '', '-----', 'PC ← addr', 'اقفز إلى العنوان دائمًا.', 'Always jump to the address.');
    CC.forEach((c, i) => add('J' + c, `J${c} {w}`, 'br', '11' + i.toString(2).padStart(3, '0') + '010', 3, '7 / 10', '', '-----', `${CF[i]} : PC ← addr`, `اقفز إلى العنوان إذا كان ${CF[i]}، وإلا فأكمل إلى التعليمة التالية.`, `Jump to the address if ${CF[i]}; otherwise carry on with the next instruction.`));
    add('CALL', 'CALL {w}', 'br', '11001101', 3, '18', '', '-----', '[SP] ← PC,  PC ← addr', 'استدعِ برنامجًا فرعيًا: يُحفظ عنوان الرجوع في المكدس، ثم ينتقل التنفيذ إلى العنوان.', 'Call a subroutine: the return address is saved on the stack, then the program goes to the address.');
    CC.forEach((c, i) => add('C' + c, `C${c} {w}`, 'br', '11' + i.toString(2).padStart(3, '0') + '100', 3, '9 / 18', '', '-----', `${CF[i]} : CALL addr`, `استدعِ البرنامج الفرعي إذا كان ${CF[i]}، وإلا فأكمل إلى التعليمة التالية.`, `Call the subroutine if ${CF[i]}; otherwise carry on with the next instruction.`));
    add('RET', 'RET', 'br', '11001001', 1, '10', '', '-----', 'PC ← [SP]', 'ارجع من البرنامج الفرعي: يُسحب عنوان الرجوع من المكدس إلى PC.', 'Return from a subroutine: the return address is pulled from the stack into PC.');
    CC.forEach((c, i) => add('R' + c, 'R' + c, 'br', '11' + i.toString(2).padStart(3, '0') + '000', 1, '6 / 12', '', '-----', `${CF[i]} : RET`, `ارجع من البرنامج الفرعي إذا كان ${CF[i]}، وإلا فأكمل إلى التعليمة التالية.`, `Return from the subroutine if ${CF[i]}; otherwise carry on with the next instruction.`));
    add('RST', 'RST {q}', 'br', '11nnn111', 1, '12', '', '-----', 'CALL 8 × n', 'استدعاء قصير ببايت واحد إلى العنوان 8 × n.', 'A one-byte call to address 8 × n.');
    add('PCHL', 'PCHL', 'br', '11101001', 1, '6', '', '-----', 'PC ← HL', 'انقل HL إلى PC، فيستمر التنفيذ من العنوان الموجود في HL.', 'Move HL into PC, so the program goes on from the address in HL.');
    add('PUSH', 'PUSH {p}', 'st', '11pp0101', 1, '12', '', '-----', 'SP ← SP − 2,  [SP] ← rp', 'احفظ زوج السجلات في المكدس، وينقص SP بمقدار 2. الاسم PSW يعني A مع الأعلام.', 'Save the register pair on the stack; SP goes down by 2. PSW means A together with the flags.');
    add('POP', 'POP {p}', 'st', '11pp0001', 1, '10', '', '-----', 'rp ← [SP],  SP ← SP + 2', 'استرجع زوج السجلات من المكدس، ويزداد SP بمقدار 2. تتغير الأعلام فقط مع POP PSW.', 'Get the register pair back from the stack; SP goes up by 2. The flags change only with POP PSW.');
    add('XTHL', 'XTHL', 'st', '11100011', 1, '16', '', '-----', 'HL ↔ [SP]', 'بدّل HL مع آخر زوج محفوظ في المكدس.', 'Swap HL with the last pair saved on the stack.');
    add('SPHL', 'SPHL', 'st', '11111001', 1, '6', '', '-----', 'SP ← HL', 'انقل HL إلى مؤشر المكدس SP.', 'Move HL into the stack pointer SP.');
    add('IN', 'IN {n}', 'io', '11011011', 2, '10', '', '-----', 'A ← port', 'اقرأ بايتًا من منفذ إدخال إلى A.', 'Read a byte from an input port into A.');
    add('OUT', 'OUT {n}', 'io', '11010011', 2, '10', '', '-----', 'port ← A', 'أرسل محتوى A إلى منفذ إخراج.', 'Send A to an output port.');
    add('EI', 'EI', 'io', '11111011', 1, '4', '', '-----', '', 'اسمح بالمقاطعات بعد التعليمة التالية.', 'Allow interrupts after the next instruction.');
    add('DI', 'DI', 'io', '11110011', 1, '4', '', '-----', '', 'امنع المقاطعات كلها ما عدا TRAP.', 'Block every interrupt except TRAP.');
    add('HLT', 'HLT', 'io', '01110110', 1, '5', '', '-----', '', 'أوقف المعالج إلى أن تأتي مقاطعة أو يُعاد تشغيله.', 'Stop the processor until an interrupt or a reset.');
    add('NOP', 'NOP', 'io', '00000000', 1, '4', '', '-----', '', 'لا تفعل شيئًا. تفيد في تأخير قصير أو حجز مكان في الذاكرة.', 'Do nothing. Used for a short delay or to reserve a place in memory.');
    add('RIM', 'RIM', 'io', '00100000', 1, '4', '', '-----', '', 'اقرأ إلى A حالة المقاطعات والبت التسلسلي SID.', 'Read the interrupt state and the serial bit SID into A.');
    add('SIM', 'SIM', 'io', '00110000', 1, '4', '', '-----', '', 'اضبط من A أقنعة المقاطعات والبت التسلسلي SOD.', 'Set the interrupt masks and the serial bit SOD from A.');
    const fld = (b, pat, l) => { let v = 0; for (let i = 0; i < 8; i++) if (pat[i] === l) v = v << 1 | b >> 7 - i & 1; return v; };
    const setF = (b, pat, l, v) => { let k = pat.split('').filter(x => x === l).length; for (let i = 0; i < 8; i++) if (pat[i] === l) { k--; const m = 1 << 7 - i; b = v >> k & 1 ? b | m : b & ~m; } return b; };
    const MAP = [];   // الشفرة ← التعليمة
    INS.forEach(e => { e.of = []; for (let b = 0; b < 256; b++) if ([...e.pat].every((x, i) => x !== '0' && x !== '1' || +x === (b >> 7 - i & 1)) && !(e.k === 'MOV' && b === 0x76)) { MAP[b] = e; e.of.push(b); } });
    const pairs = e => (e.k === 'PUSH' || e.k === 'POP' ? ['B', 'D', 'H', 'PSW'] : e.pat.includes('pp') ? RP : ['B', 'D']);
    // نص التعليمة. by: البايتات كلها (وإذا بس الشفرة، تطلع n و addr مكان الأرقام)
    const asm = (e, by) => { const b = by[0]; return e.tpl.replace(/\{(\w)\}/g, (_, x) => (x === 'd' || x === 's' ? RS[fld(b, e.pat, x)] : x === 'p' ? pairs(e)[fld(b, e.pat, 'p')] : x === 'q' ? fld(b, e.pat, 'n') : by.length < 2 ? (x === 'n' ? (e.c === 'io' ? 'port' : 'n') : e.k === 'LXI' ? 'nn' : 'addr') : x === 'n' ? h2(by[1]) : h4(by[1] | by[2] << 8))); };
    const form = e => e.tpl.replace(/\{(\w)\}/g, (_, x) => (x === 'd' ? (e.tpl.includes('{s}') ? 'r1' : 'r') : x === 's' ? (e.tpl.includes('{d}') ? 'r2' : 'r') : x === 'p' ? 'rp' : x === 'w' ? (e.k === 'LXI' ? 'nn' : 'addr') : x === 'n' && e.c === 'io' ? 'port' : 'n'));

    // منفّذ كامل لتعليمة وحدة. s = {r [B C D E H L – A]، f [S Z AC P CY]، sp، pc، m ذاكرة، io منفذ}. seen: الأشياء اللي انقرأت أو تغيّرت
    function exec(by, s0) {
        const s = { r: s0.r.slice(), f: s0.f.slice(), sp: s0.sp, pc: s0.pc, m: Object.assign({}, s0.m), io: s0.io }, seen = new Set(), r = s.r, f = s.f, op = by[0], n = by[1], nn = by[1] | by[2] << 8;
        const rd = k => (seen.add(RS[k]), r[k]), wr = (k, v) => { seen.add(RS[k]); r[k] = v & 255; };
        const peek = a => { a &= 65535; seen.add('@' + a); return s.m[a] || 0; }, poke = (a, v) => { a &= 65535; seen.add('@' + a); s.m[a] = v & 255; };
        const HL = () => rd(4) << 8 | rd(5), g = k => (k === 6 ? peek(HL()) : rd(k)), w = (k, v) => (k === 6 ? poke(HL(), v) : wr(k, v));
        const SP = v => { seen.add('SP'); if (v != null) s.sp = v & 65535; return s.sp; }, PC = v => { seen.add('PC'); s.pc = v & 65535; };
        const rp = k => (k === 3 ? SP() : rd(k * 2) << 8 | rd(k * 2 + 1)), wp = (k, v) => { if (k === 3) SP(v); else { wr(k * 2, v >> 8); wr(k * 2 + 1, v); } };
        const fr = i => (seen.add('f' + i), f[i]), szp = v => { f[0] = v >> 7; f[1] = v ? 0 : 1; f[3] = par(v) ^ 1; };
        const push = v => { const a = SP(SP() - 2); poke(a + 1, v >> 8); poke(a, v); }, pop = () => { const a = SP(), v = peek(a) | peek(a + 1) << 8; SP(a + 2); return v; };
        const alu = (o, v) => {
            const a = rd(7);
            let x;
            if (o < 2) { const c = o ? fr(4) : 0; x = a + v + c; f[2] = +((a & 15) + (v & 15) + c > 15); f[4] = +(x > 255); }
            else if (o < 4 || o === 7) { const c = o === 3 ? fr(4) : 0; x = a - v - c; f[2] = +((a & 15) + (~v & 15) + 1 - c > 15); f[4] = +(x < 0); }
            else { x = o === 4 ? a & v : o === 5 ? a ^ v : a | v; f[4] = 0; f[2] = o === 4 ? 1 : 0; }
            x &= 255; szp(x);
            if (o !== 7) wr(7, x);
        };
        const cond = k => fr([1, 4, 3, 0][k >> 1]) === (k & 1);
        const x = op >> 6, y = op >> 3 & 7, z = op & 7, p = y >> 1, q = y & 1;
        s.pc += by.length;
        if (x === 1) { if (op !== 0x76) w(y, g(z)); }
        else if (x === 2) alu(y, g(z));
        else if (x === 0) {
            if (z === 1) { if (q) { const v = HL() + rp(p); f[4] = +(v > 65535); wp(2, v & 65535); } else wp(p, nn); }
            else if (z === 2) {
                if (y === 0 || y === 2) poke(rp(p), rd(7)); else if (y === 1 || y === 3) wr(7, peek(rp(p)));
                else if (y === 4) { poke(nn, rd(5)); poke(nn + 1, rd(4)); } else if (y === 5) { wr(5, peek(nn)); wr(4, peek(nn + 1)); }
                else if (y === 6) poke(nn, rd(7)); else wr(7, peek(nn));
            } else if (z === 3) wp(p, rp(p) + (q ? 65535 : 1) & 65535);
            else if (z === 4 || z === 5) { const v = g(y) + (z === 4 ? 1 : 255) & 255; w(y, v); szp(v); f[2] = +(z === 4 ? (v & 15) === 0 : (v & 15) !== 15); }
            else if (z === 6) w(y, n);
            else if (z === 7) {
                if (y === 6) { fr(4); f[4] = 1; } else if (y === 7) f[4] = fr(4) ^ 1;
                else if (y === 5) wr(7, rd(7) ^ 255);
                else if (y === 4) {
                    const a = rd(7);
                    let c = (a & 15) > 9 || fr(2) ? 6 : 0;
                    if (a > 0x99 || fr(4)) { c |= 0x60; f[4] = 1; }
                    f[2] = +((a & 15) + (c & 15) > 15); wr(7, a + c); szp(r[7]);
                } else { const a = rd(7), c = y > 1 ? fr(4) : 0, o = y & 1 ? a & 1 : a >> 7, i = y > 1 ? c : o; f[4] = o; wr(7, y & 1 ? a >> 1 | i << 7 : a << 1 | i); }
            }
        } else if (z === 0) { if (cond(y)) PC(pop()); else PC(s.pc); }
        else if (z === 1) {
            if (op === 0xC9) PC(pop()); else if (op === 0xE9) PC(HL()); else if (op === 0xF9) SP(HL());
            else if (!q) { const v = pop(); if (p === 3) { wr(7, v >> 8); f[0] = v >> 7 & 1; f[1] = v >> 6 & 1; f[2] = v >> 4 & 1; f[3] = v >> 2 & 1; f[4] = v & 1; } else wp(p, v); }
        } else if (z === 2) PC(cond(y) ? nn : s.pc);
        else if (z === 3) {
            if (op === 0xC3) PC(nn);
            else if (op === 0xE3) { const a = SP(), v = peek(a) | peek(a + 1) << 8, h = HL(); poke(a, h); poke(a + 1, h >> 8); wp(2, v); }
            else if (op === 0xEB) { const h = HL(), d = rp(1); wp(2, d); wp(1, h); }
            else if (op === 0xDB) { seen.add('io'); wr(7, s.io); } else if (op === 0xD3) { seen.add('io'); s.io = rd(7); }
        } else if (z === 4) { if (cond(y)) { push(s.pc); PC(nn); } else PC(s.pc); }
        else if (z === 5) {
            if (op === 0xCD) { push(s.pc); PC(nn); }
            else if (!q) push(p === 3 ? rd(7) << 8 | fr(0) << 7 | fr(1) << 6 | fr(2) << 4 | fr(3) << 2 | 2 | fr(4) : rp(p));
        } else if (z === 6) alu(y, n);
        else { push(s.pc); PC(y * 8); }
        return { s, seen };
    }
    const state = () => ({ r: [0xC6, 0x0F, 0x20, 0x60, 0x20, 0x50, 0, 0x3A], f: [0, 0, 0, 0, 0], sp: 0x2090, pc: 0x2000, m: { 0x2050: 0x7F, 0x2051: 0x21, 0x2060: 0x99, 0xC60F: 0x44, 0x2090: 0x34, 0x2091: 0x12 }, io: 0x5C });
    const RF = { cat: '', open: 'MOV', b: {}, s: state(), n: 5, q: {}, by: 0x3E, dis: '3E 05 06 03 80 32 50 20 76', find: '' };
    INS.forEach(e => { RF.b[e.k] = e.of[0]; });
    Object.assign(RF.b, { MOV: 0x47, MVI: 0x3E, LXI: 0x21, ADD: 0x80, INR: 0x3C, DCR: 0x05, INX: 0x23, DCX: 0x2B, RST: 0xCF, CMP: 0xB8, XRA: 0xAF });
    const shuffle = () => {   // أرقام ثانية للمثال
        const s = RF.s = state(), R = () => rnd(256);
        s.r = [R(), R(), 0x20, 0x60, 0x20, 0x50, 0, R()]; s.f = s.f.map(() => rnd(2)); s.io = R(); RF.n = R();
        s.m[0x2050] = R(); s.m[0x2051] = R(); s.m[0x2060] = R(); s.m[s.r[0] << 8 | s.r[1]] = R();
    };
    // قبل DAA لازم A تكون ناتج جمع رقمين BCD: 38 + 45 = 7DH
    const bcd = () => { const d = () => rnd(10) << 4 | rnd(10), a = RF.s.r[7] === 0x3A ? 0x38 : d(), b = RF.s.r[7] === 0x3A ? 0x45 : d(), o = exec([0xC6, b], Object.assign({}, RF.s, { r: [0, 0, 0, 0, 0, 0, 0, a] })).s; return { s: Object.assign({}, RF.s, { r: o.r, f: o.f }), a, b }; };
    const bytesOf = e => { const b = RF.b[e.k], w = e.k === 'LXI' ? 0x2050 : e.c === 'br' ? 0x2010 : 0x2050; return e.sz === 1 ? [b] : e.sz === 2 ? [b, e.c === 'io' ? (e.k === 'IN' ? 0 : 1) : RF.n] : [b, w & 255, w >> 8]; };
    let dKey = '', dRes = null;   // مثال DAA يبقى نفسه لحد ما يتبدل
    function detail(e) {
        const by = bytesOf(e), b = by[0], useM = e.tm && [...'ds'].some(l => e.pat.includes(l) && fld(b, e.pat, l) === 6), live = !['EI', 'DI', 'HLT', 'NOP', 'RIM', 'SIM'].includes(e.k);
        const opts = [...new Set(e.pat.replace(/[01]/g, ''))].map(l => {
            const list = l === 'p' ? pairs(e) : l === 'n' ? [0, 1, 2, 3, 4, 5, 6, 7] : RS;
            return `<div class="rf-o"><span>${l === 'd' && e.pat.includes('s') ? T('الوجهة r1', 'Destination r1') : l === 's' && e.pat.includes('d') ? T('المصدر r2', 'Source r2') : l === 'p' ? T('زوج السجلات', 'Register pair') : l === 'n' ? T('الرقم n', 'Number n') : T('السجل', 'Register')}</span><div dir="ltr">${list.map((t, i) => `<button data-l="${l}" data-v="${i}"${fld(b, e.pat, l) === i ? ' class="on"' : ''}${e.k === 'MOV' && setF(b, e.pat, l, i) === 0x76 ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>`;
        }).join('');
        const cc = e.c === 'br' && /^11[01]{3}(010|100|000)$/.test(e.pat) ? e.k.slice(1) : '';
        const bitsH = `<div class="rf-bits" dir="ltr">${[...e.pat].map((x, i) => { const v = x !== '0' && x !== '1' ? x : cc && i > 1 && i < 5 ? 'c' : '', first = v && (i === 0 || (cc ? i === 2 : e.pat[i - 1] !== x)), w = first ? (cc ? 3 : e.pat.split(x).length - 1) : 0; return `<i${v ? ` class="${v}"` : ''}>${b >> 7 - i & 1}${first ? `<u style="--w:${w}">${cc || (x === 'p' ? pairs(e) : x === 'n' ? '01234567' : RS)[fld(b, e.pat, x)]}</u>` : ''}</i>`; }).join('')}<b>= ${hx2(b)}H</b></div>`;
        let h = `<p class="lab-desc">${e.d}</p>${e.sy ? eq(e.sy) : ''}${opts}<h5>${T('شفرة التعليمة', 'Instruction code')}</h5>${bitsH}` +
            reads([[by.map(hx2).join(' '), T('البايتات', 'Bytes')], [String(e.sz), T('الحجم بالبايت', 'Size in bytes')], [(useM ? e.tm : e.t) + ' T', T('زمن التنفيذ', 'Time')]]);
        const pop = e.k === 'POP' && b === 0xF1, fl = pop ? '*****' : e.fl;
        let ex = null;
        if (live) {
            const key = e.k + '|' + RF.s.r.join();
            if (e.k === 'DAA' && dKey !== key) { dKey = key; dRes = bcd(); }
            const s0 = e.k === 'DAA' ? dRes.s : RF.s;
            ex = Object.assign({ s0 }, exec(by, s0));
        }
        h += `<h5>${T('الأعلام', 'Flags')}</h5><div class="rf-fl" dir="ltr">${FL.map((n, i) => { const c = fl[i], rdF = ex && ex.seen.has('f' + i); return `<div class="${c !== '-' ? 'ch' : rdF ? 'rd' : ''}"><b>${n}</b><span>${!ex || (c === '-' && !rdF) ? '–' : ex.s0.f[i] === ex.s.f[i] ? ex.s.f[i] : `${ex.s0.f[i]} → ${ex.s.f[i]}`}</span><small>${c === '*' ? T('يتغير', 'changes') : c === '-' ? (rdF ? T('يُقرأ', 'read') : T('ثابت', 'same')) : T('دائمًا', 'always') + ' ' + c}</small></div>`; }).join('')}</div>`;
        if (ex) {
            const { s0, s, seen } = ex, rows = [], R = (n, a, z) => rows.push(`<tr${a !== z ? ' class="on"' : ''}><td>${n}</td><td>${a}</td><td><b>${z}</b></td></tr>`);
            [7, 0, 1, 2, 3, 4, 5].forEach(k => { if (seen.has(RS[k])) R(RS[k], h2(s0.r[k]), h2(s.r[k])); });
            if (seen.has('SP')) R('SP', h4(s0.sp), h4(s.sp));
            if (seen.has('PC')) R('PC', h4(s0.pc), h4(s.pc));
            [...seen].filter(x => x[0] === '@').map(x => +x.slice(1)).sort((a, z) => a - z).forEach(a => R(`[${h4(a)}]`, h2(s0.m[a] || 0), h2(s.m[a] || 0)));
            if (seen.has('io')) R(`port ${h2(by[1])}`, e.k === 'IN' ? h2(s0.io) : '—', h2(s.io));
            const note = e.k === 'DAA' ? T(`جُمع العددان ${ltr(`${hx2(dRes.a)} + ${hx2(dRes.b)}`)} بالثنائي فكان الناتج ${h2(s0.r[7])}، وبعد التصحيح صار ${ltr((s.f[4] ? '1' : '') + hx2(s.r[7]))}.`, `${hx2(dRes.a)} + ${hx2(dRes.b)} added in binary gave ${h2(s0.r[7])}; after the correction it is ${(s.f[4] ? '1' : '') + hx2(s.r[7])}.`)
                : cc ? (s.pc === s0.pc + e.sz ? T('الشرط غير متحقق، فيكمل البرنامج إلى التعليمة التالية.', 'The condition does not hold, so the program goes on to the next instruction.') : T('الشرط متحقق.', 'The condition holds.')) : '';
            h += `<h5>${T('مثال', 'Example')}</h5>${eq(asm(e, by), 'sm')}${rows.length ? `<table class="lab-tbl rf-t" dir="ltr"><tr><th></th><th>${T('قبل', 'Before')}</th><th>${T('بعد', 'After')}</th></tr>${rows.join('')}</table>` : ''}${note ? `<p class="faint">${note}</p>` : ''}<div class="btns"><button class="btn sm ghost" data-act="mix">${I('undo')} ${T('أرقام أخرى', 'Other numbers')}</button></div>`;
        }
        return `<div class="rf-d c-${e.c}" data-d><div class="rf-h"><b class="ltr">${form(e)}</b><span>${CAT[e.c]}</span></div>${h}</div>`;
    }
    const norm = s => s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
    const plain = s => s.replace(/<[^>]+>/g, '');
    INS.forEach(e => { e.find = norm(`${e.k} ${CAT[e.c]} ${plain(e.d)} ${e.sy}`); });
    function refTab(body) {
        body.innerHTML = card('', `<label class="lt-f"><span class="lt-fl">${T('ابحث باسم التعليمة أو عملها أو شفرتها', 'Search by name, action or code')}</span><span class="lt-in"><input class="inp rf-q" type="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="24" value="${esc(RF.find)}" placeholder="${T('مثل: ADD أو قفز أو 3E', 'e.g. ADD, jump or 3E')}"></span></label><div class="lt-pre rf-c">${[['', T('الكل', 'All')]].concat(Object.entries(CAT)).map(([k, t]) => `<button data-cat="${k}" class="${k ? 'c-' + k : ''}${k === RF.cat ? ' on' : ''}">${t}</button>`).join('')}</div>`, { cls: 'lab-ctl' }) +
            '<div data-g></div><div class="card lt-card rf-w" data-w data-side></div>' + card(T('كيف تقرأ الجدول؟', 'How to read the table'), `<table class="lab-tbl rf-k"><tr><td>r</td><td>${T('أحد السجلات B C D E H L A، أو M وهو موقع الذاكرة الذي عنوانه في HL', 'One of B C D E H L A, or M, the memory location whose address is in HL')}</td></tr><tr><td>rp</td><td>${T('زوج سجلات: B يعني BC، و D يعني DE، و H يعني HL، أو SP', 'A register pair: B means BC, D means DE, H means HL, or SP')}</td></tr><tr><td>n</td><td>${T('رقم من بايت واحد', 'A one-byte number')}</td></tr><tr><td>addr</td><td>${T('عنوان من بايتين، يُكتب البايت الأدنى أولًا', 'A two-byte address, low byte first')}</td></tr><tr><td>T</td><td>${T('نبضة ساعة واحدة. عند 3 MHz تساوي 0.33 µs', 'One clock period; at 3 MHz it is 0.33 µs')}</td></tr></table>`, { cls: 'lab-res' }) +
            card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'ref' }) +
            idea(T('المعالج لا يفهم الأسماء مثل ADD، بل يفهم رقمًا من بايت واحد يسمى شفرة التعليمة. لكل تعليمة نمط ثابت من البتات، والبتات الباقية تحدد السجل. مثلًا نمط MOV يبدأ بـ 01، ثم ثلاثة بتات للوجهة، ثم ثلاثة للمصدر.', 'The processor does not understand names like ADD; it understands a one-byte number called the instruction code. Each instruction has a fixed bit pattern, and the remaining bits choose the register. MOV, for example, starts with 01, then three bits for the destination and three for the source.'));
        const g = body.querySelector('[data-g]'), inp = body.querySelector('input'), aside = body.querySelector('[data-w]'), wide = window.matchMedia('(min-width: 1024px)');
        const place = to => {   // التفاصيل تنفتح تحت سطر الزر نفسه، وعلى الحاسبة بالعمود الثاني
            const old = body.querySelector('[data-d]'), e = INS.find(x => x.k === RF.open), btn = e && g.querySelector(`[data-m="${e.k}"]`);
            if (old) old.remove();
            g.querySelectorAll('[data-m]').forEach(x => { x.classList.toggle('on', x === btn); x.setAttribute('aria-expanded', String(x === btn)); });
            aside.hidden = !btn || !wide.matches;
            if (!btn) return;
            if (wide.matches) { aside.innerHTML = detail(e); return; }
            let at = btn;
            while (at.nextElementSibling && at.nextElementSibling.offsetTop === btn.offsetTop) at = at.nextElementSibling;
            at.insertAdjacentHTML('afterend', detail(e));
            if (to) { const r = btn.getBoundingClientRect(); if (r.top < 90 || r.top > innerHeight * 0.45) window.scrollBy({ top: r.top - 110, behavior: smooth() }); }
        };
        const list = () => {
            const q = norm(RF.find.trim()), hex = /^(0?[0-9a-f]{2})h?$/.exec(q), code = hex ? parseInt(hex[1], 16) : -1, byCode = code >= 0 && code < 256 && MAP[code] && !INS.some(e => e.k.toLowerCase() === q) ? MAP[code] : null;
            const L = INS.filter(e => (!RF.cat || e.c === RF.cat) && (!q || e === byCode || e.find.includes(q))).sort((a, b) => (b === byCode) - (a === byCode) || (q && (b.k.toLowerCase() === q) - (a.k.toLowerCase() === q)));
            if (byCode) { RF.b[byCode.k] = code; RF.open = byCode.k; } else if (q && L.length && !L.some(e => e.k === RF.open)) RF.open = L[0].k;
            else if (!q && RF.cat && !L.some(e => e.k === RF.open)) RF.open = L[0].k;
            g.innerHTML = L.length ? Object.keys(CAT).map(c => { const M = L.filter(e => e.c === c); return M.length ? `<div class="card lt-card rf-s c-${c}"><h4 class="lt-h"><span>${CAT[c]}</span><small>${M.length}</small></h4><div class="rf-g" dir="ltr">${M.map(e => `<button data-m="${e.k}">${e.k}</button>`).join('')}</div></div>` : ''; }).join('') : card('', `<p class="lab-desc">${T('لا توجد تعليمة بهذا الاسم. جرّب كلمة مثل «جمع» أو «قفز»، أو شفرة مثل 3E.', 'No instruction matches. Try a word such as “add” or “jump”, or a code such as 3E.')}</p>`);
            place();
        };
        inp.addEventListener('input', () => { RF.find = inp.value; list(); });
        body.addEventListener('click', ev => {
            const c = ev.target.closest('[data-cat]'), m = ev.target.closest('[data-m]'), o = ev.target.closest('[data-l]'), a = ev.target.closest('[data-act="mix"]');
            if (c) { RF.cat = c.getAttribute('data-cat'); body.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x === c)); list(); }
            else if (m) { const k = m.getAttribute('data-m'); RF.open = RF.open === k ? '' : k; place(true); }
            else if (o) { const e = INS.find(x => x.k === RF.open); RF.b[e.k] = setF(RF.b[e.k], e.pat, o.getAttribute('data-l'), +o.getAttribute('data-v')); const at = [o.getAttribute('data-l'), o.getAttribute('data-v')]; place(); const n = body.querySelector(`[data-l="${at[0]}"][data-v="${at[1]}"]`); if (n) n.focus({ preventScroll: true }); }
            else if (a) { shuffle(); place(); const n = body.querySelector('[data-act="mix"]'); if (n) n.focus({ preventScroll: true }); }
        });
        let w = 0;
        if (window.ResizeObserver) new ResizeObserver(() => { if (g.isConnected && g.clientWidth !== w) { w = g.clientWidth; place(); } }).observe(g);   // دار الجهاز أو تغيّر عرض النافذة
        quizBox(body.querySelector('[data-quiz]'), RF.q, () => {
            const k = rnd(3), sym = INS.filter(e => e.sy && e.c !== 'br' && e.c !== 'io'), e = pick(k === 0 ? sym : INS.filter(x => x.c !== 'io' && !/^[JCR](NZ|Z|NC|C|PO|PE|P|M)$/.test(x.k)));
            if (k === 0) return Object.assign({ h: `<p class="q">${T('أي تعليمة تنفّذ هذه العملية؟', 'Which instruction does this?')}</p>${eq(e.sy)}`, why: `<p class="lab-desc">${ltr(`<b>${form(e)}</b>`)}: ${e.d}</p>` }, mix(e.k, sym.filter(x => x.c === e.c && x.sy !== e.sy).map(x => x.k).sort(() => Math.random() - 0.5)));
            if (k === 1) return Object.assign({ h: `<p class="q">${T(`كم بايتًا تحتل التعليمة ${ltr(form(e))} في الذاكرة؟`, `How many bytes does ${form(e)} take in memory?`)}</p>`, why: `<p class="lab-desc">${e.sz === 1 ? T('شفرة التعليمة فقط، فالسجل مذكور داخلها.', 'Just the instruction code; the register is part of it.') : e.sz === 2 ? T('بايت للشفرة وبايت للرقم n.', 'One byte for the code and one for the number n.') : T('بايت للشفرة وبايتان للعنوان أو الرقم.', 'One byte for the code and two for the address or number.')}</p>` }, { o: ['1', '2', '3'], ok: e.sz - 1 });
            const G = [['*****', T('كل الأعلام', 'All the flags')], ['----*', T('علم الحمل CY فقط', 'Only the carry flag CY')], ['****-', T('كل الأعلام ما عدا الحمل', 'All except the carry')], ['-----', T('لا يتغير أي علم', 'No flag changes')]], it = pick(INS.filter(x => G.some(y => y[0] === x.fl) && x.k !== 'POP' && x.c !== 'br' && x.c !== 'io')), r = G.findIndex(y => y[0] === it.fl);
            return { h: `<p class="q">${T(`أي الأعلام تتغير بعد ${ltr(form(it))}؟`, `Which flags change after ${form(it)}?`)}</p>`, o: G.map(x => x[1]), ok: r, why: `<p class="lab-desc">${it.d}</p>` };
        });
        list();
    }
    // خريطة الشفرات: 256 بايت بألوان الأقسام، وفك شفرة برنامج مكتوب بالبايتات
    function mapTab(body) {
        const cells = [...Array(17)].map((_, r) => [...Array(17)].map((_, c) => { if (!r || !c) return `<i>${r ? hx(r - 1, 1) : c ? hx(c - 1, 1) : ''}</i>`; const b = (r - 1) * 16 + c - 1, e = MAP[b]; return `<button data-b="${b}"${e ? ` class="c-${e.c}"` : ''} aria-label="${hx2(b)}H ${e ? asm(e, [b]) : ''}"><span>${e ? e.k : ''}</span></button>`; }).join('')).join('');
        body.innerHTML = card('', `<div class="rf-m" dir="ltr">${cells}</div><div class="rf-c rf-lg">${Object.entries(CAT).map(([k, t]) => `<span class="c-${k}">${t}</span>`).join('')}</div>`, { cls: 'lab-ctl' }) + '<div class="card lt-card lab-res" data-i></div>' +
            card(T('فكّ شفرة برنامج', 'Decode a program'), `<label class="lt-f"><span class="lt-fl">${T('اكتب بايتات البرنامج بالست عشري', 'Type the program bytes in hex')}</span><span class="lt-in"><input class="inp ltr dg-in" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="140" value="${esc(RF.dis)}"></span></label>${preChips([['3E 05 06 03 80 32 50 20 76', T('جمع عددين', 'Add two numbers')], ['06 05 05 C2 02 20 76', T('حلقة عدّ', 'A counting loop')], ['21 50 20 7E 23 86 23 77 76', T('عناوين في HL', 'Addresses in HL')]], RF.dis)}<div data-o></div>`, { side: 1 }) +
            idea(T('الجدول منظم: الشفرات من 40 إلى 7F كلها MOV، ومن 80 إلى BF حساب ومنطق مع المركّم، ثمانية أعمدة لثمانية سجلات. لهذا يستطيع المعالج فك الشفرة بدائرة منطقية بسيطة. الخانات الفارغة شفرات لا تستعملها 8085 رسميًا.', 'The table is orderly: codes 40 to 7F are all MOV, and 80 to BF are arithmetic and logic with the accumulator, eight columns for eight registers. That is why a simple logic circuit can decode them. The empty cells are codes the 8085 does not officially use.'));
        const info = body.querySelector('[data-i]'), o = body.querySelector('[data-o]'), inp = body.querySelector('input');
        const show = () => {
            const e = MAP[RF.by];
            body.querySelectorAll('.rf-m button').forEach(x => x.classList.toggle('on', +x.getAttribute('data-b') === RF.by));
            info.innerHTML = `<h4 class="lt-h"><span>${ltr(hx2(RF.by) + 'H')}${e ? ' = ' + ltr(asm(e, [RF.by])) : ''}</span></h4><p class="lab-desc">${e ? e.d : T('شفرة غير مستعملة في 8085.', 'This code is not used by the 8085.')}</p>` + (e ? `<div class="btns"><button class="btn sm ghost" data-act="open">${T('تفاصيل التعليمة ومثال', 'Details and an example')}</button></div>` : '');
        };
        const dec = () => {
            const t = RF.dis.toUpperCase().replace(/[^0-9A-F]+/g, ' ').trim(), by = t ? t.split(' ').flatMap(x => (x.length > 2 ? x.match(/.{1,2}/g) : [x])).map(x => parseInt(x, 16)).filter(x => x >= 0 && x < 256).slice(0, 48) : [];
            let a = 0, h = '';
            while (a < by.length) {
                const e = MAP[by[a]], n = e ? e.sz : 1, L = by.slice(a, a + n), ok = e && L.length === n;
                h += `<div class="cpu-pl"><span class="ad">${hx(0x2000 + a, 4)}</span><span class="by">${L.map(hx2).join(' ')}</span><span class="tx">${ok ? esc(asm(e, L)) : e ? `<em>${T('ينقصها بايت', 'a byte is missing')}</em>` : '<em>?</em>'}</span></div>`;
                a += n;
            }
            o.innerHTML = h ? `<div class="cpu-list ltr rf-l">${h}</div><p class="faint">${T('فُرض أن البرنامج يبدأ من العنوان 2000H.', 'The program is assumed to start at 2000H.')}</p>` : '';
            mark(body, id => id === RF.dis);
        };
        body.addEventListener('click', ev => {
            const b = ev.target.closest('[data-b]'), a = ev.target.closest('[data-act="open"]');
            if (b) { RF.by = +b.getAttribute('data-b'); show(); }
            else if (a) { const e = MAP[RF.by]; RF.b[e.k] = RF.by; RF.open = e.k; RF.cat = ''; RF.find = ''; const t = body.parentNode.querySelector('.lab-pick [data-x="l"]'); if (t) { t.click(); const d = document.querySelector('.rf-g [data-m].on'); if (d) d.scrollIntoView({ block: 'center' }); } }
        });
        inp.addEventListener('input', () => { RF.dis = inp.value; dec(); });
        bindPre(body, id => { RF.dis = id; inp.value = id; dec(); });
        show(); dec();
    }
    S.rf = 'l';
    const REFS = [['l', T('الأوامر', 'Instructions'), refTab], ['m', T('خريطة الشفرات', 'Code map'), mapTab]];
    window.Lab.add({ io: ioPage, ref: body => subPage(body, 'rf', REFS.map(x => [x[0], x[1]]), (b, id) => (REFS.find(x => x[0] === id) || REFS[0])[2](b)) });
    window.Lab.cp = { MAP, INS, exec, state, EX, CH, chSrc, ioTest, asm, assemble, MEM };   // للفحص
})();
