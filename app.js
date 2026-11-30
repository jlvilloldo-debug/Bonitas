'use strict';
/*LOGIC-START*/
const Logic = (() => {
  const CATS = ['estudio', 'trabajo', 'hogar', 'familia', 'salud', 'ocio', 'yo'];
  const LEGACY_CAT = { facu: 'estudio', empleo: 'trabajo', comida: 'hogar', vida: 'hogar' };
  const CAT_COLOR = { estudio: 'facu', trabajo: 'empleo', hogar: 'comida', familia: 'familia', salud: 'salud', ocio: 'ocio', yo: 'yo' };
  const CAT_NAME = { estudio: 'Estudio', trabajo: 'Trabajo', hogar: 'Hogar', familia: 'Familia', salud: 'Salud', ocio: 'Ocio', yo: 'Para mí' };
  const catOf = v => pick(typeof v === 'string' && LEGACY_CAT[v] ? LEGACY_CAT[v] : v, CATS, 'ocio');
  const WEIGHTS = ['liviana', 'media', 'pesada'];
  const ENERGIES = ['alta', 'media', 'baja'];
  const KINDS = ['flor', 'arbol'];
  const MEALS = ['desayuno', 'almuerzo', 'merienda', 'cena', 'snack'];
  const ACTIVITY_LEVELS = { poca: 1.2, moderada: 1.375, mucha: 1.55 };
  const MAX_TEXT = 120;
  const MAX_ITEMS = 1500;
  const MAX_GOALS = 60;
  const MAX_STEPS = 30;
  const MAX_WEEKGOALS = 300;
  const ID_RE = /^[a-z0-9]{6,24}$/;
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

  function uid() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint8Array(12); crypto.getRandomValues(buf);
      for (const b of buf) out += chars[b % 36];
    } else { for (let i = 0; i < 12; i++) out += chars[Math.floor(Math.random() * 36)]; }
    return out;
  }
  const pad = n => String(n).padStart(2, '0');
  function dateToStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isDateStr(s) {
    if (typeof s !== 'string') return false;
    const m = DATE_RE.exec(s); if (!m) return false;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (y < 2000 || y > 2200 || mo < 1 || mo > 12 || d < 1) return false;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }
  function parse(s) { const m = DATE_RE.exec(s); return Date.UTC(+m[1], +m[2] - 1, +m[3]); }
  function fromUTC(ms) { const d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(s, n) { return fromUTC(parse(s) + n * 86400000); }
  function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function weekday(s) { return new Date(parse(s)).getUTCDay(); }
  function weekStart(s) { const wd = weekday(s); return addDays(s, wd === 0 ? -6 : 1 - wd); }
  function weekDates(s) { const st = weekStart(s); return Array.from({ length: 7 }, (_, i) => addDays(st, i)); }

  function cleanText(s, max) {
    if (typeof s !== 'string') return '';
    // eslint-disable-next-line no-control-regex
    const t = s.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '')
      .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').trim();
    return Array.from(t).slice(0, max || MAX_TEXT).join('').trim(); // corta por caracteres completos (no parte emojis)
  }
  const arr = v => Array.isArray(v) ? v : [];
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const pick = (v, list, def) => (typeof v === 'string' && list.includes(v)) ? v : def;
  const num = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0) ? Math.min(v, 1e14) : 0;
  const inRange = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

  function sanitizeState(raw) {
    const out = { version: 2, updatedAt: 0, name: '', sound: true, showNumbers: true, energy: null, tasks: [], goals: [], weekGoals: [], blooms: [], recent: [], examples: false,
      profile: { age: 0, height: 0, weight: 0, activity: 'poca' }, meals: [], acts: [], water: [], screen: [], appCats: {}, pet: null, petInviteHidden: false,
      calorias: false, checkins: [], cycle: { starts: [], periodLen: 5, symptoms: [] }, reading: { list: [], log: [], goal: 60 }, hardDay: '' };
    if (!obj(raw)) return out;
    out.calorias = raw.calorias === true;
    out.hardDay = isDateStr(raw.hardDay) ? raw.hardDay : '';
    const ckSeen = new Set(), int = (v, lo, hi) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi) ? v : 0;
    for (const c of arr(raw.checkins).slice(-400)) {
      if (!obj(c) || !isDateStr(c.date) || ckSeen.has(c.date)) continue; ckSeen.add(c.date);
      out.checkins.push({ date: c.date, mood: int(c.mood, 1, 5), stress: int(c.stress, 1, 3), sleepH: int(c.sleepH, 3, 12), sleepQ: int(c.sleepQ, 1, 3), bed: pick(c.bed, ['temprano', 'normal', 'tarde'], '') });
    }
    out.checkins.sort((a, b) => a.date < b.date ? -1 : 1);
    if (obj(raw.cycle)) {
      const cy = raw.cycle;
      out.cycle.starts = [...new Set(arr(cy.starts).filter(isDateStr))].sort().slice(-36);
      out.cycle.periodLen = int(cy.periodLen, 2, 10) || 5;
      const sySeen = new Set();
      for (const x of arr(cy.symptoms).slice(-400)) {
        if (!obj(x) || !isDateStr(x.date) || sySeen.has(x.date)) continue; sySeen.add(x.date);
        const sy = [...new Set(arr(x.s).filter(v => SYMPTOMS.includes(v)))];
        if (sy.length) out.cycle.symptoms.push({ date: x.date, s: sy });
      }
    }
    if (obj(raw.reading)) {
      const rd = raw.reading, rSeen = new Set();
      for (const b of arr(rd.list).slice(0, 300)) {
        if (!obj(b)) continue; const titulo = cleanText(b.titulo, 80); if (!titulo) continue;
        let id = typeof b.id === 'string' && (/^b\d{2}$/.test(b.id) || ID_RE.test(b.id)) && !rSeen.has(b.id) ? b.id : uid();
        rSeen.add(id);
        out.reading.list.push({ id, titulo, autor: cleanText(b.autor, 60), estado: pick(b.estado, ['quiero', 'leyendo', 'leido'], 'quiero') });
      }
      for (const l of arr(rd.log).slice(-400)) { if (obj(l) && isDateStr(l.date) && int(l.min, 1, 300)) out.reading.log.push({ date: l.date, min: l.min }); }
      out.reading.goal = [30, 60, 120, 180].includes(rd.goal) ? rd.goal : 60;
    }
    out.petInviteHidden = raw.petInviteHidden === true;
    out.pet = sanitizePet(raw.pet);
    const seen = new Set();
    const fixId = id => { let v = (typeof id === 'string' && ID_RE.test(id) && !seen.has(id)) ? id : uid(); while (seen.has(v)) v = uid(); seen.add(v); return v; };
    out.updatedAt = num(raw.updatedAt);
    out.name = cleanText(raw.name, 30);
    out.sound = raw.sound !== false;
    out.showNumbers = raw.showNumbers !== false;
    out.examples = raw.examples === true;
    if (obj(raw.energy) && isDateStr(raw.energy.date) && ENERGIES.includes(raw.energy.level)) out.energy = { date: raw.energy.date, level: raw.energy.level };
    if (obj(raw.profile)) {
      const p = raw.profile;
      out.profile = {
        age: (inRange(p.age, 10, 100) && Number.isInteger(p.age)) ? p.age : 0,
        height: inRange(p.height, 120, 220) ? Math.round(p.height) : 0,
        weight: inRange(p.weight, 30, 250) ? Math.round(p.weight * 10) / 10 : 0,
        activity: pick(p.activity, Object.keys(ACTIVITY_LEVELS), 'poca'),
      };
    }
    for (const t of arr(raw.tasks).slice(-MAX_ITEMS)) {
      if (!obj(t)) continue;
      const text = cleanText(t.text); if (!text || !isDateStr(t.date)) continue;
      out.tasks.push({ id: fixId(t.id), text, date: t.date, cat: catOf(t.cat), weight: pick(t.weight, WEIGHTS, 'media'),
        time: (typeof t.time === 'string' && TIME_RE.test(t.time)) ? t.time : '',
        done: t.done === true, doneDate: (t.done === true && isDateStr(t.doneDate)) ? t.doneDate : '',
        carried: t.carried === true, created: num(t.created), ex: t.ex === true, prio: t.prio === true });
    }
    const prioCount = {};
    for (const t of out.tasks) { if (!t.prio) continue; prioCount[t.date] = (prioCount[t.date] || 0) + 1; if (prioCount[t.date] > 3) t.prio = false; }
    for (const g of arr(raw.goals).slice(0, MAX_GOALS)) {
      if (!obj(g)) continue;
      const text = cleanText(g.text); if (!text) continue;
      const steps = [];
      for (const st of arr(g.steps).slice(0, MAX_STEPS)) {
        if (!obj(st)) continue; const sx = cleanText(st.text); if (!sx) continue;
        steps.push({ id: fixId(st.id), text: sx, done: st.done === true });
      }
      out.goals.push({ id: fixId(g.id), text, cat: catOf(g.cat), due: isDateStr(g.due) ? g.due : '', steps, ex: g.ex === true });
    }
    for (const w of arr(raw.weekGoals).slice(-MAX_WEEKGOALS)) {
      if (!obj(w)) continue; const text = cleanText(w.text); if (!text || !isDateStr(w.week)) continue;
      out.weekGoals.push({ id: fixId(w.id), text, week: weekStart(w.week), done: w.done === true, ex: w.ex === true });
    }
    for (const b of arr(raw.blooms).slice(-MAX_ITEMS)) {
      if (!obj(b) || !isDateStr(b.date)) continue;
      out.blooms.push({ id: fixId(b.id), src: (typeof b.src === 'string' && ID_RE.test(b.src)) ? b.src : '', date: b.date, cat: catOf(b.cat), kind: pick(b.kind, KINDS, 'flor'), ex: b.ex === true });
    }
    for (const m of arr(raw.meals).slice(-MAX_ITEMS)) {
      if (!obj(m) || !isDateStr(m.date)) continue;
      const name = cleanText(m.name, 60); if (!name) continue;
      if (!(inRange(m.kcal, 0, 3000))) continue;
      out.meals.push({ id: fixId(m.id), date: m.date, name, kcal: Math.round(m.kcal), meal: pick(m.meal, MEALS, 'snack'), ex: m.ex === true });
    }
    for (const a of arr(raw.acts).slice(-MAX_ITEMS)) {
      if (!obj(a) || !isDateStr(a.date)) continue;
      const name = cleanText(a.name, 60); if (!name) continue;
      if (!inRange(a.minutes, 1, 600) || !inRange(a.kcal, 0, 5000)) continue;
      out.acts.push({ id: fixId(a.id), date: a.date, name, minutes: Math.round(a.minutes), kcal: Math.round(a.kcal), ex: a.ex === true });
    }
    const wdates = new Set();
    for (const w of arr(raw.water).slice(-400)) {
      if (!obj(w) || !isDateStr(w.date) || wdates.has(w.date) || typeof w.count !== 'number' || !Number.isFinite(w.count)) continue;
      wdates.add(w.date); out.water.push({ date: w.date, count: Math.max(0, Math.min(20, Math.round(w.count))) });
    }
    out.recent = arr(raw.recent).filter(x => typeof x === 'string' && /^[a-z0-9]{1,8}$/.test(x)).slice(-12);
    // Tiempo en el celu: a la nube solo van totales por día, nunca nombres de apps
    const sdates = new Set();
    for (const d of arr(raw.screen).slice(-120)) {
      if (!obj(d) || !isDateStr(d.date) || sdates.has(d.date)) continue;
      sdates.add(d.date);
      const mins = v => (typeof v === 'number' && Number.isFinite(v)) ? Math.max(0, Math.min(1440, Math.round(v))) : 0;
      out.screen.push({ date: d.date, ocio: mins(d.ocio), prod: mins(d.prod), otro: mins(d.otro) });
    }
    if (obj(raw.appCats)) {
      let n = 0;
      for (const k of Object.keys(raw.appCats)) {
        if (n >= 300) break;
        if (PKG_RE.test(k) && SCREEN_CATS.includes(raw.appCats[k])) { out.appCats[k] = raw.appCats[k]; n++; }
      }
    }
    return out;
  }

  // Poda lo viejo ya cumplido (más de un año) para que los datos no crezcan sin fin.
  function pruneOld(state, today) {
    const limit = addDays(today, -365);
    const before = state.tasks.length + state.meals.length + state.acts.length + state.blooms.length + state.weekGoals.length;
    state.tasks = state.tasks.filter(t => !(t.done && t.date < limit));
    state.meals = state.meals.filter(m => m.date >= limit);
    state.acts = state.acts.filter(a => a.date >= limit);
    state.blooms = state.blooms.filter(b => b.date >= limit);
    state.weekGoals = state.weekGoals.filter(w => w.week >= limit);
    return before - (state.tasks.length + state.meals.length + state.acts.length + state.blooms.length + state.weekGoals.length);
  }

  function orderTasks(tasks, energy) {
    const rankHigh = { pesada: 0, media: 1, liviana: 2 };
    const rankLow = { liviana: 0, media: 1, pesada: 2 };
    const rank = energy === 'alta' ? rankHigh : energy === 'baja' ? rankLow : null;
    return tasks.map((t, i) => ({ t, i })).sort((a, b) => {
      if (a.t.done !== b.t.done) return a.t.done ? 1 : -1;
      if (!a.t.done && rank) { const d = rank[a.t.weight] - rank[b.t.weight]; if (d) return d; }
      const ta = a.t.time || '99:99', tb = b.t.time || '99:99';
      if (ta !== tb) return ta < tb ? -1 : 1;
      if (a.t.created !== b.t.created) return (a.t.created || 0) - (b.t.created || 0);
      return a.i - b.i;
    }).map(x => x.t);
  }

  function rollover(tasks, today) {
    let moved = 0;
    const out = tasks.map(t => {
      if (!t.done && t.date < today) { moved++; return Object.assign({}, t, { date: today, carried: true }); }
      return t;
    });
    return { tasks: out, moved };
  }

  function goalProgress(goal) {
    const steps = arr(goal && goal.steps);
    const total = steps.length, done = steps.filter(s => s && s.done).length;
    return { done, total, pct: total ? Math.round(done / total * 100) : 0 };
  }

  function pushRecent(recent, id) { return recent.filter(x => x !== id).concat(id).slice(-12); }

  function pickPhrase(phrases, ctx, recent, rand) {
    ctx = ctx || {}; recent = recent || []; rand = rand || Math.random;
    const want = [];
    if (ctx.kind === 'meta') want.push('meta');
    else {
      if (ctx.energy === 'baja' || ctx.energy === 'alta') want.push(ctx.energy);
      if (ctx.cat) want.push(ctx.cat);
      if (typeof ctx.tag === 'string') want.push(ctx.tag);
      if (ctx.weight === 'pesada') want.push('pesada');
      if (typeof ctx.hour === 'number') { if (ctx.hour < 11) want.push('manana'); if (ctx.hour >= 20) want.push('noche'); }
    }
    const fresh = phrases.filter(p => !recent.includes(p.id));
    const specific = fresh.filter(p => p.tags.some(tg => want.includes(tg)));
    const general = fresh.filter(p => p.tags.includes('any'));
    const r = rand();
    let pool;
    if (specific.length && (r < 0.7 || !general.length)) pool = specific;
    else if (general.length) pool = general;
    else if (fresh.length) pool = fresh;
    else pool = phrases;
    return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  }

  function weekSummary(state, today) {
    const ws = weekStart(today), we = addDays(ws, 6);
    const byCat = {}; CATS.forEach(c => { byCat[c] = 0; });
    let total = 0, trees = 0;
    for (const b of state.blooms) {
      if (b.date < ws || b.date > we) continue;
      total++; byCat[b.cat]++; if (b.kind === 'arbol') trees++;
    }
    return { total, trees, byCat };
  }

  // ---- Alimentación y movimiento (valores aproximados de referencia) ----
  function kcalBurned(met, kg, minutes) {
    if (!(typeof met === 'number' && Number.isFinite(met) && met > 0)) return 0;
    const w = (typeof kg === 'number' && Number.isFinite(kg) && kg >= 30 && kg <= 250) ? kg : 60;
    const m = (typeof minutes === 'number' && Number.isFinite(minutes)) ? Math.max(0, Math.min(600, minutes)) : 0;
    return Math.round(met * w * m / 60);
  }
  function dailyNeed(p) {
    if (!obj(p) || !(p.age >= 18) || !(p.height > 0) || !(p.weight > 0)) return null;
    const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age - 161; // Mifflin-St Jeor, mujeres
    return Math.round(bmr * (ACTIVITY_LEVELS[p.activity] || 1.2));
  }
  function dayBalance(state, date) {
    const eaten = state.meals.filter(m => m.date === date).reduce((a, m) => a + m.kcal, 0);
    const burned = state.acts.filter(a => a.date === date).reduce((a, x) => a + x.kcal, 0);
    const personalNeed = dailyNeed(state.profile);
    const need = personalNeed || 2000;
    return { eaten, burned, need, used: need + burned, personal: !!personalNeed };
  }

  const FOODS = [
    ['f01', 'Café con leche', '1 taza (250 ml)', 120], ['f02', 'Mate amargo', '1 termo', 10], ['f03', 'Medialuna de manteca', '1 unidad', 170],
    ['f04', 'Tostada de pan blanco', '1 rebanada', 70], ['f05', 'Tostada integral', '1 rebanada', 65], ['f06', 'Queso crema', '1 cucharada', 40],
    ['f07', 'Mermelada', '1 cucharada', 50], ['f08', 'Dulce de leche', '1 cucharada', 65], ['f09', 'Manteca', '1 cucharadita', 35],
    ['f10', 'Yogur con frutas', '1 pote (190 g)', 160], ['f11', 'Avena', '3 cucharadas (30 g)', 115], ['f12', 'Huevo', '1 unidad', 75],
    ['f13', 'Galletitas de agua', '3 unidades', 60], ['f14', 'Alfajor de chocolate', '1 unidad', 220], ['f15', 'Barra de cereal', '1 unidad', 95],
    ['f16', 'Factura', '1 unidad', 200], ['f17', 'Tostado de jamón y queso', '1 unidad', 350], ['f18', 'Té sin azúcar', '1 taza', 2],
    ['f19', 'Banana', '1 mediana', 105], ['f20', 'Manzana', '1 mediana', 95], ['f21', 'Naranja', '1 mediana', 60],
    ['f22', 'Frutillas', '1 taza', 50], ['f23', 'Mandarina', '1 unidad', 45], ['f24', 'Milanesa de carne al horno', '1 mediana', 300],
    ['f25', 'Milanesa de pollo al horno', '1 mediana', 280], ['f26', 'Empanada de carne al horno', '1 unidad', 280], ['f27', 'Pizza de muzzarella', '1 porción', 280],
    ['f28', 'Fideos con salsa de tomate', '1 plato', 420], ['f29', 'Arroz blanco', '1 taza cocido', 205], ['f30', 'Ensalada mixta', '1 plato', 50],
    ['f31', 'Aceite', '1 cucharada', 120], ['f32', 'Pechuga de pollo a la plancha', '150 g', 250], ['f33', 'Bife de carne', '150 g', 300],
    ['f34', 'Asado', '1 porción (200 g)', 550], ['f35', 'Choripán', '1 unidad', 450], ['f36', 'Hamburguesa casera con pan', '1 unidad', 450],
    ['f37', 'Tarta de verdura', '1 porción', 300], ['f38', 'Puré de papa', '1 taza', 230], ['f39', 'Papas fritas', '1 porción mediana', 370],
    ['f40', 'Guiso de lentejas', '1 plato', 350], ['f41', 'Sopa de verduras', '1 plato', 90], ['f42', 'Sándwich de jamón y queso', '1 unidad', 300],
    ['f43', 'Ñoquis con salsa', '1 plato', 420], ['f44', 'Sushi', '6 piezas', 250], ['f45', 'Wok de verduras con pollo', '1 plato', 350],
    ['f46', 'Verduras al vapor', '1 plato', 80], ['f47', 'Calabaza al horno', '1 porción', 80], ['f48', 'Agua', '1 vaso', 0],
    ['f49', 'Gaseosa común', '1 vaso (350 ml)', 150], ['f50', 'Gaseosa light', '1 vaso', 2], ['f51', 'Cerveza', '1 lata (473 ml)', 200],
    ['f52', 'Vino', '1 copa', 125], ['f53', 'Jugo de naranja exprimido', '1 vaso', 110], ['f54', 'Chocolate', '1 barrita (25 g)', 135],
    ['f55', 'Helado', '1/4 kg', 500], ['f56', 'Frutos secos', '1 puñado (30 g)', 180], ['f57', 'Papas chips', '1 bolsita (40 g)', 210],
    ['f58', 'Pan francés', '1 mignon (50 g)', 135],
  ].map(([id, name, portion, kcal]) => ({ id, name, portion, kcal }));

  const ACTIVITIES = [
    ['a01', 'Caminar', 3.5], ['a02', 'Caminar rápido', 4.3], ['a03', 'Trotar', 7.0], ['a04', 'Correr', 9.8], ['a05', 'Bici de paseo', 4.0],
    ['a06', 'Bici a fondo', 8.0], ['a07', 'Gym con pesas', 5.0], ['a08', 'Funcional', 8.0], ['a09', 'Yoga', 2.5], ['a10', 'Pilates', 3.0],
    ['a11', 'Bailar', 5.0], ['a12', 'Zumba', 6.5], ['a13', 'Natación', 6.0], ['a14', 'Limpiar la casa', 3.3], ['a15', 'Subir escaleras', 4.0],
    ['a16', 'Hockey o fútbol', 7.0], ['a17', 'Patinar', 7.0],
  ].map(([id, name, met]) => ({ id, name, met }));

  const MENU_COMBOS = {
    desayuno: [['f01', 'f04', 'f06', 'f21'], ['f01', 'f05', 'f05', 'f06', 'f20'], ['f10', 'f11', 'f19'], ['f01', 'f12', 'f12', 'f05'], ['f01', 'f03', 'f03', 'f21'],
      ['f02', 'f05', 'f05', 'f08', 'f19'], ['f01', 'f17', 'f20'], ['f10', 'f11', 'f19', 'f56'], ['f01', 'f05', 'f05', 'f12', 'f12', 'f06', 'f19'], ['f01', 'f17', 'f10'], ['f01', 'f17', 'f10', 'f19']],
    almuerzo: [['f32', 'f30', 'f31', 'f29'], ['f25', 'f38', 'f30'], ['f28', 'f30', 'f21'], ['f45', 'f20'], ['f37', 'f30', 'f31', 'f20'], ['f24', 'f38', 'f30', 'f31'],
      ['f33', 'f39', 'f30'], ['f40', 'f58', 'f21'], ['f43', 'f30', 'f31', 'f22'], ['f24', 'f29', 'f30', 'f31', 'f19'], ['f36', 'f30', 'f31', 'f20'], ['f34', 'f30', 'f31', 'f58'],
      ['f28', 'f32', 'f30', 'f31'], ['f24', 'f39', 'f30', 'f31', 'f21'], ['f34', 'f30', 'f31', 'f58', 'f53'], ['f28', 'f24', 'f30', 'f31']],
    merienda: [['f02', 'f13', 'f06', 'f21'], ['f10', 'f19'], ['f01', 'f05', 'f05', 'f07'], ['f02', 'f15', 'f20'], ['f01', 'f16', 'f23'], ['f10', 'f11', 'f22'],
      ['f01', 'f42'], ['f56', 'f20', 'f02'], ['f01', 'f17'], ['f10', 'f11', 'f19', 'f56']],
    cena: [['f41', 'f37'], ['f32', 'f46', 'f31'], ['f26', 'f26', 'f30'], ['f27', 'f27', 'f30'], ['f45', 'f22'], ['f44', 'f30', 'f21'], ['f33', 'f47', 'f30', 'f31'],
      ['f25', 'f46', 'f38'], ['f28', 'f41'], ['f36', 'f30', 'f31'], ['f24', 'f38', 'f30', 'f31'], ['f36', 'f39', 'f30'], ['f33', 'f38', 'f30', 'f31', 'f20']],
  };
  const MENU_SHARE = { desayuno: 0.25, almuerzo: 0.35, merienda: 0.15, cena: 0.25 };
  const foodById = id => FOODS.find(f => f.id === id);

  function proposeMenu(target, rand) {
    rand = rand || Math.random;
    let tg = (typeof target === 'number' && Number.isFinite(target) && target > 0) ? target : 2000;
    tg = Math.max(1500, Math.min(3200, Math.round(tg)));
    const meals = {}; let total = 0;
    for (const meal of Object.keys(MENU_SHARE)) {
      const goal = tg * MENU_SHARE[meal];
      const ranked = MENU_COMBOS[meal].map(c => { const items = c.map(foodById); const sum = items.reduce((a, f) => a + f.kcal, 0); return { items, sum, d: Math.abs(sum - goal) }; })
        .sort((a, b) => a.d - b.d);
      const ch = ranked[Math.min(ranked.length - 1, Math.floor(rand() * 2))];
      meals[meal] = { items: ch.items, kcal: ch.sum }; total += ch.sum;
    }
    return { target: tg, meals, total };
  }

  // ---- Tiempo en el celu ----
  const PKG_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+){1,10}$/;
  const SCREEN_CATS = ['ocio', 'prod', 'otro'];
  const APP_CATALOG = {
    ocio: ['com.instagram.android', 'com.instagram.barcelona', 'com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.google.android.youtube',
      'com.facebook.katana', 'com.facebook.lite', 'com.twitter.android', 'com.snapchat.android', 'com.netflix.mediaclient', 'com.spotify.music',
      'com.mercadolibre', 'com.disney.disneyplus', 'com.amazon.avod.thirdpartyclient', 'com.wbd.stream', 'com.hbo.hbonow', 'com.pinterest',
      'com.reddit.frontpage', 'tv.twitch.android.app', 'com.einnovation.temu', 'com.zzkko', 'com.alibaba.aliexpresshd', 'com.supercell.clashroyale',
      'com.king.candycrushsaga', 'com.roblox.client', 'com.tinder', 'com.bumble.app', 'com.pedidosya', 'com.rappi.client', 'com.star.android',
      'com.google.android.apps.youtube.music', 'com.shazam.android', 'com.mojang.minecraftpe', 'com.mercadopago.wallet.games'],
    prod: ['com.google.android.apps.classroom', 'com.moodle.moodlemobile', 'com.microsoft.teams', 'com.google.android.apps.docs.editors.docs',
      'com.google.android.apps.docs.editors.sheets', 'com.google.android.apps.docs.editors.slides', 'com.google.android.apps.docs',
      'com.microsoft.office.word', 'com.microsoft.office.excel', 'com.microsoft.office.powerpoint', 'com.microsoft.office.officehubrow',
      'com.google.android.gm', 'com.microsoft.office.outlook', 'com.google.android.calendar', 'us.zoom.videomeetings', 'com.google.android.apps.meetings',
      'com.google.android.apps.tachyon', 'notion.id', 'com.duolingo', 'com.linkedin.android', 'com.adobe.reader', 'com.google.android.keep',
      'com.Slack', 'com.google.android.apps.translate', 'org.khanacademy.android', 'com.canva.editor', 'com.microsoft.todos', 'com.todoist',
      'com.trello', 'com.google.android.apps.tasks', 'com.quizlet.quizletandroid', 'com.photomath.mathsolver', 'com.wolfram.android.alpha',
      'com.google.android.apps.bard', 'com.openai.chatgpt', 'com.anthropic.claude', 'com.microsoft.math', 'ar.bonita.app'],
  };
  const BROWSERS = ['com.android.chrome', 'org.mozilla.firefox', 'com.sec.android.app.sbrowser', 'com.opera.browser', 'com.microsoft.emmx',
    'com.brave.browser', 'com.opera.mini.native', 'com.mi.globalbrowser', 'com.huawei.browser', 'com.duckduckgo.mobile.android'];
  const CATALOG_MAP = (() => { const m = new Map(); for (const c of Object.keys(APP_CATALOG)) for (const p of APP_CATALOG[c]) m.set(p, c); return m; })();
  function isBrowser(pkg) { return BROWSERS.includes(pkg); }
  function classifyApp(pkg, overrides) {
    if (typeof pkg !== 'string') return 'otro';
    if (obj(overrides) && Object.prototype.hasOwnProperty.call(overrides, pkg) && SCREEN_CATS.includes(overrides[pkg])) return overrides[pkg];
    if (CATALOG_MAP.has(pkg)) return CATALOG_MAP.get(pkg);
    if (/(^|\.)(game|games|juego|juegos)(\.|$)/i.test(pkg)) return 'ocio';
    return 'otro';
  }
  function sanitizeUso(raw) {
    if (!obj(raw) || !Array.isArray(raw.apps)) return [];
    const out = [], seen = new Set();
    for (const a of raw.apps.slice(0, 200)) {
      if (!obj(a) || typeof a.pkg !== 'string' || !PKG_RE.test(a.pkg) || seen.has(a.pkg)) continue;
      if (typeof a.ms !== 'number' || !Number.isFinite(a.ms) || a.ms <= 0 || a.ms > 8 * 86400000) continue;
      seen.add(a.pkg);
      out.push({ pkg: a.pkg, nombre: cleanText(a.nombre, 40) || a.pkg, ms: Math.round(a.ms) });
    }
    return out.sort((x, y) => y.ms - x.ms);
  }
  function summarizeUso(apps, overrides) {
    const r = { ocio: 0, prod: 0, otro: 0, total: 0, apps: [] };
    for (const a of apps) { const cat = classifyApp(a.pkg, overrides); r[cat] += a.ms; r.total += a.ms; r.apps.push(Object.assign({}, a, { cat })); }
    r.apps.sort((x, y) => y.ms - x.ms);
    return r;
  }
  function fmtDur(ms) {
    if (!(ms > 0)) return '0 min';
    const m = Math.floor(ms / 60000);
    if (m < 1) return '< 1 min';
    const hh = Math.floor(m / 60), mm = m % 60;
    return hh ? (mm ? `${hh} h ${mm} min` : `${hh} h`) : `${mm} min`;
  }
  function dayRange(d) { const p = d.split('-').map(Number); const a = new Date(p[0], p[1] - 1, p[2]).getTime(); const b = new Date(p[0], p[1] - 1, p[2] + 1).getTime(); return [a, b]; }

  // ---- Ciclo, check-in, cruces y resumen semanal ----
  const SYMPTOMS = ['colicos', 'hinchazon', 'dolor_cabeza', 'sensibilidad', 'acne', 'antojos', 'cansancio', 'flujo_abundante'];
  function cycleStats(cy) {
    const st = (cy && cy.starts) || [], lens = [];
    for (let i = 1; i < st.length; i++) { const d = daysBetween(st[i - 1], st[i]); if (d >= 15 && d <= 60) lens.push(d); }
    const last = lens.slice(-6);
    return { len: last.length ? Math.round(last.reduce((a, b) => a + b, 0) / last.length) : 28, samples: last.length };
  }
  function cycleInfo(cy, date) {
    if (!cy || !Array.isArray(cy.starts) || !cy.starts.length || !isDateStr(date)) return null;
    const prev = cy.starts.filter(d => d <= date); if (!prev.length) return null;
    const start = prev[prev.length - 1], len = cycleStats(cy).len, pl = cy.periodLen || 5;
    const day = daysBetween(start, date) + 1, ov = len - 14;
    let phase;
    if (day <= pl) phase = 'menstrual';
    else if (day > len) phase = 'esperando';
    else if (day >= ov - 1 && day <= ov + 1) phase = 'ovulatoria';
    else if (day < ov - 1) phase = 'folicular';
    else if (day > len - 5) phase = 'premenstrual';
    else phase = 'lutea';
    const nextStart = addDays(start, len);
    return { day, len, phase, start, nextStart, daysToNext: daysBetween(date, nextStart) };
  }
  const PHASE_INFO = {
    menstrual: { nombre: 'Menstruación', emoji: '🩸', tip: 'Muchas personas tienen menos energía estos días: agenda liviana, calorcito y mimos.' },
    folicular: { nombre: 'Fase folicular', emoji: '🌱', tip: 'Suele subir la energía: buen momento para arrancar cosas nuevas.' },
    ovulatoria: { nombre: 'Ovulación', emoji: '✨', tip: 'Energía social en alza: ideal para reuniones, presentaciones o ver amigas.' },
    lutea: { nombre: 'Fase lútea', emoji: '🍂', tip: 'Buen momento para cerrar pendientes y ordenar.' },
    premenstrual: { nombre: 'Premenstrual', emoji: '🌙', tip: 'Puede aparecer más cansancio o sensibilidad: priorizá lo importante y descansá.' },
    esperando: { nombre: 'Por venir', emoji: '⏳', tip: 'Tu período podría llegar en estos días. Si ya llegó, anotalo.' },
  };
  const checkinOf = (st, d) => st.checkins.find(c => c.date === d) || null;
  function dayInsight(st, date) {
    const ck = checkinOf(st, date), info = cycleInfo(st.cycle, date), r = [];
    if (ck && ck.sleepH && ck.sleepH <= 5) r.push('dormiste poco');
    if (ck && ck.stress === 3) r.push('venís con mucho estrés');
    if (ck && ck.mood && ck.mood <= 2) r.push('tu ánimo está bajo');
    if (info && (info.phase === 'premenstrual' || info.phase === 'menstrual')) r.push(info.phase === 'menstrual' ? 'estás menstruando' : 'estás en tu fase premenstrual');
    if (!r.length) return null;
    const list = r.length === 1 ? r[0] : r.slice(0, -1).join(', ') + ' y ' + r[r.length - 1];
    return { liviana: true, text: list.charAt(0).toUpperCase() + list.slice(1) + ': hoy conviene una agenda liviana. Elegí solo lo importante 💛' };
  }
  function burnoutAlert(st, date) {
    for (let i = 0; i < 3; i++) { const c = checkinOf(st, addDays(date, -i)); if (!c || !c.sleepH || c.sleepH > 6 || c.stress < 2) return false; }
    return true;
  }
  function weekReport(st, date) {
    const ws = weekStart(date), we = addDays(ws, 6), inW = d => d >= ws && d <= we;
    const done = st.tasks.filter(t => t.done && inW(t.doneDate || t.date));
    const byCat = {}; for (const t of done) byCat[t.cat] = (byCat[t.cat] || 0) + 1;
    const topCat = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])[0] || '';
    const ck = st.checkins.filter(c => inW(c.date));
    const avg = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : 0;
    return { done: done.length, byCat, topCat, flowers: st.blooms.filter(b => inW(b.date)).length,
      sleepAvg: avg(ck.filter(c => c.sleepH).map(c => c.sleepH)), moodAvg: avg(ck.filter(c => c.mood).map(c => c.mood)),
      stressDays: ck.filter(c => c.stress === 3).length, readMin: weekReadingMinutes(st, date), checkins: ck.length };
  }
  // Datos sensibles (ciclo, sueño, ánimo): solo en el dispositivo
  const LOCAL_ONLY = ['cycle', 'checkins'];
  function cloudCopy(st) { const c = Object.assign({}, st); for (const k of LOCAL_ONLY) delete c[k]; return c; }
  function mergeLocalSensitive(remote, local) { const m = Object.assign({}, remote); for (const k of LOCAL_ONLY) m[k] = local[k]; return m; }

  // ---- Libros ----
  const BOOK_TIPOS = ['autoayuda', 'novela', 'cuentos', 'ensayo', 'poesia', 'grafica'];
  const BOOK_ANIMOS = ['bajon', 'ansiosa', 'motivada', 'tranquila', 'curiosa', 'romantica'];
  const BOOKS = [
    ['b01', 'Hábitos atómicos', 'James Clear', 'autoayuda', ['motivada'], true, 'Cambios chiquitos que suman a lo grande. Capítulos cortos y prácticos.'],
    ['b02', 'El poder del ahora', 'Eckhart Tolle', 'autoayuda', ['ansiosa', 'tranquila'], false, 'Para bajar el ruido de la cabeza y volver al presente.'],
    ['b03', 'Los cuatro acuerdos', 'Miguel Ruiz', 'autoayuda', ['tranquila', 'motivada', 'ansiosa'], true, 'Cuatro ideas simples para vivir más liviana. Se lee en una tarde.'],
    ['b04', 'El hombre en busca de sentido', 'Viktor Frankl', 'autoayuda', ['bajon', 'curiosa'], true, 'Encontrar sentido incluso en lo más difícil. Corto y profundo.'],
    ['b05', 'Mujeres que corren con los lobos', 'Clarissa Pinkola Estés', 'ensayo', ['curiosa', 'motivada'], false, 'Cuentos y mitos para reconectar con tu fuerza.'],
    ['b06', 'Inteligencia emocional', 'Daniel Goleman', 'autoayuda', ['curiosa', 'ansiosa'], false, 'Entender lo que sentís para manejarlo mejor.'],
    ['b07', 'Mindset: la actitud del éxito', 'Carol Dweck', 'autoayuda', ['motivada'], false, 'Por qué creer que podés aprender cambia todo.'],
    ['b08', 'El arte de no amargarse la vida', 'Rafael Santandreu', 'autoayuda', ['ansiosa', 'bajon'], false, 'Herramientas para no hacer un drama de cada cosa.'],
    ['b09', 'Encuentra tu persona vitamina', 'Marian Rojas Estapé', 'autoayuda', ['bajon', 'curiosa'], false, 'Los vínculos que nos hacen bien, explicados con ciencia y calidez.'],
    ['b10', 'Cómo hacer que te pasen cosas buenas', 'Marian Rojas Estapé', 'autoayuda', ['ansiosa', 'motivada'], false, 'Cómo el estrés afecta al cuerpo y qué hacer al respecto.'],
    ['b11', 'Ikigai', 'Héctor García y Francesc Miralles', 'autoayuda', ['tranquila', 'curiosa'], true, 'La razón de ser según la isla de las personas más longevas.'],
    ['b12', 'Los dones de la imperfección', 'Brené Brown', 'autoayuda', ['bajon', 'ansiosa'], true, 'Soltar la perfección y abrazarte como sos.'],
    ['b13', 'Quiérete mucho, maltrátate poco', 'Walter Riso', 'autoayuda', ['bajon'], true, 'Autoestima en dosis cortas y claras.'],
    ['b14', 'Cuando todo se derrumba', 'Pema Chödrön', 'autoayuda', ['bajon', 'ansiosa'], true, 'Consejos amables para atravesar momentos difíciles.'],
    ['b15', 'La magia del orden', 'Marie Kondo', 'autoayuda', ['motivada', 'tranquila'], true, 'Ordenar la casa para ordenar la cabeza.'],
    ['b16', 'Libera tu magia', 'Elizabeth Gilbert', 'autoayuda', ['motivada', 'curiosa'], false, 'Creatividad sin miedo: para animarte a crear.'],
    ['b17', 'El camino del artista', 'Julia Cameron', 'autoayuda', ['motivada', 'bajon'], false, 'Un curso de 12 semanas para recuperar tu creatividad.'],
    ['b18', 'Padre rico, padre pobre', 'Robert Kiyosaki', 'autoayuda', ['motivada', 'curiosa'], false, 'Ideas básicas para pensar distinto la plata.'],
    ['b19', 'Sapiens', 'Yuval Noah Harari', 'ensayo', ['curiosa'], false, 'La historia de la humanidad contada como una aventura.'],
    ['b20', 'Razones para seguir viviendo', 'Matt Haig', 'ensayo', ['bajon', 'ansiosa'], true, 'Un relato honesto y esperanzador sobre la depresión. Capítulos muy cortos.'],
    ['b21', 'La biblioteca de la medianoche', 'Matt Haig', 'novela', ['bajon', 'curiosa'], false, 'Una novela sobre segundas oportunidades y todas las vidas posibles.'],
    ['b22', 'Antes de que se enfríe el café', 'Toshikazu Kawaguchi', 'novela', ['tranquila', 'bajon'], true, 'Historias tiernas en un café que permite viajar en el tiempo.'],
    ['b23', 'Eleanor Oliphant está perfectamente', 'Gail Honeyman', 'novela', ['bajon', 'tranquila'], false, 'Soledad, humor y amistad: te va a abrazar.'],
    ['b24', 'Los siete maridos de Evelyn Hugo', 'Taylor Jenkins Reid', 'novela', ['romantica', 'curiosa'], false, 'Glamour, secretos y amor. Imposible de soltar.'],
    ['b25', 'Gente normal', 'Sally Rooney', 'novela', ['romantica', 'tranquila'], false, 'Una historia de amor intensa y muy real.'],
    ['b26', 'Orgullo y prejuicio', 'Jane Austen', 'novela', ['romantica'], false, 'El clásico romántico con heroína de carácter.'],
    ['b27', 'Como agua para chocolate', 'Laura Esquivel', 'novela', ['romantica', 'tranquila'], false, 'Amor, cocina y magia en capítulos con receta.'],
    ['b28', 'La casa de los espíritus', 'Isabel Allende', 'novela', ['curiosa', 'romantica'], false, 'Tres generaciones de mujeres fuertes.'],
    ['b29', 'Mujercitas', 'Louisa May Alcott', 'novela', ['tranquila', 'romantica'], false, 'Hermanas, sueños y crecer juntas.'],
    ['b30', 'El cuento de la criada', 'Margaret Atwood', 'novela', ['curiosa'], false, 'Una distopía que hace pensar en la libertad.'],
    ['b31', 'Las viudas de los jueves', 'Claudia Piñeiro', 'novela', ['curiosa'], false, 'Suspenso argentino en un country cerrado.'],
    ['b32', 'Elena sabe', 'Claudia Piñeiro', 'novela', ['curiosa', 'bajon'], true, 'Novela corta e intensa sobre una madre y una hija.'],
    ['b33', 'La chica del tren', 'Paula Hawkins', 'novela', ['curiosa'], false, 'Thriller psicológico de ritmo rápido.'],
    ['b34', 'Las cosas que perdimos en el fuego', 'Mariana Enriquez', 'cuentos', ['curiosa'], true, 'Cuentos de terror argentinos, uno por sesión.'],
    ['b35', 'Bestiario', 'Julio Cortázar', 'cuentos', ['curiosa', 'tranquila'], true, 'Cuentos cortos y fantásticos para leer de a uno.'],
    ['b36', 'Ficciones', 'Jorge Luis Borges', 'cuentos', ['curiosa'], true, 'Cuentos breves que te vuelan la cabeza.'],
    ['b37', 'El principito', 'Antoine de Saint-Exupéry', 'novela', ['bajon', 'tranquila'], true, 'Corto, tierno y siempre dice algo nuevo.'],
    ['b38', 'Rebelión en la granja', 'George Orwell', 'novela', ['curiosa'], true, 'Una fábula corta y filosa sobre el poder.'],
    ['b39', 'Leche y miel', 'Rupi Kaur', 'poesia', ['bajon', 'romantica'], true, 'Poemas breves sobre amor, dolor y sanar.'],
    ['b40', 'Veinte poemas de amor y una canción desesperada', 'Pablo Neruda', 'poesia', ['romantica'], true, 'El clásico para leer de a un poema.'],
    ['b41', 'Persépolis', 'Marjane Satrapi', 'grafica', ['curiosa'], true, 'Novela gráfica sobre crecer en Irán. Se lee volando.'],
    ['b42', 'Heartstopper', 'Alice Oseman', 'grafica', ['romantica', 'tranquila', 'bajon'], true, 'Novela gráfica dulce que te arregla el día.'],
    ['b43', 'El diario de Ana Frank', 'Ana Frank', 'ensayo', ['curiosa', 'bajon'], true, 'Entradas cortas de un diario que marcó la historia.'],
    ['b44', 'El club de las 5 de la mañana', 'Robin Sharma', 'autoayuda', ['motivada'], false, 'Rutinas de mañana para arrancar con todo.'],
  ].map(([id, titulo, autor, tipo, animo, corto, porque]) => ({ id, titulo, autor, tipo, animo, corto, porque }));
  function recommendBooks(o) {
    o = obj(o) ? o : {};
    const animo = BOOK_ANIMOS.includes(o.animo) ? o.animo : 'tranquila';
    const min = (typeof o.minutos === 'number' && Number.isFinite(o.minutos)) ? o.minutos : 15;
    const tipo = BOOK_TIPOS.includes(o.tipo) ? o.tipo : 'todos';
    const excl = new Set(arr(o.excluir)), seed = (typeof o.seed === 'number' && Number.isFinite(o.seed)) ? Math.floor(o.seed) : 0;
    let pool = BOOKS.filter(b => !excl.has(b.id) && (tipo === 'todos' || b.tipo === tipo));
    if (pool.length < 3) pool = BOOKS.filter(b => !excl.has(b.id));
    const jitter = id => { let x = 2166136261; const str = id + ':' + seed; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % 1000) / 1000 * 1.5; };
    const score = b => (b.animo.includes(animo) ? 4 : 0) + (min <= 15 ? (b.corto ? 2 : 0) : (b.corto ? 0.5 : 1)) + jitter(b.id);
    return pool.map(b => ({ b, sc: score(b) })).sort((x, y) => y.sc - x.sc).slice(0, 3).map(x => x.b);
  }
  function readingMoodFromCheckin(ck) {
    if (!ck) return 'tranquila';
    if (ck.mood && ck.mood <= 2) return 'bajon';
    if (ck.stress === 3) return 'ansiosa';
    if (ck.mood >= 4) return 'motivada';
    return 'tranquila';
  }
  function weekReadingMinutes(st, date) { const ws = weekStart(date), we = addDays(ws, 6); return st.reading.log.filter(l => l.date >= ws && l.date <= we).reduce((a, l) => a + l.min, 0); }

  // ---- Mi compañero (mascota) ----
  const PET_SPECIES = ['perro', 'gato', 'conejo'];
  const PET_DEFAULT = { main: '#c8a070', second: '#8c704e' };
  const HEX_RE = /^#[0-9a-f]{6}$/;
  function sanitizePet(p) {
    if (!obj(p)) return null;
    const name = cleanText(p.name, 20); if (!name) return null;
    const c = obj(p.colors) ? p.colors : {};
    const main = typeof c.main === 'string' && HEX_RE.test(c.main.toLowerCase()) ? c.main.toLowerCase() : PET_DEFAULT.main;
    const second = typeof c.second === 'string' && HEX_RE.test(c.second.toLowerCase()) ? c.second.toLowerCase() : PET_DEFAULT.second;
    return { name, species: pick(p.species, PET_SPECIES, 'perro'), status: pick(p.status, ['conmigo', 'recuerdo'], 'conmigo'),
      voice: pick(p.voice, ['acompana', 'habla'], 'acompana'), colors: { main, second }, hidden: p.hidden === true,
      anniversary: isDateStr(p.anniversary) ? p.anniversary : '' };
  }
  const hex2 = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  // Color principal = promedio de la zona central de la foto; secundario = más oscuro (o más claro si ya es oscuro)
  function petColorsFromPixels(px) {
    if (!px || typeof px.length !== 'number' || px.length < 4) return Object.assign({}, PET_DEFAULT);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i + 3 < px.length; i += 4) { if (px[i + 3] < 128) continue; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
    if (!n) return Object.assign({}, PET_DEFAULT);
    r /= n; g /= n; b /= n;
    const lum = Math.sqrt(0.299 * r * r + 0.587 * g * g + 0.114 * b * b); // brillo percibido (HSP)
    const k = lum < 60 ? 1.8 : 0.7;
    const sec = v => lum < 60 ? Math.min(255, v * k + 25) : v * k;
    return { main: '#' + hex2(r) + hex2(g) + hex2(b), second: '#' + hex2(sec(r)) + hex2(sec(g)) + hex2(sec(b)) };
  }
  const PET_MSG = {
    conmigo: ['{n} te acompaña hoy: ¡vamos con todo! 🐾', '{n} cree en vos, y no se equivoca 💛', 'Hoy, como {n}: disfrutá lo simple ☀️',
      '{n} diría: un mimo y seguimos 🌿', 'Con {n} de tu lado, todo es más liviano 💪', '{n} festeja cada cosa que tachás 🎉', 'Date un mimo hoy, como los que le das a {n} 🫶'],
    habla: {
      perro: ['¡Guau! Hoy vamos a tener un gran día 🐶', '¡Te espero con la cola a mil! Vos podés 🐾', 'Si te cansás, venís y nos acurrucamos 💤', 'Un paseíto y a seguir, ¿dale? 🦴'],
      gato: ['Miau. Hoy te toca brillar 🐱', 'Yo duermo, vos conquistás el mundo 😼', 'Prrr… qué orgullo me das 💛', 'Siesta merecida después de tachar todo 💤'],
      conejo: ['¡Saltito de alegría por vos! 🐰', 'Pasito a pasito se llega lejos 🥕', 'Hoy vamos con calma y con todo 🌸', 'Orejas arriba: ¡vos podés! 💛'],
    },
    recuerdo: ['{n} te acompaña en cada paso de hoy 🌈', 'Lo que aprendiste con {n} sigue con vos 💛', 'Hoy, un pensamiento lindo para {n} 🌸',
      'El amor que le diste a {n} también es para vos hoy 🫶', '{n} vive en cada momento lindo que compartieron ✨', 'Llevá hoy la alegría que te dio {n} 🌈'],
    recuerdoHabla: ['Estoy en cada rayito de sol que te toca hoy 🌈', 'Me quedo con todos los mimos que me diste 💛', 'Seguí adelante, que te acompaño desde el arcoíris 🌈', 'Hoy sonrío con vos, aunque no me veas ✨'],
    aniversario: 'Hoy recordamos a {n} con todo el cariño 💛 Si querés, mirá sus recuerdos.',
  };
  const PET_TAP = { perro: ['¡Guau! 🐾', '*mueve la cola*', '¡Más mimos! 💛'], gato: ['Prrr 💤', '*se estira*', 'Miau 😽'], conejo: ['*saltito* 🐰', '*mueve la nariz*', '¡Hop! 🥕'], recuerdo: ['💛', '🌈', '✨ Con vos'] };
  function isPetAnniversary(pet, date) { return !!(pet && pet.status === 'recuerdo' && pet.anniversary && isDateStr(date) && pet.anniversary.slice(5) === date.slice(5)); }
  function petDailyMessage(pet, date) {
    if (!pet || !isDateStr(date)) return '';
    const fill = tpl => tpl.split('{n}').join(pet.name);
    if (isPetAnniversary(pet, date)) return fill(PET_MSG.aniversario);
    let bank;
    if (pet.status === 'recuerdo') bank = pet.voice === 'habla' ? PET_MSG.recuerdoHabla : PET_MSG.recuerdo;
    else bank = pet.voice === 'habla' ? PET_MSG.habla[pet.species] : PET_MSG.conmigo;
    const day = Math.floor(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8)) / 86400000);
    let msg = bank[day % bank.length];
    if (pet.voice === 'habla') msg = pet.name + ': ' + msg;
    return fill(msg);
  }
  function petTapReaction(pet, i) {
    const bank = pet && pet.status === 'recuerdo' ? PET_TAP.recuerdo : PET_TAP[(pet && pet.species) || 'perro'] || PET_TAP.perro;
    return bank[Math.abs(Math.floor(i || 0)) % bank.length];
  }

  // ---- Ánimo en la foto (lectura local, aproximada) ----
  const MOODS = {
    feliz: { emoji: '😄', titulo: 'Te veo feliz' }, sorprendida: { emoji: '😮', titulo: 'Te veo sorprendida' },
    tranquila: { emoji: '😌', titulo: 'Te veo tranquila' }, triste: { emoji: '🥺', titulo: 'Te veo un poquito bajón' },
    enojada: { emoji: '😤', titulo: 'Te veo con algo de bronca' }, preocupada: { emoji: '😟', titulo: 'Te veo preocupada' },
    molesta: { emoji: '😒', titulo: 'Te veo medio molesta' }, sincara: { emoji: '📸', titulo: 'No encontré tu cara' },
  };
  const EXPR_TO_MOOD = { happy: 'feliz', surprised: 'sorprendida', neutral: 'tranquila', sad: 'triste', angry: 'enojada', fearful: 'preocupada', disgusted: 'molesta' };
  function moodFromExpressions(expr) {
    let best = null, score = 0;
    if (obj(expr)) for (const k of Object.keys(EXPR_TO_MOOD)) {
      const v = expr[k];
      if (typeof v === 'number' && Number.isFinite(v) && v > score) { score = v; best = k; }
    }
    return best ? { mood: EXPR_TO_MOOD[best], score } : { mood: 'sincara', score: 0 };
  }
  const MOOD_MESSAGES = {
    feliz: ['¡Esa sonrisa es contagiosa! Guardala para todo el día ✨', 'Con esa cara de felicidad, el día ya es tuyo 🌸', 'Qué lindo verte así. Que te dure, te lo merecés 💖', 'Si la alegría tuviera foto, sería esta 📸', 'Esa energía linda que tenés hoy, compartila: se multiplica 🌈'],
    sorprendida: ['¡Esa cara de "¿qué pasó?"! Que la sorpresa sea de las buenas 🎉', 'Ojos bien abiertos: lista para lo que venga ✨', 'Te veo con chispa. ¡Aprovechala! ⚡', 'La vida te sorprende y vos la sorprendés a ella 😉'],
    tranquila: ['Se te ve en paz. Qué buen lugar para estar 🌿', 'Calma y foco: combo perfecto para hoy 🍃', 'Tranqui y segura. Así se hacen las cosas grandes 💪', 'Tu calma también es un superpoder ✨', 'Hoy fluís. Seguí a tu ritmo 🌊'],
    triste: ['Está bien no estar bien. Hoy tratate con mimos 💛', 'Los días grises también pasan. De a poquito, vos podés 🌧️🌈', 'No tenés que poder con todo hoy. Elegí una sola cosa chiquita y listo 🌱', 'Mandale un mensaje a alguien que te quiera. Hace bien 💌', 'Tus emociones son válidas. Un té, una manta y una serie también cuentan 🫖'],
    enojada: ['Respirá hondo tres veces: inhalá en 4, soltá en 6 🌬️', 'Enojarse es humano. Date un ratito antes de responder a nada 🧘‍♀️', 'Esa energía se puede usar a favor: una caminata o un tema fuerte, a full 🎧', 'Anotá qué te enojó y después soltalo. Vos mandás 📝'],
    preocupada: ['Anotá lo que te inquieta y elegí un solo primer paso 📝', 'Una cosa a la vez. Lo que está en tus manos, lo vas a resolver 💪', 'Respirá. No tenés que tener todas las respuestas hoy 🌿', 'Lo que hoy pesa, mañana se ve más chiquito. Confiá en vos 💛'],
    molesta: ['Algo no te cerró, ¿no? Date permiso de alejarte un rato 🚶‍♀️', 'Poné un tema que te guste y bajá un cambio 🎶', 'No todo merece tu energía. Elegí tus batallas 😉', 'Un vaso de agua, tres respiraciones y seguimos ✨'],
    sincara: ['¡Linda foto! Para leer tu ánimo probá una selfie de frente y con buena luz 📸', 'No encontré tu cara, pero igual te digo: hoy va a ser un buen día 🌸', 'Probá con otra foto donde se te vea bien la cara ☀️', 'Sin cara no hay lectura, pero sí buena onda: ¡vos podés! 💖'],
  };
  function pickMoodMessage(mood, recent, rand) {
    rand = rand || Math.random; recent = Array.isArray(recent) ? recent : [];
    const key = Object.prototype.hasOwnProperty.call(MOOD_MESSAGES, mood) ? mood : 'sincara';
    const all = MOOD_MESSAGES[key].map((text, i) => ({ id: key + i, text }));
    const fresh = all.filter(m => !recent.includes(m.id));
    const pool = fresh.length ? fresh : all;
    return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  }

  const PHRASES = [
    ['p01', '¡Tachado! Qué placer, por favor. 💅', ['any']],
    ['p02', 'Una menos. Sos una máquina imparable. 🚀', ['any']],
    ['p03', 'Mirá vos, haciendo las cosas. ¿Quién te para?', ['any']],
    ['p04', '¡Pum! Otra flor en tu jardín. 🌸', ['any']],
    ['p05', 'Le ganaste a la procrastinación. 1 a 0.', ['any']],
    ['p06', 'Hecho es mejor que perfecto. Y vos lo hiciste.', ['any']],
    ['p07', 'Tu yo de mañana te manda un beso por esto.', ['any']],
    ['p08', 'Si esto fuera un videojuego, acabás de subir de nivel. ✨', ['any']],
    ['p09', 'Tranqui, a tu ritmo. Y tu ritmo hoy está buenísimo.', ['any']],
    ['p10', 'Esto merece un bailecito. Dale, nadie te ve. 💃', ['any']],
    ['p11', 'Cada cosa que tachás es una flor. Ya tenés ramo.', ['any']],
    ['p12', 'Con la batería en rojo y lo hiciste igual. Ídola.', ['baja']],
    ['p13', 'Hoy con esto alcanza y sobra. Mimate.', ['baja']],
    ['p14', 'Despacito también se llega. Que lo diga la tortuga. 🐢', ['baja']],
    ['p15', 'Día bajón y sumaste igual. Eso es tener garra.', ['baja']],
    ['p16', 'Tratate como a tu mejor amiga: con mimos y sin retos.', ['baja']],
    ['p17', '¡Estás on fire! 🔥 Aprovechá la ola.', ['alta']],
    ['p18', 'Hoy venís con todo. Que tiemble la lista.', ['alta']],
    ['p19', 'Energía a full y se nota. Brillás.', ['alta']],
    ['p20', 'Un tema menos. El final ya te tiene miedo. 📚', ['estudio']],
    ['p21', 'Estudiar con todo lo que hacés... sos una genia y lo sabés.', ['estudio']],
    ['p22', 'Cada hora de estudio es un ladrillo de tu título. Ya es casi una pared.', ['estudio']],
    ['p23', 'Laburo listo. Ahora a cuidar a la jefa más importante: vos.', ['trabajo']],
    ['p24', 'Lo resolviste con estilo. Que te suban el sueldo. 💸', ['trabajo']],
    ['p25', 'Profesional y con onda. Combo completo.', ['trabajo']],
    ['p26', 'Tu cuerpo te dice gracias. Literal.', ['salud']],
    ['p27', 'Cuidarte es la mejor inversión. Y no paga impuestos.', ['salud']],
    ['p28', 'Salud: check. Sos tu propia prioridad. 💚', ['salud']],
    ['p29', 'Divertirte también es productivo. Lo dice la ciencia (y Bonita).', ['ocio']],
    ['p30', 'Un rato para vos: el mejor plan del día.', ['ocio']],
    ['p31', 'Disfrutar sin culpa: desbloqueado. 🎉', ['ocio']],
    ['p32', 'Comer rico y nutrirte: tu cuerpo aplaude.', ['hogar']],
    ['p33', 'Organizar tu comida es quererte. Y hoy te quisiste.', ['hogar']],
    ['p42', 'Un capítulo más en tu cuenta. Leer también es cuidarte 📖', ['lectura']],
    ['p43', 'Minutos de lectura: el mejor regalo que te hiciste hoy 📚', ['lectura']],
    ['p44', 'Cada página te lleva a otro lugar. ¡Buen viaje! ✨', ['lectura']],
    ['p45', 'La casa en orden, la cabeza también. Bien ahí 🏡', ['hogar']],
    ['p46', 'Tiempo con los tuyos: lo que más vale 💞', ['familia']],
    ['p47', 'Te elegiste. Eso es amor propio en acción 💖', ['yo']],
    ['p48', 'Un rato para vos no es un lujo: es necesario ✨', ['yo']],
    ['p34', 'Eso era un monstruo y lo bajaste. Aplaudite. 👏', ['pesada']],
    ['p35', 'Lo más difícil ya pasó. Y lo hiciste vos, campeona.', ['pesada']],
    ['p36', 'Arrancaste ganando. El día ya es tuyo. ☀️', ['manana']],
    ['p37', 'Cerrás el día con un logro. A dormir orgullosa. 🌙', ['noche']],
    ['p38', 'Un pasito más y tu sueño ya te está saludando. 👋', ['meta']],
    ['p39', 'Los sueños se cumplen así: paso a paso y con onda.', ['meta']],
    ['p40', 'Tu árbol creció. Vos también. 🌳', ['meta']],
    ['p41', '¡Más cerca! Ese sueño tiene tu nombre.', ['meta']],
  ].map(([id, text, tags]) => ({ id, text, tags }));

  return { CATS, WEIGHTS, ENERGIES, MEALS, ACTIVITY_LEVELS, MAX_ITEMS, MAX_WEEKGOALS, MAX_TEXT, uid, dateToStr, isDateStr, addDays, daysBetween, weekday, weekStart, weekDates,
    cleanText, sanitizeState, pruneOld, orderTasks, rollover, goalProgress, pickPhrase, pushRecent, weekSummary, kcalBurned, dailyNeed, dayBalance,
    FOODS, ACTIVITIES, MENU_COMBOS, proposeMenu, PHRASES,
    CAT_COLOR, CAT_NAME, SYMPTOMS, cycleStats, cycleInfo, PHASE_INFO, dayInsight, burnoutAlert, weekReport, cloudCopy, mergeLocalSensitive,
    BOOKS, BOOK_TIPOS, BOOK_ANIMOS, recommendBooks, readingMoodFromCheckin, weekReadingMinutes,
    PET_SPECIES, sanitizePet, petColorsFromPixels, petDailyMessage, petTapReaction, isPetAnniversary,
    SCREEN_CATS, classifyApp, isBrowser, sanitizeUso, summarizeUso, fmtDur, dayRange, MOODS, MOOD_MESSAGES, moodFromExpressions, pickMoodMessage };
})();
/*LOGIC-END*/

(() => {
  const L = Logic;
  const KEY = 'bonita.v2';
  const OWNER_KEY = 'bonita.owner';
  const SKIP_KEY = 'bonita.sinCuenta';
  const LAST_KEY = 'bonita.ultimaSync';
  const MEDIA_OWNER_KEY = 'bonita.recuerdosDe';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const CAT_LABEL = L.CAT_NAME;
  const col = c => L.CAT_COLOR[c] || c; // categoría -> nombre de color
  const WEIGHT_LABEL = { liviana: 'Liviana', media: 'Media', pesada: 'Pesada' };
  const ENERGY_LABEL = { alta: 'A full', media: 'Normal', baja: 'Bajón' };
  const ENERGY_TIP = {
    alta: 'Venís con todo: arrancá por lo pesado y dejá lo liviano para más tarde.',
    media: 'Energía pareja: alterná algo pesado con algo liviano.',
    baja: 'Día bajón: primero lo liviano. Y regalate un rato para vos.',
  };
  const MEAL_LABEL = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', merienda: 'Merienda', cena: 'Cena', snack: 'Snack' };
  const ACT_LABEL = { poca: 'Poca (mucho tiempo sentada)', moderada: 'Moderada (me muevo bastante)', mucha: 'Mucha (entreno o laburo de pie)' };
  const DOW = ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá'];
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DOW_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

  // ---- Construcción segura del DOM: nunca innerHTML; solo textContent y una lista cerrada de atributos ----
  const SAFE_ATTRS = /^(class|id|type|role|for|value|placeholder|maxlength|min|max|step|aria-[a-z]+|data-[a-z]+|tabindex|autocomplete|inputmode|title|name|disabled|required|minlength|accept)$/;
  const EVENTS = { onclick: 'click', onsubmit: 'submit', oninput: 'input', onchange: 'change', onkeydown: 'keydown' };
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const k of Object.keys(props)) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = String(v);
      else if (EVENTS[k]) { if (typeof v === 'function') el.addEventListener(EVENTS[k], v); }
      else if (SAFE_ATTRS.test(k)) el.setAttribute(k, v === true ? '' : String(v));
    }
    appendKids(el, kids);
    return el;
  }
  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k of Object.keys(attrs)) { if (attrs[k] != null && !/^on/i.test(k) && k !== 'href') el.setAttribute(k, String(attrs[k])); }
    appendKids(el, kids);
    return el;
  }
  function appendKids(el, kids) {
    for (const k of kids.flat()) {
      if (k == null || k === false) continue;
      el.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
    }
  }

  // ---- Estado ----
  const today = () => L.dateToStr(new Date());
  let state = L.sanitizeState(null), storageOk = true, movedNotice = 0;
  const ui = { tab: 'hoy', date: today(), form: { cat: 'estudio', weight: 'media' }, goalForm: { cat: 'estudio' }, mealSel: 'desayuno', foodQuery: '', actSel: 'a01',
    celu: { estado: 'inicio', modo: 'hoy', dias: {}, ejemplo: false }, compa: { editing: false, form: null, media: null, confirm: null, busy: false }, petTap: null, petTapN: 0, foto: { estado: 'inicio' }, moodRecent: [],
    menu: null, confirm: null, settings: false, login: false, migrate: false, loginErr: '', loginBusy: false, celebrate: null, toast: null };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }

  function loadLocal() {
    let raw = null, first = false;
    const txt = lsGet(KEY);
    if (txt === null) first = true;
    else if (txt.length < 2000000) { try { raw = JSON.parse(txt); } catch (e) { raw = null; } }
    state = L.sanitizeState(raw);
    return first;
  }
  function applyRollover() { const r = L.rollover(state.tasks, today()); state.tasks = r.tasks; movedNotice += r.moved; }
  function save(changed) {
    if (changed !== false) state.updatedAt = Date.now();
    storageOk = lsSet(KEY, JSON.stringify(state));
    Cloud.schedulePush();
  }
  function commit() { save(); render(); }

  function seedExamples() {
    const d = today(), now = Date.now(), y = L.addDays(d, -1), y2 = L.addDays(d, -2);
    const T = (text, cat, weight, time, done, date) => ({ id: L.uid(), text, date: date || d, cat, weight, time: time || '', done: !!done, doneDate: done ? (date || d) : '', carried: false, created: now, ex: true });
    const t1 = T('Leer el apunte de Estadística', 'estudio', 'pesada', '10:00');
    const t2 = T('Responder mails del laburo', 'trabajo', 'media', '09:00', true);
    const t3 = T('Turno con la dermatóloga', 'salud', 'liviana', '17:30');
    const t4 = T('Cine con amigas', 'ocio', 'liviana', '21:00');
    const t5 = T('Preparar viandas de la semana', 'hogar', 'media', '');
    const t6 = T('Entregar informe mensual', 'trabajo', 'pesada', '', true, y);
    const t7 = T('Clase de yoga', 'salud', 'media', '', true, y2);
    state.tasks = [t1, t2, t3, t4, t5, t6, t7];
    state.blooms = [t2, t6, t7].map(t => ({ id: L.uid(), src: t.id, date: t.date, cat: t.cat, kind: 'flor', ex: true }));
    const g = { id: L.uid(), text: 'Aprobar el final de Estadística', cat: 'estudio', due: L.addDays(d, 45), ex: true,
      steps: [{ id: L.uid(), text: 'Juntar los apuntes', done: true }, { id: L.uid(), text: 'Hacer los TP viejos', done: false }, { id: L.uid(), text: 'Simulacro de examen', done: false }] };
    state.goals = [g];
    state.blooms.push({ id: L.uid(), src: g.steps[0].id, date: y, cat: 'estudio', kind: 'arbol', ex: true });
    state.weekGoals = [{ id: L.uid(), text: 'Dormir 7 horas tres noches', week: L.weekStart(d), done: false, ex: true }];
    state.meals = [{ id: L.uid(), date: d, name: 'Café con leche', kcal: 120, meal: 'desayuno', ex: true }, { id: L.uid(), date: d, name: 'Tostada integral', kcal: 65, meal: 'desayuno', ex: true }];
    state.acts = [{ id: L.uid(), date: d, name: 'Caminar', minutes: 30, kcal: 105, ex: true }];
    state.water = [{ date: d, count: 3 }];
    state.examples = true;
  }
  function clearExamples() {
    ['tasks', 'goals', 'weekGoals', 'blooms', 'meals', 'acts'].forEach(k => { state[k] = state[k].filter(x => !x.ex); });
    state.water = []; state.examples = false; commit();
  }

  // ---- Nube (Supabase): solo se activa si config.js trae una URL https://<proyecto>.supabase.co y la clave pública ----
  const Cloud = (() => {
    const cfg = (typeof window !== 'undefined' && window.BONITA_CONFIG && typeof window.BONITA_CONFIG === 'object') ? window.BONITA_CONFIG : null;
    const urlOk = cfg && typeof cfg.supabaseUrl === 'string' && /^https:\/\/[a-z0-9-]{3,63}\.supabase\.co$/.test(cfg.supabaseUrl);
    // Solo se acepta la clave PÚBLICA. Si alguien pega la secreta (service_role o sb_secret_), la app no arranca la nube.
    function isPublicKey(k) {
      if (typeof k !== 'string' || !/^[A-Za-z0-9._-]{20,1200}$/.test(k)) return false;
      if (k.startsWith('sb_secret_')) return false;
      if (k.startsWith('sb_publishable_')) return true;
      const parts = k.split('.'); if (parts.length !== 3) return false;
      try { const p = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))); return p && p.role === 'anon'; } catch (e) { return false; }
    }
    const keyOk = cfg && isPublicKey(cfg.supabaseAnonKey);
    if (cfg && cfg.supabaseAnonKey && !keyOk && typeof console !== 'undefined') console.error('Bonita: la clave de config.js no es la clave pública (anon). No se conecta a la nube.');
    const lib = typeof window !== 'undefined' ? window.supabase : null;
    const enabled = !!(urlOk && keyOk && lib && typeof lib.createClient === 'function');
    let client = null, user = null, timer = null, ready = false, status = enabled ? 'Conectando…' : '';
    // flowType 'pkce': rechaza sesiones inyectadas con tokens en la URL (solo acepta links pedidos desde este navegador)
    if (enabled) client = lib.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });

    function friendly(err) {
      const m = (err && typeof err.message === 'string') ? err.message.toLowerCase() : '';
      if (m.includes('invalid login')) return 'Mail o contraseña incorrectos.';
      if (m.includes('not confirmed')) return 'Confirmá tu mail: te mandamos un link para activar la cuenta.';
      if (m.includes('already registered') || m.includes('already been registered')) return 'Ese mail ya tiene cuenta. Probá entrar.';
      if (m.includes('password')) return 'La contraseña tiene que tener al menos 8 caracteres.';
      if (m.includes('rate limit') || m.includes('too many')) return 'Muchos intentos seguidos. Esperá unos minutos.';
      return 'No pudimos conectar. Revisá tu internet y probá de nuevo.';
    }
    async function pull() {
      if (!client || !user) return;
      const { data, error } = await client.from('bonita_estado').select('datos, actualizado').eq('user_id', user.id).maybeSingle();
      if (error) { status = 'Sin conexión: se guarda en este celu'; render(); return; }
      const remoteTime = data && data.actualizado ? (Date.parse(data.actualizado) || 0) : 0;
      const lastSync = Number(lsGet(LAST_KEY)) || 0;
      const localChanged = state.updatedAt > lastSync; // ¿hubo cambios en este dispositivo desde la última sincronización?
      if (data && data.datos && (!localChanged || remoteTime > state.updatedAt)) {
        state = L.mergeLocalSensitive(L.sanitizeState(data.datos), state); state.updatedAt = remoteTime;
        applyRollover(); lsSet(KEY, JSON.stringify(state)); lsSet(LAST_KEY, String(remoteTime));
        status = 'Sincronizado';
      } else { await push(); }
      ready = true; render();
    }
    async function push() {
      if (!client || !user) return;
      const datos = L.cloudCopy(state); // ciclo, sueño y ánimo nunca salen del celu
      const body = JSON.stringify(datos);
      if (body.length > 1900000) { status = 'Tus datos son muchos: borrá cosas viejas para sincronizar'; render(); return; }
      const stamp = state.updatedAt || Date.now();
      const { error } = await client.from('bonita_estado').upsert({ user_id: user.id, datos, actualizado: new Date(stamp).toISOString() }, { onConflict: 'user_id' });
      status = error ? 'Sin conexión: se guarda en este celu' : 'Sincronizado';
      if (!error) lsSet(LAST_KEY, String(stamp));
      if (ui.settings) renderOverlays();
    }
    function schedulePush() { if (!client || !user || !ready) return; clearTimeout(timer); timer = setTimeout(() => { push(); }, 1500); }
    function wipeLocal() { state = L.sanitizeState(null); lsDel(KEY); lsDel(OWNER_KEY); lsDel(LAST_KEY); }
    function hasOwnData(st) {
      return !!(st.name || st.pet || st.profile.age || st.profile.weight || ['tasks', 'goals', 'weekGoals', 'meals', 'acts'].some(k => st[k].some(x => !x.ex)));
    }
    async function onUser(u) {
      const prev = user; user = u; ready = false;
      if (!u) { // sesión cerrada (acá o en otra pestaña) o vencida: no dejar datos en el dispositivo
        status = 'Sin cuenta';
        if (prev || lsGet(OWNER_KEY)) { wipeLocal(); render(); }
        return;
      }
      const owner = lsGet(OWNER_KEY);
      if (owner && owner !== u.id) wipeLocal(); // otra usuaria en este dispositivo: no mezclar datos
      else if (!owner && hasOwnData(state)) { ui.migrate = true; ui.login = false; renderOverlays(); return; } // datos sin dueña: preguntar antes de subir
      else if (!owner) wipeLocal();
      lsSet(OWNER_KEY, u.id);
      ui.login = false; await pull();
    }
    async function resolveMigration(upload) {
      ui.migrate = false;
      if (!user) return;
      if (upload) { state.updatedAt = Date.now(); lsDel(LAST_KEY); lsSet(KEY, JSON.stringify(state)); lsSet(MEDIA_OWNER_KEY, user.id); }
      else { wipeLocal(); Media.clear().catch(() => {}); }
      lsSet(OWNER_KEY, user.id);
      renderOverlays(); await pull();
    }
    async function start() {
      if (!client) return;
      client.auth.onAuthStateChange((ev, session) => { const u = session && session.user ? session.user : null; if ((u && (!user || user.id !== u.id)) || (!u && user)) onUser(u); });
      const { data } = await client.auth.getSession();
      const u = data && data.session ? data.session.user : null;
      if (u) await onUser(u);
      else { status = 'Sin cuenta'; if (lsGet(SKIP_KEY) !== '1') { ui.login = true; renderOverlays(); } }
    }
    async function signIn(email, pass) { const { error } = await client.auth.signInWithPassword({ email, password: pass }); return error ? friendly(error) : ''; }
    async function signUp(email, pass) {
      const { data, error } = await client.auth.signUp({ email, password: pass, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) return friendly(error);
      return data && data.session ? '' : 'Te mandamos un mail para confirmar la cuenta. Abrilo y volvé a entrar.';
    }
    async function signOut() {
      clearTimeout(timer); if (ready) await push();
      await client.auth.signOut();
      user = null; ready = false; wipeLocal(); render();
    }
    async function deleteAccount() {
      const { error } = await client.rpc('borrar_mi_cuenta');
      if (error) return friendly(error);
      await client.auth.signOut(); user = null; ready = false; wipeLocal(); Media.clear().catch(() => {}); render(); return '';
    }
    return { enabled, start, schedulePush, signIn, signUp, signOut, deleteAccount, resolveMigration, get user() { return user; }, get status() { return status; } };
  })();

  // ---- Sonido suave (solo después de un toque) ----
  let audioCtx = null;
  function chime() {
    if (!state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audioCtx.currentTime;
      [659.25, 830.61, 987.77].forEach((f, i) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.11, t0 + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.45);
        o.connect(g).connect(audioCtx.destination); o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 0.5);
      });
    } catch (e) { /* sin sonido */ }
  }

  // ---- Dibujos ----
  function hash(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function flower(x, y, scale, cat, isNew) {
    const inner = s('g', { class: (isNew ? 'pop ' : '') + 'cat-' + col(cat) });
    const sway = s('g', { class: 'sway' });
    sway.appendChild(s('path', { class: 'stem', d: 'M0 0 Q 2 -10 0 -20' }));
    sway.appendChild(s('ellipse', { class: 'leaf', cx: 4, cy: -8, rx: 4, ry: 1.8, transform: 'rotate(-30 4 -8)' }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      sway.appendChild(s('circle', { class: 'petal', cx: (Math.cos(a) * 4.6).toFixed(2), cy: (-23 + Math.sin(a) * 4.6).toFixed(2), r: 3.9 }));
    }
    sway.appendChild(s('circle', { class: 'center', cx: 0, cy: -23, r: 2.6 }));
    inner.appendChild(sway);
    return s('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(2)})` }, inner);
  }
  function tree(x, y, scale, cat) {
    const inner = s('g', { class: 'cat-' + col(cat) });
    inner.appendChild(s('rect', { class: 'trunk', x: -2.5, y: -22, width: 5, height: 22, rx: 2 }));
    inner.appendChild(s('circle', { class: 'crown', cx: 0, cy: -30, r: 13 }));
    inner.appendChild(s('circle', { class: 'crown', cx: -9, cy: -23, r: 8 }));
    inner.appendChild(s('circle', { class: 'crown', cx: 9, cy: -23, r: 8 }));
    return s('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(2)})` }, inner);
  }
  function gardenSVG(blooms, goals, height, newId, label) {
    const W = 360, H = height;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
    svg.appendChild(s('circle', { class: 'sunball', cx: W - 44, cy: 28, r: 15 }));
    svg.appendChild(s('path', { class: 'hill-back', d: `M0 ${H * .55} Q ${W * .3} ${H * .38} ${W * .6} ${H * .52} T ${W} ${H * .48} V ${H} H 0 Z` }));
    const treesG = s('g'); svg.appendChild(treesG);
    svg.appendChild(s('path', { class: 'hill-front', d: `M0 ${H * .72} Q ${W * .25} ${H * .62} ${W * .5} ${H * .7} T ${W} ${H * .66} V ${H} H 0 Z` }));
    const gs = (goals || []).filter(g => L.goalProgress(g).done > 0);
    gs.forEach((g, i) => {
      const p = L.goalProgress(g);
      const x = 30 + ((i + 0.5) / Math.max(gs.length, 1)) * (W - 60);
      treesG.appendChild(tree(x, H * .54, 0.55 + p.pct / 100 * 0.75, g.cat));
    });
    const fl = blooms.filter(b => b.kind === 'flor').map(b => {
      const hv = hash(b.id);
      return { b, x: 12 + (hv % 1000) / 1000 * (W - 24), y: H * .74 + ((hv >>> 10) % 1000) / 1000 * (H * .22) };
    }).sort((a, z) => a.y - z.y);
    for (const f of fl) svg.appendChild(flower(f.x, f.y, 0.9 + (f.y / H) * 0.6, f.b.cat, f.b.id === newId));
    return svg;
  }
  function battery(level) {
    const w = { alta: 26, media: 16, baja: 7 }[level];
    return s('svg', { class: 'battery', viewBox: '0 0 40 22', 'aria-hidden': 'true' },
      s('rect', { class: 'shell', x: 1, y: 1, width: 33, height: 20, rx: 5 }), s('rect', { class: 'tip', x: 35, y: 7, width: 4, height: 8, rx: 1.5 }),
      s('rect', { class: 'lvl-' + level, x: 4.5, y: 4.5, width: w, height: 13, rx: 2.5 }));
  }
  function ring(pct, size, stroke, cls) {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return s('svg', { class: cls || 'ring', viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' },
      s('circle', { class: 'bgc', cx: size / 2, cy: size / 2, r }),
      s('circle', { class: 'fgc', cx: size / 2, cy: size / 2, r, 'stroke-dasharray': `${(c * pct / 100).toFixed(2)} ${c.toFixed(2)}`, transform: `rotate(-90 ${size / 2} ${size / 2})` }));
  }
  const checkIcon = () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M5 12.5l4.5 4.5L19 7.5' }));
  const chev = dir => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7' }));
  function glassIcon(full) {
    return s('svg', { viewBox: '0 0 36 44', 'aria-hidden': 'true' },
      full ? s('path', { class: 'wt', d: 'M8.6 14 H27.4 L25.5 38 Q25.3 40 23.3 40 H12.7 Q10.7 40 10.5 38 Z' }) : null,
      s('path', { class: 'gl', d: 'M6 5 H30 L26.6 38.3 Q26.3 41 23.6 41 H12.4 Q9.7 41 9.4 38.3 Z' }));
  }
  function bar(pct, cls) { const f = h('div', { class: 'bar-fill ' + cls }); f.style.width = Math.max(0, Math.min(100, pct)).toFixed(0) + '%'; return h('div', { class: 'bar-track' }, f); }

  function prettyDate(d) { const p = d.split('-'); return DOW_LONG[L.weekday(d)] + ' ' + (+p[2]) + ' de ' + MONTHS[+p[1] - 1]; }
  function relDay(d) {
    const t = today();
    if (d === t) return 'Hoy'; if (d === L.addDays(t, 1)) return 'Mañana'; if (d === L.addDays(t, -1)) return 'Ayer';
    return prettyDate(d);
  }

  // ---- Acciones ----
  function addBloom(src, cat, kind) {
    const b = { id: L.uid(), src, date: today(), cat, kind, ex: false };
    state.blooms.push(b);
    if (state.blooms.length > L.MAX_ITEMS) state.blooms = state.blooms.slice(-L.MAX_ITEMS);
    return b;
  }
  function removeBlooms(src) { state.blooms = state.blooms.filter(b => b.src !== src); }
  function celebrate(ctx, bloom) {
    const ph = L.pickPhrase(L.PHRASES, Object.assign({ hour: new Date().getHours() }, ctx), state.recent);
    if (!L.CATS.includes(ctx.cat)) ctx = Object.assign({}, ctx, { cat: 'yo' });
    state.recent = L.pushRecent(state.recent, ph.id);
    ui.celebrate = { phrase: ph.text, cat: ctx.cat || 'ocio', kind: ctx.kind || 'flor', bloomId: bloom.id };
    chime();
  }
  const todayEnergy = () => (state.energy && state.energy.date === today()) ? state.energy.level : null;
  function toggleTask(t) {
    t.done = !t.done;
    if (t.done) { t.doneDate = today(); const b = addBloom(t.id, t.cat, 'flor'); celebrate({ energy: todayEnergy(), cat: t.cat, weight: t.weight }, b); }
    else { t.doneDate = ''; removeBlooms(t.id); }
    commit();
  }
  function deleteItem(listName, item, label) {
    const list = state[listName]; const idx = list.indexOf(item); if (idx < 0) return;
    const removed = state.blooms.filter(b => b.src === item.id);
    list.splice(idx, 1); removeBlooms(item.id);
    showToast(label, () => { state[listName].splice(Math.min(idx, state[listName].length), 0, item); state.blooms.push(...removed); commit(); });
    commit();
  }
  function moveTomorrow(t) { t.date = L.addDays(t.date < today() ? today() : t.date, 1); t.carried = false; showToast('Pasada para el día siguiente. Sin culpa. 😌'); commit(); }
  function addTask(text, date, cat, weight, time) {
    const clean = L.cleanText(text); if (!clean) return false;
    if (state.tasks.length >= L.MAX_ITEMS) {
      const oldest = state.tasks.filter(x => x.done).sort((a, b) => a.date < b.date ? -1 : 1)[0];
      if (!oldest) { showToast('Tenés demasiadas tareas pendientes. Borrá algunas para sumar nuevas.'); return false; }
      state.tasks.splice(state.tasks.indexOf(oldest), 1);
    }
    state.tasks.push({ id: L.uid(), text: clean, date, cat: L.CATS.includes(cat) ? cat : 'ocio', weight: L.WEIGHTS.includes(weight) ? weight : 'media',
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(time || '') ? time : '', done: false, doneDate: '', carried: false, created: Date.now(), ex: false });
    commit(); return true;
  }
  function addMeal(name, kcal, meal) {
    const n = L.cleanText(name, 60); const k = Math.round(Number(kcal));
    if (!n || !Number.isFinite(k) || k < 0 || k > 3000) return false;
    state.meals.push({ id: L.uid(), date: today(), name: n, kcal: k, meal: L.MEALS.includes(meal) ? meal : 'snack', ex: false });
    if (state.meals.length > L.MAX_ITEMS) state.meals = state.meals.slice(-L.MAX_ITEMS);
    return true;
  }
  function groupItems(items) { const out = []; for (const f of items) { const g = out.find(x => x.f.id === f.id); if (g) g.n++; else out.push({ f, n: 1 }); } return out; }
  function waterOf(d) { return state.water.find(w => w.date === d); }

  let toastTimer = null;
  function showToast(text, undo) {
    ui.toast = { text, undo }; clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast = null; renderOverlays(); }, 5000);
    renderOverlays();
  }

  // ---- Vistas ----
  function catChooser(current, onPick, idp) {
    return h('div', { class: 'seg', role: 'group', 'aria-label': 'Área' },
      L.CATS.map(c => h('button', { type: 'button', class: 'seg-btn ' + col(c), id: idp + '-' + c, 'aria-pressed': String(current === c), onclick: () => onPick(c) }, h('span', { class: 'dot ' + c }), CAT_LABEL[c])));
  }
  function keepValues(ids, fn) {
    const vals = ids.map(id => { const el = document.getElementById(id); return el ? el.value : ''; });
    fn();
    ids.forEach((id, i) => { const el = document.getElementById(id); if (el) el.value = vals[i]; });
  }

  function viewHoy() {
    const t = today(), d = ui.date, isToday = d === t;
    const out = [];
    if (state.examples) out.push(h('div', { class: 'note comida' }, h('p', { text: 'Estás viendo ejemplos para que pruebes. Tachá una tarea y mirá la magia. ✨' }),
      h('button', { class: 'btn small', type: 'button', id: 'clear-examples', onclick: clearExamples, text: 'Borrar ejemplos' })));
    if (movedNotice && isToday) out.push(h('div', { class: 'note facu' }, h('p', { text: movedNotice === 1 ? 'Pasamos 1 pendiente de días anteriores a hoy. Cero drama.' : `Pasamos ${movedNotice} pendientes de días anteriores a hoy. Cero drama.` }),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => { movedNotice = 0; render(); }, text: 'Dale' })));
    if (Cloud.user && /muchos/.test(Cloud.status)) out.push(h('div', { class: 'note ocio' }, h('p', { text: Cloud.status })));
    if (!storageOk) out.push(h('div', { class: 'note ocio' }, h('p', { text: 'Este navegador no deja guardar datos. Lo que cargues se pierde al cerrar.' })));

    if (isToday && state.hardDay === t) return out.concat(hardDayView());
    if (isToday) {
      const ins = L.dayInsight(state, t), burn = L.burnoutAlert(state, t);
      if (burn) out.push(h('div', { class: 'note facu', role: 'status' }, h('p', { text: 'Venís de varios días con poco descanso y mucho estrés. ¿Y si hoy bajamos un cambio? 💛' }),
        h('button', { class: 'btn facu small', type: 'button', id: 'hard-from-alert', onclick: () => { state.hardDay = t; commit(); }, text: 'Modo día difícil' })));
      else if (ins) out.push(h('div', { class: 'note facu', role: 'status' }, h('p', { text: '💡 ' + ins.text })));
      out.push(checkinCard());
      out.push(prioritiesCard());
    }
    if (isToday) { const pc = petTodayCard(); if (pc) out.push(pc); }
    if (isToday) out.push(h('div', { class: 'feature-row' },
      h('button', { type: 'button', class: 'feature-btn celu', id: 'open-celu', onclick: () => { switchTab('celu'); loadCelu(); } },
        h('span', { class: 'fe', 'aria-hidden': 'true', text: '📱' }), h('b', { text: 'Mi tiempo en el celu' }), h('small', { text: 'Ocio vs. productivo' })),
      h('button', { type: 'button', class: 'feature-btn foto', id: 'open-foto', onclick: () => { ui.foto = { estado: 'inicio' }; switchTab('foto'); } },
        h('span', { class: 'fe', 'aria-hidden': 'true', text: '📸' }), h('b', { text: '¿Cómo estás hoy?' }), h('small', { text: 'Subí una selfie' }))));
    const dayBlooms = state.blooms.filter(b => b.date === d && b.kind === 'flor');
    const gw = h('div', { class: 'garden-wrap' }, gardenSVG(dayBlooms, [], 110, ui.celebrate ? ui.celebrate.bloomId : null, dayBlooms.length ? `Jardín del día con ${dayBlooms.length} flores` : 'Jardín del día, todavía sin flores'));
    if (!dayBlooms.length) gw.appendChild(h('p', { class: 'garden-empty', text: isToday ? 'Tachá algo y aparece tu primera flor del día.' : 'Este día no tiene flores.' }));
    out.push(gw);

    const dayTasks = state.tasks.filter(x => x.date === d);
    const ordered = L.orderTasks(dayTasks, isToday ? todayEnergy() : null);
    const doneN = dayTasks.filter(x => x.done).length;
    out.push(h('section', { class: 'card', 'aria-labelledby': 'day-h' },
      h('div', { class: 'datebar' },
        h('button', { class: 'round-btn', type: 'button', 'aria-label': 'Día anterior', id: 'prev-day', onclick: () => { ui.date = L.addDays(d, -1); render(); } }, chev(-1)),
        h('h2', { id: 'day-h', text: relDay(d) }),
        h('button', { class: 'round-btn', type: 'button', 'aria-label': 'Día siguiente', id: 'next-day', onclick: () => { ui.date = L.addDays(d, 1); render(); } }, chev(1))),
      h('p', { class: 'muted', text: dayTasks.length ? `${doneN} de ${dayTasks.length} hechas` + (isToday ? '' : ' · ' + prettyDate(d)) : prettyDate(d) }),
      dayTasks.length ? h('ul', { class: 'tasks' }, ordered.map(taskItem)) : h('p', { class: 'empty', text: 'Nada planeado. Sumá algo abajo o disfrutá el día libre. 🌈' }),
      !isToday ? h('button', { type: 'button', class: 'link-btn', onclick: () => { ui.date = t; render(); }, text: 'Volver a hoy' }) : null));
    out.push(addTaskForm(d));
    return out;
  }

  const MOOD_EMO = ['', '😣', '😕', '😐', '🙂', '😄'], MOOD_TXT = ['', 'Muy mal', 'Mal', 'Más o menos', 'Bien', 'Genial'];
  const STRESS_TXT = ['', 'Tranqui', 'Algo', 'Mucho'], SLEEPQ_TXT = ['', 'Mal', 'Más o menos', 'Bien'];
  function todayCheckin() { return state.checkins.find(c => c.date === today()) || null; }
  function setCheckin(field, val) {
    const t = today(); let c = state.checkins.find(x => x.date === t);
    if (!c) { c = { date: t, mood: 0, stress: 0, sleepH: 0, sleepQ: 0, bed: '' }; state.checkins.push(c); if (state.checkins.length > 400) state.checkins = state.checkins.slice(-400); }
    c[field] = c[field] === val ? 0 : val; commit();
  }
  function checkinCard() {
    const c = todayCheckin() || {}, en = todayEnergy();
    const complete = c.mood && c.stress && c.sleepH && c.sleepQ && en;
    if (complete && !ui.ckEdit) {
      const card = h('section', { class: 'card', 'aria-label': 'Tu check-in de hoy' },
        h('div', { class: 'row' }, h('p', { class: 'eyebrow spacer', text: 'Tu check-in de hoy' }), h('button', { type: 'button', class: 'link-btn', id: 'ck-edit', onclick: () => { ui.ckEdit = true; render(); }, text: 'Editar' })),
        h('div', { class: 'ck-sum' }, h('span', { class: 'chip facu', text: MOOD_EMO[c.mood] + ' ' + MOOD_TXT[c.mood] }), h('span', { class: 'chip ocio', text: 'Estrés: ' + STRESS_TXT[c.stress].toLowerCase() }),
          h('span', { class: 'chip salud', text: ENERGY_LABEL[en] }), h('span', { class: 'chip empleo', text: `😴 ${c.sleepH >= 9 ? '9+' : c.sleepH} h · ${SLEEPQ_TXT[c.sleepQ].toLowerCase()}` })),
        h('p', { class: 'small-note', text: ENERGY_TIP[en] }));
      if (en === 'baja' && !state.tasks.some(x => x.date === today() && x.cat === 'yo' && !x.done)) card.appendChild(h('div', null, h('button', { type: 'button', class: 'btn yo', id: 'add-me-time', onclick: () => addTask('Un rato para mí: 20 minutos', today(), 'yo', 'liviana', ''), text: '+ Sumar un rato para mí' })));
      return card;
    }
    const segRow = (field, opts, idp) => h('div', { class: 'seg', role: 'group' }, opts.map(([v, lb]) => h('button', { type: 'button', class: 'seg-btn', id: idp + v, 'aria-pressed': String(c[field] === v), onclick: () => setCheckin(field, v), text: lb })));
    return h('section', { class: 'card', 'aria-labelledby': 'ck-h' }, h('p', { class: 'eyebrow', text: 'Check-in de 30 segundos' }), h('h2', { id: 'ck-h', text: '¿Cómo venís hoy?' }),
      h('div', { class: 'ck-row' }, h('span', { class: 'lbl', text: 'Ánimo' }),
        h('div', { class: 'emo-row', role: 'group', 'aria-label': 'Ánimo' }, [1, 2, 3, 4, 5].map(v => h('button', { type: 'button', class: 'emo-btn', id: 'mood-' + v, 'aria-pressed': String(c.mood === v), 'aria-label': MOOD_TXT[v], title: MOOD_TXT[v], onclick: () => setCheckin('mood', v), text: MOOD_EMO[v] })))),
      h('div', { class: 'ck-row' }, h('span', { class: 'lbl', text: 'Estrés' }), segRow('stress', [[1, 'Tranqui'], [2, 'Algo'], [3, 'Mucho']], 'stress-')),
      h('div', { class: 'ck-row' }, h('span', { class: 'lbl', text: 'Energía' }),
        h('div', { class: 'energy-opts compact' }, L.ENERGIES.map(lv => h('button', { type: 'button', class: 'energy-btn ' + lv, id: 'energy-' + lv, 'aria-pressed': String(en === lv), onclick: () => { state.energy = { date: today(), level: lv }; commit(); } }, battery(lv), ENERGY_LABEL[lv])))),
      h('div', { class: 'ck-row' }, h('span', { class: 'lbl', text: '¿Cuánto dormiste?' }), segRow('sleepH', [[5, '5 o menos'], [6, '6 h'], [7, '7 h'], [8, '8 h'], [9, '9 o más']], 'sleep-')),
      h('div', { class: 'ck-row' }, h('span', { class: 'lbl', text: '¿Cómo dormiste?' }), segRow('sleepQ', [[1, 'Mal'], [2, 'Más o menos'], [3, 'Bien']], 'sq-')),
      complete ? h('div', null, h('button', { type: 'button', class: 'btn facu small', id: 'ck-done', onclick: () => { ui.ckEdit = false; render(); }, text: 'Listo' })) : h('p', { class: 'small-note', text: '🔒 Tu ánimo y tu sueño quedan solo en este celu.' }));
  }
  function togglePrio(t) {
    if (!t.prio && state.tasks.filter(x => x.date === t.date && x.prio).length >= 3) { showToast('Ya tenés 3 prioridades. Menos es más 😉'); return; }
    t.prio = !t.prio; commit();
  }
  function prioritiesCard(minimal) {
    const t = today(), pr = state.tasks.filter(x => x.date === t && x.prio).sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : 1);
    return h('section', { class: 'card', 'aria-labelledby': 'prio-h' }, h('p', { class: 'eyebrow', text: minimal ? 'Hoy alcanza con esto' : 'Lo importante' }), h('h2', { id: 'prio-h', text: 'Tus 3 prioridades' }),
      pr.length ? h('ol', { class: 'timeline' }, pr.map(x => h('li', { class: 'tl-item' + (x.done ? ' done' : '') },
        h('span', { class: 'tl-dot dot ' + col(x.cat), 'aria-hidden': 'true' }),
        h('div', { class: 'tl-body' }, h('b', { text: x.text }), h('small', { text: (x.time || 'Sin hora') + ' · ' + CAT_LABEL[x.cat] })),
        h('button', { type: 'button', class: 'check c-' + col(x.cat), role: 'checkbox', 'aria-checked': String(x.done), 'aria-label': (x.done ? 'Desmarcar: ' : 'Marcar como hecha: ') + x.text, onclick: () => toggleTask(x) }, checkIcon()))))
        : h('p', { class: 'muted', text: 'Marcá con ☆ hasta 3 cosas importantes de hoy. Lo demás, si sale, sale 😉' }),
      minimal ? null : h('div', null, h('button', { type: 'button', class: 'btn ghost small', id: 'hard-day', onclick: () => { state.hardDay = t; commit(); window.scrollTo(0, 0); }, text: '🫂 Hoy es un día difícil' })));
  }
  function hardDayView() {
    const out = [h('section', { class: 'card hard-card', 'aria-labelledby': 'hard-h' }, h('p', { class: 'eyebrow', text: 'Modo día difícil' }), h('h2', { id: 'hard-h', text: 'Hoy vamos despacito 🫂' }),
      h('p', { class: 'muted', text: 'Nada de listas largas. Respirá con el círculo un minuto, y después elegí una sola cosa.' }),
      h('div', { class: 'breath', 'aria-label': 'Respiración guiada: inhalá cuatro segundos, exhalá seis' }, h('div', { class: 'breath-circle' }), h('span', { class: 'breath-txt in', text: 'Inhalá' }), h('span', { class: 'breath-txt out', text: 'Exhalá' })),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn yo small', onclick: () => addTask('Un rato para mí: 20 minutos', today(), 'yo', 'liviana', ''), text: '+ Un rato para mí' }),
        h('button', { type: 'button', class: 'btn ghost small', id: 'hard-off', onclick: () => { state.hardDay = ''; commit(); }, text: 'Volver a la vista completa' })))];
    out.push(prioritiesCard(true));
    const pc = petTodayCard(); if (pc) out.push(pc);
    return out;
  }
  function taskItem(t) {
    const pending = !t.done;
    return h('li', { class: 'task' + (t.done ? ' done' : '') },
      h('button', { type: 'button', class: 'check c-' + col(t.cat), role: 'checkbox', 'aria-checked': String(t.done), 'aria-label': (t.done ? 'Desmarcar: ' : 'Marcar como hecha: ') + t.text, onclick: () => toggleTask(t) }, checkIcon()),
      h('div', { class: 'task-body' }, h('span', { class: 'task-text', text: t.text }),
        h('div', { class: 'meta' }, h('span', { class: 'chip ' + col(t.cat) }, h('span', { class: 'dot ' + col(t.cat) }), CAT_LABEL[t.cat]),
          h('span', { class: 'weight-' + t.weight, text: WEIGHT_LABEL[t.weight] }),
          t.time ? h('span', { text: '· ' + t.time }) : null,
          t.carried && pending ? h('span', { text: '· viene de antes' }) : null,
          t.ex ? h('span', { text: '· ejemplo' }) : null)),
      h('div', { class: 'task-actions' },
        h('button', { type: 'button', class: 'star-btn', 'aria-pressed': String(!!t.prio), 'aria-label': (t.prio ? 'Quitar de prioridades: ' : 'Marcar como prioridad: ') + t.text, onclick: () => togglePrio(t), text: t.prio ? '★' : '☆' }),
        pending ? h('button', { type: 'button', class: 'act-icon', title: 'Pasar a mañana', 'aria-label': 'Pasar al día siguiente: ' + t.text, onclick: () => moveTomorrow(t) }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M5 12h12M13 6l6 6-6 6' }))) : null,
        h('button', { type: 'button', class: 'act-icon', title: 'Borrar', 'aria-label': 'Borrar: ' + t.text, onclick: () => deleteItem('tasks', t, 'Tarea borrada') }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' })))));
  }

  function addTaskForm(d) {
    const f = ui.form;
    const input = h('input', { class: 'field', id: 'task-text', type: 'text', maxlength: L.MAX_TEXT, placeholder: '¿Qué querés hacer?', autocomplete: 'off', 'aria-label': 'Nueva tarea' });
    const time = h('input', { class: 'field', id: 'task-time', type: 'time', 'aria-label': 'Hora (opcional)' });
    const rel = relDay(d);
    return h('form', { class: 'card add-form', id: 'add-task-form', autocomplete: 'off', onsubmit: e => {
      e.preventDefault();
      if (addTask(input.value, d, f.cat, f.weight, time.value)) { const el = document.getElementById('task-text'); if (el) el.focus(); } else input.focus();
    } },
      h('h2', { text: 'Sumar a ' + (/^(Hoy|Mañana|Ayer)$/.test(rel) ? rel.toLowerCase() : 'el ' + rel.toLowerCase()) }),
      input,
      h('span', { class: 'lbl', text: 'Área' }),
      catChooser(f.cat, c => { f.cat = c; keepValues(['task-text', 'task-time'], render); }, 'cat'),
      h('span', { class: 'lbl', text: '¿Cuánta energía te pide?' }),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Energía que pide' }, L.WEIGHTS.map(w => h('button', { type: 'button', class: 'seg-btn', id: 'w-' + w, 'aria-pressed': String(f.weight === w), onclick: () => { f.weight = w; keepValues(['task-text', 'task-time'], render); } }, WEIGHT_LABEL[w]))),
      h('div', { class: 'form-row' }, time, h('button', { class: 'btn ' + col(f.cat), type: 'submit', id: 'add-task-btn', text: '+ Agregar' })));
  }

  function weekReportCard(ws) {
    const r = L.weekReport(state, ws), moodE = r.moodAvg ? MOOD_EMO[Math.round(r.moodAvg)] : '—';
    let msg = r.done ? `Cumpliste ${r.done} ${r.done === 1 ? 'cosa' : 'cosas'} esta semana.` : 'Semana tranqui de tareas.';
    if (r.topCat) msg += ` Le dedicaste más a ${CAT_LABEL[r.topCat].toLowerCase()}.`;
    if (r.sleepAvg && r.sleepAvg < 7) msg += ' Dormiste poquito: ¿probamos acostarnos 30 minutos antes? 😴';
    else if (r.stressDays >= 3) msg += ' Fue intensa. ¿Ajustamos la semana que viene? 💛';
    else msg += ' ¡Bien ahí! ✨';
    return h('section', { class: 'card', 'aria-labelledby': 'rep-h' }, h('p', { class: 'eyebrow', text: 'Resumen' }), h('h2', { id: 'rep-h', text: 'Tu semana en un vistazo' }),
      h('div', { class: 'tiles' },
        h('div', { class: 'tile' }, h('b', { text: '✓ ' + r.done }), h('small', { text: 'hechas' })),
        h('div', { class: 'tile' }, h('b', { text: '🌸 ' + r.flowers }), h('small', { text: 'flores' })),
        h('div', { class: 'tile' }, h('b', { text: r.sleepAvg ? String(r.sleepAvg).replace('.', ',') + ' h' : '—' }), h('small', { text: 'sueño promedio' })),
        h('div', { class: 'tile' }, h('b', { text: moodE }), h('small', { text: 'ánimo promedio' })),
        h('div', { class: 'tile' }, h('b', { text: '📖 ' + r.readMin }), h('small', { text: 'min de lectura' }))),
      h('div', { class: 'note facu' }, h('p', { text: msg })));
  }
  function viewSemana() {
    const t = today(), dates = L.weekDates(ui.date), ws = dates[0];
    const days = h('div', { class: 'week' }, dates.map(d => {
      const ts = state.tasks.filter(x => x.date === d), dn = ts.filter(x => x.done).length;
      return h('button', { type: 'button', class: 'day' + (d === t ? ' today' : ''), 'aria-label': `${prettyDate(d)}: ${dn} de ${ts.length} hechas`, onclick: () => { ui.date = d; switchTab('hoy'); } },
        h('span', { text: DOW[L.weekday(d)] }), h('b', { text: String(+d.slice(8)) }), ring(ts.length ? dn / ts.length * 100 : 0, 28, 4));
    }));
    const sum = L.weekSummary(state, ws);
    const max = Math.max(1, ...L.CATS.map(c => sum.byCat[c]));
    const wg = state.weekGoals.filter(w => w.week === ws);
    const wInput = h('input', { class: 'field', id: 'wgoal-text', type: 'text', maxlength: L.MAX_TEXT, placeholder: 'Ej.: ir dos veces al gym', 'aria-label': 'Nueva meta de la semana' });
    return [
      weekReportCard(ws),
      h('section', { class: 'card', 'aria-labelledby': 'wk-h' },
        h('div', { class: 'datebar' },
          h('button', { class: 'round-btn', type: 'button', 'aria-label': 'Semana anterior', onclick: () => { ui.date = L.addDays(ws, -7); render(); } }, chev(-1)),
          h('h2', { id: 'wk-h', text: ws === L.weekStart(t) ? 'Esta semana' : 'Semana del ' + (+ws.slice(8)) + ' de ' + MONTHS[+ws.slice(5, 7) - 1] }),
          h('button', { class: 'round-btn', type: 'button', 'aria-label': 'Semana siguiente', onclick: () => { ui.date = L.addDays(ws, 7); render(); } }, chev(1))),
        days, h('p', { class: 'small-note', text: 'Tocá un día para ver y planear sus tareas.' })),
      h('section', { class: 'card', 'aria-labelledby': 'wg-h' }, h('p', { class: 'eyebrow', text: 'Corto plazo' }), h('h2', { id: 'wg-h', text: 'Metas de la semana' }),
        wg.length ? h('ul', { class: 'steps' }, wg.map(w => h('li', { class: 'step' + (w.done ? ' done' : '') },
          h('button', { type: 'button', class: 'check c-empleo', role: 'checkbox', 'aria-checked': String(w.done), 'aria-label': w.text, onclick: () => {
            w.done = !w.done;
            if (w.done) { const b = addBloom(w.id, 'yo', 'flor'); celebrate({ kind: 'meta', cat: 'yo' }, b); } else removeBlooms(w.id);
            commit();
          } }, checkIcon()),
          h('span', { class: 'spacer', text: w.text + (w.ex ? ' (ejemplo)' : '') }),
          h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Borrar meta: ' + w.text, onclick: () => deleteItem('weekGoals', w, 'Meta borrada'), text: 'Borrar' })))) :
          h('p', { class: 'empty', text: 'Dos o tres metas chicas alcanzan para una semana bomba.' }),
        h('form', { class: 'form-row', onsubmit: e => { e.preventDefault(); const txt = L.cleanText(wInput.value); if (!txt) return; if (state.weekGoals.length >= L.MAX_WEEKGOALS) state.weekGoals.shift(); state.weekGoals.push({ id: L.uid(), text: txt, week: ws, done: false, ex: false }); commit(); const el = document.getElementById('wgoal-text'); if (el) el.focus(); } },
          wInput, h('button', { class: 'btn empleo', type: 'submit', text: '+ Sumar' }))),
      h('section', { class: 'card', 'aria-labelledby': 'sum-h' }, h('p', { class: 'eyebrow', text: 'Tu semana en flores' }),
        h('h2', { id: 'sum-h', text: sum.total === 1 ? '1 logro esta semana' : `${sum.total} logros esta semana` }),
        h('div', { class: 'bars' }, L.CATS.map(c => h('div', { class: 'bar-row' }, h('span', null, h('span', { class: 'dot ' + col(c) }), ' ' + CAT_LABEL[c]), bar(sum.byCat[c] / max * 100, col(c)), h('span', { class: 'num', text: String(sum.byCat[c]) }))))),
    ];
  }

  function viewComida() {
    const t = today();
    const bal = L.dayBalance(state, t);
    const minor = state.profile.age > 0 && state.profile.age < 18;
    const nums = state.calorias && !minor;
    const scale = Math.max(bal.used, bal.eaten, 1);
    const hr = new Date().getHours();
    let msg;
    if (bal.eaten === 0) msg = 'Todavía no anotaste comidas hoy. Cuando quieras, sumá lo que vayas comiendo.';
    else if (hr >= 19 && bal.eaten < bal.used * 0.5) msg = 'Parece que hoy comiste poco para todo lo que hiciste. Tu cuerpo necesita energía: ¿una merienda o cena rica?';
    else msg = 'Comé rico, variado y escuchá a tu cuerpo. 💛';

    const water = waterOf(t); const wc = water ? water.count : 0;
    const glasses = h('div', { class: 'water', role: 'group', 'aria-label': `Agua: ${wc} de 8 vasos` }, Array.from({ length: 8 }, (_, i) => h('button', { type: 'button', class: 'glass', 'aria-label': `Vaso ${i + 1}${i < wc ? ', tomado' : ''}`, onclick: () => {
      const prev = wc; const next = i < wc ? i : i + 1;
      let w = waterOf(t); if (!w) { w = { date: t, count: 0 }; state.water.push(w); if (state.water.length > 400) state.water = state.water.slice(-400); }
      w.count = next;
      const src = 'agua' + t.replace(/-/g, '');
      if (prev < 8 && next >= 8) { const b = addBloom(src, 'salud', 'flor'); celebrate({ cat: 'salud' }, b); }
      if (prev >= 8 && next < 8) removeBlooms(src);
      commit();
    } }, glassIcon(i < wc))));

    const q = ui.foodQuery.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const results = (q ? L.FOODS.filter(f => f.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)) : L.FOODS.slice(0, 8)).slice(0, 10);
    const search = h('input', { class: 'field', id: 'food-q', type: 'search', maxlength: 40, placeholder: 'Buscá: medialuna, milanesa, mate…', autocomplete: 'off', 'aria-label': 'Buscar comida', value: ui.foodQuery,
      oninput: e => { ui.foodQuery = L.cleanText(e.target.value, 40); const pos = e.target.selectionStart; render(); const el = document.getElementById('food-q'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (err) { /* nada */ } } } });
    const customName = h('input', { class: 'field', id: 'custom-name', type: 'text', maxlength: 60, placeholder: 'Otra comida', 'aria-label': 'Nombre de otra comida' });
    const customKcal = h('input', { class: 'field', id: 'custom-kcal', type: 'number', min: 0, max: 3000, step: 1, inputmode: 'numeric', placeholder: 'kcal aprox.', 'aria-label': 'Calorías aproximadas' });

    const todays = state.meals.filter(m => m.date === t);
    const byMeal = L.MEALS.map(m => ({ m, items: todays.filter(x => x.meal === m) })).filter(g => g.items.length);

    const acts = state.acts.filter(a => a.date === t);
    const actSel = L.ACTIVITIES.find(a => a.id === ui.actSel) || L.ACTIVITIES[0];
    const minutes = h('input', { class: 'field', id: 'act-min', type: 'number', min: 1, max: 600, step: 1, inputmode: 'numeric', placeholder: 'Minutos', 'aria-label': 'Minutos de actividad' });
    const kg = state.profile.weight || 60;

    const menu = minor ? null : ui.menu;
    return [
      !nums && !minor ? null : minor ? h('section', { class: 'card' }, h('p', { class: 'eyebrow', text: 'Tu energía de hoy' }), h('h2', { text: 'Comé rico y variado 💛' }),
        h('p', { class: 'muted', text: 'A tu edad la energía que necesitás depende de cómo estás creciendo, así que no hacemos cuentas de calorías. Si tenés dudas, lo mejor es hablarlo con una profesional de la salud.' })) :
      h('section', { class: 'card', 'aria-labelledby': 'bal-h' }, h('p', { class: 'eyebrow', text: 'Tu energía de hoy' }), h('h2', { id: 'bal-h', text: 'Lo que comiste y lo que usó tu cuerpo' }),
        h('div', { class: 'balance' },
          h('div', { class: 'bal-row' }, h('span', { text: 'Lo que comiste' }), h('span', { class: 'num', text: nums ? bal.eaten + ' kcal' : '' }), bar(bal.eaten / scale * 100, 'comida')),
          h('div', { class: 'bal-row' }, h('span', { text: 'Lo que usó tu cuerpo' }), h('span', { class: 'num', text: nums ? '≈ ' + bal.used + ' kcal' : '' }), bar(bal.used / scale * 100, 'salud')),
          nums && bal.burned ? h('p', { class: 'small-note', text: `Incluye ≈ ${bal.burned} kcal de movimiento.` }) : null),
        h('div', { class: 'note salud' }, h('p', { text: msg })),
        h('p', { class: 'small-note', text: bal.personal ? 'Calculado con tu perfil. Todo es aproximado.' : 'Usamos una referencia general de 2000 kcal. Completá tu perfil en Ajustes para que sea tuya.' })),

      h('section', { class: 'card', 'aria-labelledby': 'water-h' }, h('p', { class: 'eyebrow', text: 'Salud' }), h('h2', { id: 'water-h', text: wc >= 8 ? '¡8 vasos! Hidratadísima. 💧' : `Agua: ${wc} de 8 vasos` }), glasses),

      h('section', { class: 'card', 'aria-labelledby': 'food-h' }, h('p', { class: 'eyebrow', text: 'Alimentación' }), h('h2', { id: 'food-h', text: 'Anotá lo que comiste' }),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Comida del día' }, L.MEALS.map(m => h('button', { type: 'button', class: 'seg-btn comida', 'aria-pressed': String(ui.mealSel === m), onclick: () => { ui.mealSel = m; keepValues(['custom-name', 'custom-kcal'], render); } }, MEAL_LABEL[m]))),
        search,
        h('div', { class: 'results' }, results.length ? results.map(f => h('button', { type: 'button', class: 'food-pick', 'aria-label': `Agregar ${f.name}, ${f.portion}`, onclick: () => { if (addMeal(f.name, f.kcal, ui.mealSel)) { commit(); showToast(`Anotaste: ${f.name} (${MEAL_LABEL[ui.mealSel].toLowerCase()})`); } } },
          h('span', { text: f.name }), h('small', { text: f.portion + (nums ? ' · ' + f.kcal + ' kcal' : '') }))) : h('p', { class: 'small-note', text: 'No está en la lista. Cargala abajo.' })),
        h('form', { class: 'form-row', onsubmit: e => { e.preventDefault(); if (addMeal(customName.value, !nums ? 0 : customKcal.value === '' ? NaN : Number(customKcal.value), ui.mealSel)) commit(); else showToast(nums ? 'Poné un nombre y las calorías (entre 0 y 3000).' : 'Poné qué comiste.'); } },
          customName, nums ? customKcal : null, h('button', { class: 'btn comida', type: 'submit', text: '+ Anotar' })),
        byMeal.length ? byMeal.map(g => h('div', null, h('p', { class: 'lbl', text: MEAL_LABEL[g.m] + (nums ? ' · ' + g.items.reduce((a, x) => a + x.kcal, 0) + ' kcal' : '') }),
          h('ul', { class: 'food-list' }, g.items.map(m => h('li', { class: 'food-item' }, h('span', { class: 'spacer', text: m.name + (m.ex ? ' (ejemplo)' : '') }), nums ? h('span', { class: 'num', text: m.kcal + ' kcal' }) : null,
            h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Quitar ' + m.name, onclick: () => deleteItem('meals', m, 'Comida quitada'), text: 'Quitar' })))))) :
          h('p', { class: 'empty', text: 'Hoy todavía no anotaste comidas.' })),

      minor ? null : h('section', { class: 'card', 'aria-labelledby': 'menu-h' }, h('p', { class: 'eyebrow', text: 'Idea rica' }), h('h2', { id: 'menu-h', text: 'Proponeme un menú' }),
        h('p', { class: 'muted', text: 'Un día de comidas caseras y variadas, pensado para la energía que usás.' }),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn comida', id: 'menu-btn', onclick: () => { ui.menu = L.proposeMenu(bal.need); render(); }, text: menu ? '🎲 Otra opción' : '✨ Proponeme' })),
        menu ? h('div', { class: 'stack' }, Object.keys(menu.meals).map(mk => h('div', { class: 'menu-meal' }, h('div', { class: 'row' }, h('h4', { class: 'spacer', text: MEAL_LABEL[mk] + (nums ? ' · ' + menu.meals[mk].kcal + ' kcal' : '') }),
          h('button', { type: 'button', class: 'btn small comida', onclick: () => { menu.meals[mk].items.forEach(f => addMeal(f.name, f.kcal, mk)); commit(); showToast(MEAL_LABEL[mk] + ' anotado. ¡Buen provecho!'); }, text: '¡Lo comí!' })),
          h('ul', null, groupItems(menu.meals[mk].items).map(g => h('li', { text: (g.n > 1 ? g.n + ' × ' : '') + g.f.name + ' (' + g.f.portion + ')' }))))),
          nums ? h('p', { class: 'small-note', text: `Total ≈ ${menu.total} kcal.` }) : null) : null),

      h('section', { class: 'card', 'aria-labelledby': 'act-h' }, h('p', { class: 'eyebrow', text: 'Movimiento' }), h('h2', { id: 'act-h', text: nums ? 'Lo que gastaste moviéndote' : 'Movimiento de hoy' }),
        h('div', { class: 'results' }, L.ACTIVITIES.map(a => h('button', { type: 'button', class: 'food-pick act-pick', 'aria-pressed': String(ui.actSel === a.id), onclick: () => { ui.actSel = a.id; keepValues(['act-min'], render); } }, h('span', { text: a.name })))),
        h('form', { class: 'form-row', onsubmit: e => {
          e.preventDefault(); const m = Math.round(Number(minutes.value));
          if (!Number.isFinite(m) || m < 1 || m > 600) { showToast('Poné entre 1 y 600 minutos.'); return; }
          const kc = L.kcalBurned(actSel.met, kg, m);
          state.acts.push({ id: L.uid(), date: t, name: actSel.name, minutes: m, kcal: kc, ex: false });
          if (state.acts.length > L.MAX_ITEMS) state.acts = state.acts.slice(-L.MAX_ITEMS);
          const b = addBloom(state.acts[state.acts.length - 1].id, 'salud', 'flor'); celebrate({ cat: 'salud', energy: todayEnergy() }, b); commit();
        } }, minutes, h('button', { class: 'btn salud', type: 'submit', text: '+ ' + actSel.name })),
        acts.length ? h('ul', { class: 'food-list' }, acts.map(a => h('li', { class: 'food-item' }, h('span', { class: 'spacer', text: `${a.name} · ${a.minutes} min` + (a.ex ? ' (ejemplo)' : '') }), nums ? h('span', { class: 'num', text: '≈ ' + a.kcal + ' kcal' }) : null,
          h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Quitar ' + a.name, onclick: () => deleteItem('acts', a, 'Actividad quitada'), text: 'Quitar' })))) :
          h('p', { class: 'empty', text: 'Caminar, bailar, limpiar: todo suma.' }),
        h('p', { class: 'small-note', text: state.profile.weight ? 'Calculado con tu peso. Es una estimación.' : 'Estimado para 60 kg. Cargá tu peso en Ajustes si querés más precisión.' })),
      h('p', { class: 'small-note', text: 'Las calorías son valores aproximados de referencia. Si tenés indicaciones de una nutricionista o médica, seguí esas.' }),
    ];
  }

  function viewSuenos() {
    const gf = ui.goalForm, t = today();
    const input = h('input', { class: 'field', id: 'goal-text', type: 'text', maxlength: L.MAX_TEXT, placeholder: 'Ej.: recibirme, mudarme sola, viajar', 'aria-label': 'Nuevo sueño' });
    const due = h('input', { class: 'field', id: 'goal-due', type: 'date', 'aria-label': 'Fecha objetivo (opcional)', min: t });
    const cards = state.goals.map(g => {
      const p = L.goalProgress(g);
      const gr = ring(p.pct, 56, 6, 'goal-ring ring'); gr.appendChild(s('text', { x: 28, y: 32.5, 'text-anchor': 'middle' }, p.pct + '%'));
      const stepInput = h('input', { class: 'field', type: 'text', id: 'step-' + g.id, maxlength: L.MAX_TEXT, placeholder: 'Próximo pasito', 'aria-label': 'Nuevo paso para ' + g.text });
      let daysLeft = '';
      if (g.due) { const n = L.daysBetween(t, g.due); daysLeft = n > 1 ? `Faltan ${n} días` : n === 1 ? 'Falta 1 día' : n === 0 ? '¡Es hoy!' : 'La fecha pasó: ponete otra, sin culpa'; }
      return h('article', { class: 'goal' },
        h('div', { class: 'goal-head' }, gr, h('div', { class: 'spacer' }, h('h3', { text: g.text }),
          h('div', { class: 'meta' }, h('span', { class: 'chip ' + col(g.cat) }, h('span', { class: 'dot ' + col(g.cat) }), CAT_LABEL[g.cat]), h('span', { text: `${p.done} de ${p.total} pasos` }),
            daysLeft ? h('span', { text: '· ' + daysLeft }) : null, g.ex ? h('span', { text: '· ejemplo' }) : null))),
        g.steps.length ? h('ul', { class: 'steps' }, g.steps.map(st => h('li', { class: 'step' + (st.done ? ' done' : '') },
          h('button', { type: 'button', class: 'check c-' + col(g.cat), role: 'checkbox', 'aria-checked': String(st.done), 'aria-label': st.text, onclick: () => {
            st.done = !st.done;
            if (st.done) { const b = addBloom(st.id, g.cat, 'arbol'); celebrate({ kind: 'meta', cat: g.cat }, b); } else removeBlooms(st.id);
            commit();
          } }, checkIcon()),
          h('span', { class: 'spacer', text: st.text }),
          h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Quitar paso: ' + st.text, onclick: () => { g.steps = g.steps.filter(x => x !== st); removeBlooms(st.id); commit(); }, text: 'Quitar' })))) :
          h('p', { class: 'muted', text: 'Partilo en pasitos. Cada uno hace crecer su árbol. 🌳' }),
        h('form', { class: 'form-row', onsubmit: e => { e.preventDefault(); const txt = L.cleanText(stepInput.value); if (!txt) return; if (g.steps.length >= 30) { showToast('Máximo 30 pasos por sueño.'); return; } g.steps.push({ id: L.uid(), text: txt, done: false }); commit(); const el = document.getElementById('step-' + g.id); if (el) el.focus(); } },
          stepInput, h('button', { class: 'btn facu small', type: 'submit', text: '+ Paso' })),
        ui.confirm === g.id ?
          h('div', { class: 'note ocio' }, h('p', { text: '¿Borrar este sueño y sus pasos?' }),
            h('button', { class: 'btn ocio small', type: 'button', onclick: () => { g.steps.forEach(st => removeBlooms(st.id)); state.goals = state.goals.filter(x => x !== g); ui.confirm = null; commit(); }, text: 'Sí, borrar' }),
            h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = null; render(); }, text: 'Cancelar' })) :
          h('div', null, h('button', { type: 'button', class: 'tiny-btn', onclick: () => { ui.confirm = g.id; render(); }, text: 'Borrar sueño' })));
    });
    return [
      h('section', { class: 'card', 'aria-labelledby': 'dr-h' }, h('p', { class: 'eyebrow', text: 'Mediano plazo · 1 a 3 meses' }), h('h2', { id: 'dr-h', text: 'Mis sueños' }),
        cards.length ? cards : h('p', { class: 'empty', text: 'Todavía no cargaste sueños. ¿Qué te gustaría lograr en los próximos meses?' })),
      h('form', { class: 'card add-form', onsubmit: e => {
        e.preventDefault(); const txt = L.cleanText(input.value); if (!txt) { input.focus(); return; }
        if (state.goals.length >= 60) { showToast('Máximo 60 sueños.'); return; }
        state.goals.push({ id: L.uid(), text: txt, cat: gf.cat, due: L.isDateStr(due.value) ? due.value : '', steps: [], ex: false }); commit();
      } },
        h('h2', { text: 'Nuevo sueño' }), input,
        h('span', { class: 'lbl', text: 'Área' }),
        catChooser(gf.cat, c => { gf.cat = c; keepValues(['goal-text', 'goal-due'], render); }, 'gcat'),
        h('label', { class: 'lbl', for: 'goal-due', text: 'Fecha objetivo (opcional)' }),
        h('div', { class: 'form-row' }, due, h('button', { class: 'btn facu', type: 'submit', text: '🌱 Plantar sueño' }))),
      h('div', null, h('button', { type: 'button', class: 'btn salud', id: 'open-jardin', onclick: () => switchTab('jardin'), text: '🌷 Ver mi jardín' })),
    ];
  }

  function viewJardin() {
    const from = L.addDays(today(), -60);
    const bl = state.blooms.filter(b => b.date >= from).slice(-160);
    const flowers = state.blooms.filter(b => b.kind === 'flor').length;
    const steps = state.blooms.filter(b => b.kind === 'arbol').length;
    const treesN = state.goals.filter(g => L.goalProgress(g).done > 0).length;
    const gw = h('div', { class: 'garden-wrap' }, gardenSVG(bl, state.goals, 230, null, `Tu jardín: ${flowers} flores y ${treesN} árboles`));
    if (!bl.length) gw.appendChild(h('p', { class: 'garden-empty', text: 'Tu jardín empieza con tu primer logro.' }));
    return [h('section', { class: 'card', 'aria-labelledby': 'gd-h' }, h('p', { class: 'eyebrow', text: 'Últimos 60 días' }), h('h2', { id: 'gd-h', text: 'Tu jardín' }), gw,
      h('div', { class: 'row' },
        h('div', { class: 'note salud spacer' }, h('p', null, h('strong', { text: String(flowers) }), flowers === 1 ? ' flor: cada cosa hecha florece.' : ' flores: cada cosa hecha florece.')),
        h('div', { class: 'note facu spacer' }, h('p', null, h('strong', { text: String(steps) }), steps === 1 ? ' paso hacia tus sueños.' : ' pasos hacia tus sueños.'))),
      h('div', { class: 'row' }, L.CATS.map(c => h('span', { class: 'chip ' + col(c) }, h('span', { class: 'dot ' + col(c) }), CAT_LABEL[c]))),
      h('p', { class: 'muted', text: 'Acá nada se marchita. Si un día no hacés nada, el jardín te espera igual.' }))];
  }

  // ---- Cuerpo: ciclo, descanso y comida ----
  const SYMPTOM_TXT = { colicos: 'Cólicos', hinchazon: 'Hinchazón', dolor_cabeza: 'Dolor de cabeza', sensibilidad: 'Sensibilidad', acne: 'Granitos', antojos: 'Antojos', cansancio: 'Cansancio', flujo_abundante: 'Flujo abundante' };
  function fmtShort(d) { return (+d.slice(8)) + '/' + (+d.slice(5, 7)); }
  function addCycleStart(d) {
    if (!L.isDateStr(d) || d > today()) { showToast('Elegí una fecha válida (hasta hoy).'); return; }
    if (state.cycle.starts.includes(d)) { showToast('Esa fecha ya está anotada.'); return; }
    state.cycle.starts = [...state.cycle.starts, d].sort().slice(-36); commit(); showToast('Anotado 🩸 Cuidate mucho.');
  }
  function cycleCalendar(monthOffset) {
    const t = today(), base = new Date(+t.slice(0, 4), +t.slice(5, 7) - 1 + monthOffset, 1);
    const y = base.getFullYear(), m = base.getMonth(), first = L.dateToStr(base), days = new Date(y, m + 1, 0).getDate();
    const cy = state.cycle, st = L.cycleStats(cy), pl = cy.periodLen;
    const per = new Set(), pred = new Set(), ov = new Set();
    for (const s0 of cy.starts) for (let i = 0; i < pl; i++) per.add(L.addDays(s0, i));
    const last = cy.starts[cy.starts.length - 1];
    if (last) for (let k = 1; k <= 3; k++) {
      const ns = L.addDays(last, st.len * k);
      for (let i = 0; i < pl; i++) { const d = L.addDays(ns, i); if (!per.has(d)) pred.add(d); }
      const o = L.addDays(ns, -14); for (let i = -1; i <= 1; i++) ov.add(L.addDays(o, i));
    }
    if (last) { const o = L.addDays(last, st.len - 14); for (let i = -1; i <= 1; i++) ov.add(L.addDays(o, i)); }
    const cells = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'].map(x => h('span', { class: 'dow', text: x }));
    const lead = (base.getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) cells.push(h('span'));
    for (let d = 1; d <= days; d++) {
      const ds = L.addDays(first, d - 1);
      const cls = 'cd' + (per.has(ds) ? ' per' : pred.has(ds) ? ' pred' : ov.has(ds) ? ' ov' : '') + (ds === t ? ' hoy' : '');
      cells.push(h('span', { class: cls, text: String(d) }));
    }
    return h('div', { class: 'stack', style: null },
      h('div', { class: 'datebar' }, h('button', { class: 'round-btn', type: 'button', 'aria-label': 'Mes anterior', onclick: () => { ui.cyMonth = (ui.cyMonth || 0) - 1; render(); } }, chev(-1)),
        h('h3', { text: MONTHS[m].charAt(0).toUpperCase() + MONTHS[m].slice(1) + ' ' + y }),
        h('button', { class: 'round-btn', type: 'button', 'aria-label': 'Mes siguiente', onclick: () => { ui.cyMonth = (ui.cyMonth || 0) + 1; render(); } }, chev(1))),
      h('div', { class: 'cal', role: 'img', 'aria-label': 'Calendario del ciclo' }, cells),
      h('div', { class: 'cal-legend' }, h('span', null, h('i', { class: 'lg per' }), 'Período'), h('span', null, h('i', { class: 'lg pred' }), 'Período previsto'), h('span', null, h('i', { class: 'lg ov' }), 'Días fértiles aprox.')));
  }
  function cicloSection() {
    const t = today(), cy = state.cycle, out = [];
    const dateIn = h('input', { class: 'field', id: 'cy-date', type: 'date', max: t, 'aria-label': 'Fecha de inicio del período' });
    if (!cy.starts.length) {
      out.push(h('section', { class: 'card', 'aria-labelledby': 'cy-h' }, h('p', { class: 'eyebrow', text: 'Tu ciclo' }), h('h2', { id: 'cy-h', text: '¿Cuándo empezó tu último período?' }),
        h('p', { class: 'muted', text: 'Con eso calculo tus fases y te sugiero cuándo ir a full y cuándo bajar un cambio.' }),
        h('form', { class: 'form-row', onsubmit: e => { e.preventDefault(); addCycleStart(dateIn.value); } }, dateIn, h('button', { class: 'btn ocio', type: 'submit', id: 'cy-save', text: 'Guardar' })),
        h('p', { class: 'small-note', text: '🔒 Tu ciclo queda solo en este celu: no se sube a la nube.' })));
      return out;
    }
    const info = L.cycleInfo(cy, t), ph = L.PHASE_INFO[info.phase], st = L.cycleStats(cy);
    const next = info.phase === 'esperando' ? 'Tu período podría llegar en estos días.' : `Próximo período: en ${info.daysToNext} ${info.daysToNext === 1 ? 'día' : 'días'} (${fmtShort(info.nextStart)}).`;
    out.push(h('section', { class: 'card', 'aria-labelledby': 'ph-h' },
      h('div', { class: 'phase-card' }, h('div', { class: 'phase-emoji', 'aria-hidden': 'true', text: ph.emoji }),
        h('div', null, h('p', { class: 'eyebrow', text: `Día ${info.day} de ~${info.len}` }), h('h2', { id: 'ph-h', text: ph.nombre }), h('p', { class: 'muted', text: next }))),
      h('div', { class: 'note ocio' }, h('p', { text: ph.tip })),
      h('div', { class: 'row' }, cy.starts.includes(t) ? h('span', { class: 'chip ocio', text: '🩸 Anotado hoy' }) : h('button', { type: 'button', class: 'btn ocio', id: 'cy-today', onclick: () => addCycleStart(t), text: '🩸 Me vino hoy' })),
      h('form', { class: 'form-row', onsubmit: e => { e.preventDefault(); addCycleStart(dateIn.value); } }, dateIn, h('button', { class: 'btn ghost small', type: 'submit', text: 'Anotar otra fecha' })),
      h('p', { class: 'small-note', text: st.samples ? `Calculado con tus últimos ${st.samples + 1} períodos.` : 'Por ahora uso un ciclo de 28 días; con más registros se ajusta a vos.' })));
    out.push(h('section', { class: 'card' }, cycleCalendar(ui.cyMonth || 0)));
    const sy = (cy.symptoms.find(x => x.date === t) || { s: [] }).s;
    out.push(h('section', { class: 'card', 'aria-labelledby': 'sy-h' }, h('p', { class: 'eyebrow', text: 'Hoy' }), h('h2', { id: 'sy-h', text: '¿Cómo se siente tu cuerpo?' }),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Síntomas' }, L.SYMPTOMS.map(k => h('button', { type: 'button', class: 'seg-btn ocio', id: 'sy-' + k, 'aria-pressed': String(sy.includes(k)), onclick: () => {
        let e = cy.symptoms.find(x => x.date === t); if (!e) { e = { date: t, s: [] }; cy.symptoms.push(e); if (cy.symptoms.length > 400) cy.symptoms = cy.symptoms.slice(-400); }
        e.s = e.s.includes(k) ? e.s.filter(x => x !== k) : e.s.concat(k); if (!e.s.length) cy.symptoms = cy.symptoms.filter(x => x !== e); commit();
      }, text: SYMPTOM_TXT[k] })))));
    out.push(h('section', { class: 'card', 'aria-labelledby': 'cyh-h' }, h('p', { class: 'eyebrow', text: 'Historial' }), h('h2', { id: 'cyh-h', text: 'Tus últimos períodos' }),
      h('ul', { class: 'food-list' }, cy.starts.slice(-6).reverse().map(d => h('li', { class: 'food-item' }, h('span', { class: 'spacer', text: prettyDate(d) }),
        h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Quitar ' + prettyDate(d), onclick: () => { cy.starts = cy.starts.filter(x => x !== d); commit(); showToast('Fecha quitada', () => { cy.starts = [...cy.starts, d].sort(); commit(); }); }, text: 'Quitar' })))),
      h('p', { class: 'small-note', text: 'Es una estimación aproximada: cada cuerpo es distinto. No sirve como método anticonceptivo ni como diagnóstico. 🔒 Solo en este celu.' })));
    return out;
  }
  function descansoSection() {
    const t = today(), dias = Array.from({ length: 14 }, (_, i) => L.addDays(t, i - 13));
    const ck = dias.map(d => state.checkins.find(c => c.date === d) || null);
    const W = 320, H = 150, top = 14, bot = 34, bw = W / 14, sc = (H - top - bot) / 10;
    const svg = s('svg', { class: 'sleep-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Horas de sueño de las últimas dos semanas' });
    const gy = H - bot - 8 * sc; svg.appendChild(s('line', { class: 'goal', x1: 0, x2: W, y1: gy.toFixed(1), y2: gy.toFixed(1) }));
    dias.forEach((d, i) => {
      const c = ck[i], x = i * bw + bw * 0.2, w = bw * 0.6;
      if (c && c.sleepH) { const hh = c.sleepH * sc; svg.appendChild(s('rect', { class: 'bar-s', x: x.toFixed(1), y: (H - bot - hh).toFixed(1), width: w.toFixed(1), height: hh.toFixed(1), rx: 3 })); }
      svg.appendChild(s('text', { class: 'ax', x: (x + w / 2).toFixed(1), y: H - bot + 14, 'text-anchor': 'middle' }, c && c.mood ? MOOD_EMO[c.mood] : '·'));
      svg.appendChild(s('text', { class: 'ax', x: (x + w / 2).toFixed(1), y: H - 4, 'text-anchor': 'middle' }, DOW[L.weekday(d)].charAt(0)));
    });
    const hs = ck.filter(c => c && c.sleepH).map(c => c.sleepH), avg = hs.length ? hs.reduce((a, b) => a + b, 0) / hs.length : 0;
    const tip = !hs.length ? 'Completá el check-in de Hoy y acá vas a ver cómo dormís y cómo te sentís.' : avg < 7 ? `Promedio: ${avg.toFixed(1).replace('.', ',')} h. Probá acostarte 30 minutos antes y dejar el celu lejos de la cama 😴` : `Promedio: ${avg.toFixed(1).replace('.', ',')} h. ¡Muy bien! Tu cuerpo te lo agradece 💤`;
    return [h('section', { class: 'card', 'aria-labelledby': 'sl-h' }, h('p', { class: 'eyebrow', text: 'Últimas 2 semanas' }), h('h2', { id: 'sl-h', text: 'Sueño y ánimo' }), svg,
      h('p', { class: 'small-note', text: 'Barras: horas dormidas (línea: 8 h). Caritas: tu ánimo de ese día.' }), h('div', { class: 'note empleo' }, h('p', { text: tip }))),
      checkinCard()];
  }
  function viewCuerpo() {
    const sub = ui.cuerpoSub || 'ciclo';
    const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': 'Sección' }, [['ciclo', '🌙 Ciclo'], ['descanso', '😴 Descanso'], ['comida', '🥗 Comida']].map(([k, lb]) =>
      h('button', { type: 'button', class: 'seg-btn', id: 'sub-' + k, 'aria-pressed': String(sub === k), onclick: () => { ui.cuerpoSub = k; render(); }, text: lb })));
    const body = sub === 'ciclo' ? cicloSection() : sub === 'descanso' ? descansoSection() : viewComida();
    return [tabs].concat(body.filter(Boolean));
  }

  // ---- Libros ----
  const TIPO_TXT = { todos: 'Todos', autoayuda: 'Autoayuda', novela: 'Novela', cuentos: 'Cuentos', ensayo: 'Ensayo', poesia: 'Poesía', grafica: 'Novela gráfica' };
  const ANIMO_TXT = { bajon: '🥺 Bajón', ansiosa: '😰 Ansiosa', motivada: '🔥 Motivada', tranquila: '😌 Tranquila', curiosa: '🤓 Curiosa', romantica: '💘 Romántica' };
  const ESTADO_TXT = { leyendo: 'Leyendo', quiero: 'Quiero leer', leido: 'Leídos' };
  function bookEntry(id) { return state.reading.list.find(b => b.id === id) || null; }
  function setBook(book, estado) {
    let e = bookEntry(book.id);
    if (!e) { if (state.reading.list.length >= 300) { showToast('Tu biblioteca está llena. Quitá alguno.'); return; } e = { id: book.id, titulo: book.titulo, autor: book.autor, estado }; state.reading.list.push(e); }
    const was = e.estado; e.estado = estado;
    if (estado === 'leido' && was !== 'leido') { const b = addBloom('lib' + (/^b\d{2}$/.test(e.id) ? e.id : e.id.slice(0, 12)) + 'x', 'yo', 'flor'); celebrate({ cat: 'yo', tag: 'lectura' }, b); }
    commit();
  }
  function logReading(min) {
    const t = today(); state.reading.log.push({ date: t, min }); if (state.reading.log.length > 400) state.reading.log = state.reading.log.slice(-400);
    const b = addBloom(L.uid(), 'yo', 'flor'); celebrate({ cat: 'yo', tag: 'lectura' }, b); commit();
  }
  function viewLibros() {
    const lb = ui.libros || (ui.libros = { animo: null, min: 15, tipo: 'todos', seed: Math.floor(Date.now() / 86400000), shelf: 'leyendo' });
    const animo = lb.animo || L.readingMoodFromCheckin(todayCheckin());
    const leidos = state.reading.list.filter(b => b.estado === 'leido').map(b => b.id);
    const recs = L.recommendBooks({ animo, minutos: lb.min, tipo: lb.tipo, excluir: leidos, seed: lb.seed });
    const chips = (items, cur, onPick, idp) => h('div', { class: 'seg', role: 'group' }, items.map(([k, txt]) => h('button', { type: 'button', class: 'seg-btn yo', id: idp + k, 'aria-pressed': String(cur === k), onclick: () => onPick(k), text: txt })));
    const out = [];
    out.push(h('section', { class: 'card', 'aria-labelledby': 'lib-h' }, h('p', { class: 'eyebrow', text: 'Lectura' }), h('h2', { id: 'lib-h', text: '¿Qué leo hoy? 📚' }),
      h('span', { class: 'lbl', text: '¿Cómo estás?' + (lb.animo ? '' : ' (según tu check-in)') }), chips(L.BOOK_ANIMOS.map(a => [a, ANIMO_TXT[a]]), animo, k => { lb.animo = k; render(); }, 'an-'),
      h('span', { class: 'lbl', text: '¿Cuánto tiempo tenés?' }), chips([[10, '5-10 min'], [20, '15-30 min'], [45, 'Más de 30']], lb.min, k => { lb.min = k; render(); }, 'min-'),
      h('span', { class: 'lbl', text: 'Tipo' }), chips(['todos'].concat(L.BOOK_TIPOS).map(k => [k, TIPO_TXT[k]]), lb.tipo, k => { lb.tipo = k; render(); }, 'tipo-'),
      h('div', { class: 'stack', style: null }, recs.map(b => { const e = bookEntry(b.id); return h('article', { class: 'book' },
        h('h3', { text: b.titulo }), h('p', { class: 'by', text: b.autor + ' · ' + TIPO_TXT[b.tipo] + (b.corto ? ' · ideal en ratitos' : '') }), h('p', { text: b.porque }),
        e ? h('span', { class: 'chip yo', text: '✓ En tu biblioteca: ' + ESTADO_TXT[e.estado].toLowerCase() }) :
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn yo small', id: 'want-' + b.id, onclick: () => { setBook(b, 'quiero'); showToast('Sumado a "Quiero leer" 📚'); }, text: '+ Quiero leerlo' }),
            h('button', { type: 'button', class: 'btn ghost small', onclick: () => { setBook(b, 'leyendo'); showToast('¡A leer! 📖'); }, text: 'Lo estoy leyendo' }))); })),
      h('div', null, h('button', { type: 'button', class: 'btn ghost small', id: 'more-books', onclick: () => { lb.seed++; render(); }, text: '🎲 Otras sugerencias' }))));
    const wk = L.weekReadingMinutes(state, today()), goal = state.reading.goal, pct = Math.min(100, Math.round(wk / goal * 100));
    out.push(h('section', { class: 'card', 'aria-labelledby': 'reto-h' }, h('p', { class: 'eyebrow', text: 'Mi reto de lectura' }), h('h2', { id: 'reto-h', text: `${wk} de ${goal} minutos esta semana` }),
      bar(pct, 'yo'), wk >= goal ? h('div', { class: 'note yo' }, h('p', { text: '¡Reto cumplido! Sos una lectora imparable 🏆' })) : null,
      h('span', { class: 'lbl', text: 'Hoy leí…' }), h('div', { class: 'row' }, [5, 15, 30].map(m => h('button', { type: 'button', class: 'btn yo small', id: 'read-' + m, onclick: () => logReading(m), text: `📖 ${m} min` }))),
      h('span', { class: 'lbl', text: 'Mi meta semanal' }), chips([[30, '30 min'], [60, '1 h'], [120, '2 h'], [180, '3 h']], goal, k => { state.reading.goal = k; commit(); }, 'goal-')));
    const shelf = lb.shelf, items = state.reading.list.filter(b => b.estado === shelf);
    const tIn = h('input', { class: 'field', id: 'book-title', type: 'text', maxlength: 80, placeholder: 'Título', 'aria-label': 'Título del libro' });
    const aIn = h('input', { class: 'field', id: 'book-author', type: 'text', maxlength: 60, placeholder: 'Autora o autor (opcional)', 'aria-label': 'Autor' });
    out.push(h('section', { class: 'card', 'aria-labelledby': 'bib-h' }, h('p', { class: 'eyebrow', text: 'Mi biblioteca' }), h('h2', { id: 'bib-h', text: ESTADO_TXT[shelf] }),
      chips(['leyendo', 'quiero', 'leido'].map(k => [k, `${ESTADO_TXT[k]} (${state.reading.list.filter(b => b.estado === k).length})`]), shelf, k => { lb.shelf = k; render(); }, 'shelf-'),
      items.length ? h('ul', { class: 'food-list' }, items.map(b => h('li', { class: 'food-item' }, h('span', { class: 'spacer', text: b.titulo + (b.autor ? ' — ' + b.autor : '') }),
        b.estado === 'quiero' ? h('button', { type: 'button', class: 'tiny-btn', onclick: () => setBook(b, 'leyendo'), text: 'Empezar' }) : null,
        b.estado === 'leyendo' ? h('button', { type: 'button', class: 'tiny-btn', onclick: () => setBook(b, 'leido'), text: '✓ Terminé' }) : null,
        h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Quitar ' + b.titulo, onclick: () => deleteItem2(b), text: 'Quitar' }))))
        : h('p', { class: 'empty', text: shelf === 'leido' ? 'Cuando termines un libro, aparece acá con su flor 🌸' : 'Nada por acá todavía.' }),
      h('form', { class: 'form-row', onsubmit: e => { e.preventDefault(); const ti = L.cleanText(tIn.value, 80); if (!ti) { tIn.focus(); return; } setBook({ id: L.uid(), titulo: ti, autor: L.cleanText(aIn.value, 60) }, shelf); } },
        tIn, aIn, h('button', { class: 'btn yo small', type: 'submit', text: '+ Sumar' })),
      h('p', { class: 'small-note', text: 'Sugerencias de libros conocidos con edición en castellano. Bonita no incluye el texto: buscalos en tu librería o biblioteca favorita.' })));
    return out;
  }
  function deleteItem2(b) {
    const list = state.reading.list, i = list.indexOf(b); if (i < 0) return;
    list.splice(i, 1); showToast('Libro quitado', () => { state.reading.list.splice(Math.min(i, state.reading.list.length), 0, b); commit(); }); commit();
  }

  // ---- Tiempo en el celu (app de Android) ----
  const Native = (() => {
    const cap = window.Capacitor;
    const ok = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform() && typeof cap.nativePromise === 'function'
      && (typeof cap.isPluginAvailable !== 'function' || cap.isPluginAvailable('Uso')));
    const call = (m, o) => cap.nativePromise('Uso', m, o || {});
    return {
      disponible: ok,
      async tienePermiso() { if (!ok) return false; try { const r = await call('tienePermiso'); return !!(r && r.permitido === true); } catch (e) { return false; } },
      pedirPermiso() { if (ok) call('pedirPermiso').catch(() => showToast('No pude abrir los ajustes. Buscá "Acceso al uso" en Ajustes del celu.')); },
      consultar(desde, hasta) { return call('consultar', { desde, hasta }); },
    };
  })();
  const CATLBL = { prod: 'Productivo', ocio: 'Ocio', otro: 'Otros' };
  const NEXT_CAT = { prod: 'ocio', ocio: 'otro', otro: 'prod' };
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent || '');

  async function loadCelu() {
    const c = ui.celu;
    if (!Native.disponible) { c.estado = 'noapp'; render(); return; }
    c.estado = 'cargando'; c.ejemplo = false; render();
    if (!(await Native.tienePermiso())) { c.estado = 'sinpermiso'; render(); return; }
    const t = today(), dias = {};
    try {
      for (let i = 6; i >= 0; i--) {
        const d = L.addDays(t, -i); const [a, b] = L.dayRange(d);
        dias[d] = L.sanitizeUso(await Native.consultar(a, Math.min(b, Date.now())));
      }
    } catch (e) { c.estado = /SIN_PERMISO/.test(String(e && e.message)) ? 'sinpermiso' : 'error'; render(); return; }
    c.dias = dias; c.estado = 'listo';
    syncScreen(true);
  }
  // Guarda solo totales por día (sin nombres de apps) y da la flor de ayer si ganó lo productivo
  function syncScreen(announce) {
    const c = ui.celu; if (c.ejemplo) return;
    const t = today(), y = L.addDays(t, -1);
    for (const d of Object.keys(c.dias)) {
      const s = L.summarizeUso(c.dias[d], state.appCats);
      const row = { date: d, ocio: Math.round(s.ocio / 60000), prod: Math.round(s.prod / 60000), otro: Math.round(s.otro / 60000) };
      const i = state.screen.findIndex(x => x.date === d);
      if (i >= 0) state.screen[i] = row; else state.screen.push(row);
    }
    state.screen.sort((a, b) => a.date < b.date ? -1 : 1);
    if (state.screen.length > 120) state.screen = state.screen.slice(-120);
    const src = 'celu' + y.replace(/-/g, '');
    const had = state.blooms.some(b => b.src === src);
    const sy = c.dias[y] ? L.summarizeUso(c.dias[y], state.appCats) : null;
    const wins = !!(sy && sy.total >= 30 * 60000 && sy.prod > sy.ocio);
    if (wins && !had) { state.blooms.push({ id: L.uid(), src, date: y, cat: 'estudio', kind: 'flor', ex: false }); if (announce) showToast('¡Ayer ganó lo productivo! Te ganaste una flor 🌸'); }
    if (!wins && had) removeBlooms(src);
    commit();
  }
  function sampleCelu() {
    const t = today(), base = [
      ['com.instagram.android', 'Instagram', 70], ['com.zhiliaoapp.musically', 'TikTok', 45], ['com.whatsapp', 'WhatsApp', 50],
      ['com.google.android.apps.classroom', 'Classroom', 40], ['com.google.android.apps.docs.editors.docs', 'Documentos', 35],
      ['com.android.chrome', 'Chrome', 30], ['com.spotify.music', 'Spotify', 25], ['com.mercadolibre', 'Mercado Libre', 15], ['com.google.android.gm', 'Gmail', 12]];
    const dias = {};
    for (let i = 6; i >= 0; i--) {
      const d = L.addDays(t, -i);
      dias[d] = base.map(([pkg, nombre, m], j) => ({ pkg, nombre, ms: Math.round(m * (0.55 + ((i * 7 + j * 3) % 10) / 10) * 60000) }));
    }
    ui.celu = { estado: 'listo', modo: ui.celu.modo, dias, ejemplo: true };
    render();
  }
  function donut(sum) {
    const R = 80, C = 2 * Math.PI * R, tot = sum.total || 1;
    const svg = s('svg', { class: 'donut', viewBox: '0 0 200 200', role: 'img', 'aria-label': `Total ${L.fmtDur(sum.total)}: productivo ${L.fmtDur(sum.prod)}, ocio ${L.fmtDur(sum.ocio)}, otros ${L.fmtDur(sum.otro)}` });
    svg.appendChild(s('circle', { class: 'track', cx: 100, cy: 100, r: R }));
    let off = 0;
    for (const k of ['prod', 'ocio', 'otro']) {
      const len = sum[k] / tot * C; if (len <= 0) continue;
      svg.appendChild(s('circle', { class: 'seg seg-' + k, cx: 100, cy: 100, r: R, 'stroke-dasharray': `${Math.max(0, len - 2).toFixed(2)} ${C.toFixed(2)}`, 'stroke-dashoffset': (-off).toFixed(2), transform: 'rotate(-90 100 100)' }));
      off += len;
    }
    svg.appendChild(s('text', { class: 'big', x: 100, y: 102, 'text-anchor': 'middle' }, L.fmtDur(sum.total)));
    svg.appendChild(s('text', { class: 'sm', x: 100, y: 122, 'text-anchor': 'middle' }, 'en total'));
    return svg;
  }
  function weekChart(dias) {
    const dates = Object.keys(dias).sort(), W = 320, H = 160, top = 22, bot = 22, left = 6;
    const sums = dates.map(d => L.summarizeUso(dias[d], state.appCats));
    const maxH = Math.max(1, Math.ceil(Math.max(...sums.map(x => x.total)) / 3600000));
    const scale = (H - top - bot) / (maxH * 3600000), bw = (W - left * 2) / dates.length;
    const svg = s('svg', { class: 'wk-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Uso por día de la última semana' });
    for (let g = 0; g <= maxH; g += Math.max(1, Math.ceil(maxH / 4))) { const yy = H - bot - g * 3600000 * scale; svg.appendChild(s('line', { class: 'grid', x1: left, x2: W - left, y1: yy.toFixed(1), y2: yy.toFixed(1) })); }
    dates.forEach((d, i) => {
      const x = left + i * bw + bw * 0.18, w = bw * 0.64; let y = H - bot;
      for (const k of ['prod', 'ocio', 'otro']) { const hh = sums[i][k] * scale; if (hh <= 0) continue; y -= hh; svg.appendChild(s('rect', { class: 'r-' + k, x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: hh.toFixed(1), rx: 3 })); }
      const hrs = sums[i].total / 3600000;
      svg.appendChild(s('text', { class: 'val', x: (x + w / 2).toFixed(1), y: Math.max(12, y - 5).toFixed(1), 'text-anchor': 'middle' }, hrs >= 1 ? hrs.toFixed(1).replace('.', ',') + 'h' : Math.round(hrs * 60) + 'm'));
      svg.appendChild(s('text', { class: 'ax', x: (x + w / 2).toFixed(1), y: H - 6, 'text-anchor': 'middle' }, DOW[L.weekday(d)]));
    });
    return svg;
  }
  function viewCelu() {
    const c = ui.celu, out = [];
    out.push(h('button', { type: 'button', class: 'btn ghost small back-btn', id: 'celu-back', onclick: () => switchTab('hoy'), text: '← Volver a Hoy' }));
    if (c.estado === 'noapp' || c.estado === 'inicio') {
      out.push(h('section', { class: 'card' }, h('p', { class: 'eyebrow', text: 'Mi tiempo en el celu' }),
        h('h2', { text: isIOS ? 'En iPhone todavía no se puede 🍎' : 'Esta función vive en la app de Android 📱' }),
        h('p', { class: 'muted', text: isIOS ? 'Apple no deja que otras apps lean el tiempo de uso. Mientras tanto, podés verlo en Ajustes > Tiempo de uso.'
          : 'Las páginas web no pueden leer el tiempo de uso del teléfono. Instalá la app de Bonita para Android y vas a ver tu tiempo real, app por app.' }),
        h('div', null, h('button', { type: 'button', class: 'btn facu', id: 'celu-ejemplo', onclick: sampleCelu, text: '👀 Ver cómo se ve (ejemplo)' }))));
      return out;
    }
    if (c.estado === 'sinpermiso') {
      out.push(h('section', { class: 'card' }, h('p', { class: 'eyebrow', text: 'Un paso y listo' }), h('h2', { text: 'Dale permiso a Bonita para ver tu uso' }),
        h('p', { class: 'muted', text: 'En la pantalla que se abre, buscá Bonita y activá "Permitir acceso al uso". Después volvé acá.' }),
        h('div', { class: 'note salud' }, h('p', { text: 'Bonita ve qué apps usaste y cuánto tiempo. Nunca ve mensajes, fotos ni lo que hacés adentro. Podés quitar el permiso cuando quieras.' })),
        h('div', null, h('button', { type: 'button', class: 'btn facu', id: 'celu-permiso', onclick: () => Native.pedirPermiso(), text: '🔓 Dar permiso' }))));
      return out;
    }
    if (c.estado === 'cargando') { out.push(h('section', { class: 'card mood-card' }, h('div', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { class: 'muted', text: 'Leyendo tu uso…' }))); return out; }
    if (c.estado === 'error') {
      out.push(h('section', { class: 'card' }, h('h2', { text: 'No pude leer tu uso' }), h('p', { class: 'muted', text: 'Probá de nuevo en un ratito.' }),
        h('div', null, h('button', { type: 'button', class: 'btn facu', onclick: loadCelu, text: 'Reintentar' }))));
      return out;
    }
    const t = today(), dates = Object.keys(c.dias).sort();
    let apps;
    if (c.modo === 'hoy') apps = c.dias[t] || [];
    else { const m = new Map(); for (const d of dates) for (const a of c.dias[d]) { const p = m.get(a.pkg); m.set(a.pkg, p ? Object.assign({}, p, { ms: p.ms + a.ms }) : Object.assign({}, a)); } apps = [...m.values()]; }
    const sum = L.summarizeUso(apps, state.appCats);
    let msg;
    if (sum.total < 60000) msg = 'Todavía no hay uso registrado. ¡Qué desconexión! 🌿';
    else if (sum.prod > sum.ocio) msg = c.modo === 'hoy' ? '¡Hoy viene ganando lo productivo! Sos una crack 💪' : '¡Esta semana ganó lo productivo! 💪';
    else if (sum.ocio > sum.prod * 2) msg = 'El ocio viene ganando por goleada 😅 Disfrutalo sin culpa… y si querés, probá un rato de foco 🎧';
    else msg = 'El ocio va un poquito adelante. Todo bien: descansar también suma 🌸';
    if (c.ejemplo) out.push(h('div', { class: 'note comida' }, h('p', { text: 'Esto es un ejemplo con datos inventados, para que veas cómo se ve en la app.' })));
    out.push(h('section', { class: 'card', 'aria-labelledby': 'celu-h' },
      h('div', { class: 'row' }, h('div', { class: 'spacer' }, h('p', { class: 'eyebrow', text: 'Mi tiempo en el celu' }), h('h2', { id: 'celu-h', text: c.modo === 'hoy' ? 'Hoy' : 'Últimos 7 días' })),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Período' }, [['hoy', 'Hoy'], ['semana', '7 días']].map(([k, lb]) => h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': String(c.modo === k), onclick: () => { c.modo = k; render(); }, text: lb })))),
      h('div', { class: 'donut-wrap' }, donut(sum),
        h('div', { class: 'legend' }, ['prod', 'ocio', 'otro'].map(k => h('div', { class: 'legend-row' }, h('span', { class: 'sw ' + k }), CATLBL[k],
          h('span', { class: 'num', text: L.fmtDur(sum[k]) + (sum.total ? ' · ' + Math.round(sum[k] / sum.total * 100) + '%' : '') }))))),
      h('div', { class: 'note facu' }, h('p', { text: msg }))));
    out.push(h('section', { class: 'card', 'aria-labelledby': 'wk-celu-h' }, h('p', { class: 'eyebrow', text: 'Semana' }), h('h2', { id: 'wk-celu-h', text: 'Día por día' }), weekChart(c.dias),
      h('div', { class: 'row' }, ['prod', 'ocio', 'otro'].map(k => h('span', { class: 'legend-row' }, h('span', { class: 'sw ' + k }), CATLBL[k])))));
    const maxMs = Math.max(1, ...sum.apps.map(a => a.ms));
    out.push(h('section', { class: 'card', 'aria-labelledby': 'apps-h' }, h('p', { class: 'eyebrow', text: 'App por app' }), h('h2', { id: 'apps-h', text: 'Dónde se fue el tiempo' }),
      h('p', { class: 'small-note', text: 'Tocá la etiqueta de color para cambiar si una app es productiva, de ocio u otra.' }),
      sum.apps.length ? h('div', { class: 'stack', style: null }, sum.apps.slice(0, 15).map(a => h('div', { class: 'app-row' },
        h('span', { class: 'nm', text: a.nombre + (L.isBrowser(a.pkg) ? ' 🌐' : '') }),
        h('button', { type: 'button', class: 'cat-pill ' + a.cat, 'aria-label': `${a.nombre}: ${CATLBL[a.cat]}. Tocá para cambiar`, onclick: () => {
          const nx = NEXT_CAT[a.cat]; state.appCats[a.pkg] = nx; if (c.ejemplo) { save(); render(); } else syncScreen(false);
          showToast(`${a.nombre} ahora cuenta como ${CATLBL[nx]}`);
        }, text: CATLBL[a.cat] }),
        h('span', { class: 'small-note', text: L.fmtDur(a.ms) }), h('span'),
        bar(a.ms / maxMs * 100, a.cat)))) : h('p', { class: 'empty', text: 'Sin uso registrado en este período.' }),
      sum.apps.some(a => L.isBrowser(a.pkg)) ? h('p', { class: 'small-note', text: '🌐 El navegador cuenta como una sola app: Android no deja ver qué páginas se visitaron.' }) : null));
    out.push(h('p', { class: 'small-note', text: '🔒 El detalle por app queda solo en este celu. Si tenés cuenta, a la nube suben únicamente los totales por día.' }));
    return out;
  }

  // ---- Mi compañero: recuerdos guardados solo en este dispositivo (IndexedDB) ----
  const Media = (() => {
    const DBN = 'bonita-recuerdos', ST = 'media';
    let dbp = null;
    function db() {
      if (dbp) return dbp;
      dbp = new Promise((res, rej) => {
        let r; try { r = indexedDB.open(DBN, 1); } catch (e) { rej(e); return; }
        r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(ST)) r.result.createObjectStore(ST, { keyPath: 'id' }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('bloqueada'));
      }).catch(e => { dbp = null; throw e; });
      return dbp;
    }
    function run(mode, fn) {
      return db().then(d => new Promise((res, rej) => {
        const t = d.transaction(ST, mode), st = t.objectStore(ST); let out;
        fn(st, v => { out = v; });
        t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abortada'));
      }));
    }
    const owner = () => (Cloud.user && Cloud.user.id) || 'local';
    async function ensureOwner() { // los recuerdos de otra cuenta nunca se muestran: se borran
      const mo = lsGet(MEDIA_OWNER_KEY);
      if (mo && mo !== owner()) await run('readwrite', st => st.clear());
      lsSet(MEDIA_OWNER_KEY, owner());
    }
    return {
      async list() {
        await ensureOwner();
        return run('readonly', (st, set) => { const r = st.getAll(); r.onsuccess = () => set((r.result || []).filter(x => x && typeof x.id === 'string' && (x.kind === 'foto' || x.kind === 'video') && x.blob instanceof Blob).sort((a, b) => a.created - b.created)); });
      },
      async add(kind, blob) { await ensureOwner(); const item = { id: L.uid(), kind, blob, created: Date.now() }; await run('readwrite', st => st.put(item)); return item; },
      remove: id => run('readwrite', st => st.delete(id)),
      clear: () => run('readwrite', st => st.clear()),
    };
  })();
  const MAX_FOTOS = 20, MAX_VIDEOS = 5, MAX_VIDEO_BYTES = 50 * 1024 * 1024;
  const mediaViews = new Map(); // id -> { el, url }
  function releaseMediaViews() { for (const v of mediaViews.values()) if (v.url) URL.revokeObjectURL(v.url); mediaViews.clear(); }

  // Dibujo del compañero (colores validados como #rrggbb)
  function petSVG(pet, extra) {
    const c = pet.colors, sp = pet.species, rec = pet.status === 'recuerdo';
    const svg = s('svg', { class: 'pet-svg ' + (rec ? 'recuerdo ' : '') + (extra || ''), viewBox: '0 0 120 120', 'aria-hidden': 'true' });
    if (rec) [['arc1', 50], ['arc2', 44], ['arc3', 38]].forEach(([k, r]) => svg.appendChild(s('path', { class: 'pet-arc ' + k, d: `M${60 - r} 70 A${r} ${r} 0 0 1 ${60 + r} 70` })));
    svg.appendChild(s('ellipse', { class: 'pet-shadow', cx: 60, cy: 110, rx: 30, ry: 5 }));
    const body = s('g', { class: 'pet-body' });
    if (sp === 'perro') body.appendChild(s('path', { class: 'pet-tail', d: 'M86 88 q16 -6 14 -22', stroke: c.second, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' }));
    if (sp === 'gato') body.appendChild(s('path', { class: 'pet-tail', d: 'M86 94 q24 -4 16 -32', stroke: c.main, 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round' }));
    if (sp === 'conejo') body.appendChild(s('circle', { class: 'pet-tail pet-light', cx: 89, cy: 96, r: 7 }));
    body.appendChild(s('ellipse', { cx: 60, cy: 90, rx: 28, ry: 19, fill: c.main }));
    body.appendChild(s('ellipse', { class: 'pet-light', cx: 60, cy: 95, rx: 14, ry: 10 }));
    body.appendChild(s('ellipse', { cx: 48, cy: 107, rx: 7, ry: 4.5, fill: c.second }));
    body.appendChild(s('ellipse', { cx: 72, cy: 107, rx: 7, ry: 4.5, fill: c.second }));
    if (sp === 'perro') {
      body.appendChild(s('ellipse', { cx: 37, cy: 50, rx: 8, ry: 15, fill: c.second, transform: 'rotate(22 37 50)' }));
      body.appendChild(s('ellipse', { cx: 83, cy: 50, rx: 8, ry: 15, fill: c.second, transform: 'rotate(-22 83 50)' }));
    } else if (sp === 'gato') {
      body.appendChild(s('path', { d: 'M39 46 L42 22 L58 36 Z', fill: c.main }));
      body.appendChild(s('path', { d: 'M81 46 L78 22 L62 36 Z', fill: c.main }));
      body.appendChild(s('path', { class: 'pet-cheek', d: 'M43 40 L44 29 L52 36 Z' }));
      body.appendChild(s('path', { class: 'pet-cheek', d: 'M77 40 L76 29 L68 36 Z' }));
    } else {
      body.appendChild(s('ellipse', { cx: 50, cy: 22, rx: 6.5, ry: 19, fill: c.main, transform: 'rotate(-8 50 22)' }));
      body.appendChild(s('ellipse', { cx: 70, cy: 22, rx: 6.5, ry: 19, fill: c.main, transform: 'rotate(8 70 22)' }));
      body.appendChild(s('ellipse', { class: 'pet-cheek', cx: 50, cy: 23, rx: 3, ry: 13, transform: 'rotate(-8 50 23)' }));
      body.appendChild(s('ellipse', { class: 'pet-cheek', cx: 70, cy: 23, rx: 3, ry: 13, transform: 'rotate(8 70 23)' }));
    }
    body.appendChild(s('circle', { cx: 60, cy: 56, r: 24, fill: c.main }));
    if (sp === 'perro') body.appendChild(s('ellipse', { cx: 60, cy: 46, rx: 9, ry: 6, fill: c.second, opacity: .55 }));
    body.appendChild(s('ellipse', { class: 'pet-light', cx: 60, cy: 66, rx: sp === 'perro' ? 11 : 8.5, ry: sp === 'perro' ? 8 : 6.5 }));
    body.appendChild(s('ellipse', { class: sp === 'perro' ? 'pet-ink' : 'pet-cheek', cx: 60, cy: 62.5, rx: sp === 'perro' ? 4 : 2.6, ry: sp === 'perro' ? 3 : 2 }));
    body.appendChild(s('circle', { class: 'pet-eye pet-ink', cx: 51, cy: 53, r: 3.3 }));
    body.appendChild(s('circle', { class: 'pet-eye pet-ink', cx: 69, cy: 53, r: 3.3 }));
    body.appendChild(s('circle', { class: 'pet-light', cx: 52.2, cy: 51.8, r: 1 }));
    body.appendChild(s('circle', { class: 'pet-light', cx: 70.2, cy: 51.8, r: 1 }));
    body.appendChild(s('circle', { class: 'pet-cheek', cx: 45, cy: 62, r: 3.6 }));
    body.appendChild(s('circle', { class: 'pet-cheek', cx: 75, cy: 62, r: 3.6 }));
    body.appendChild(s('path', { class: 'pet-line', d: 'M55.5 69 q4.5 4 9 0' }));
    if (sp === 'gato') ['M40 63 L28 61', 'M40 66 L28 68', 'M80 63 L92 61', 'M80 66 L92 68'].forEach(d => body.appendChild(s('path', { class: 'pet-line', d, 'stroke-width': 1.3 })));
    svg.appendChild(body);
    return svg;
  }
  function petButton(pet, big) {
    const svg = petSVG(pet);
    const btn = h('button', { type: 'button', class: 'pet-btn', 'aria-label': `Hacerle un mimo a ${pet.name}`, onclick: () => {
      ui.petTapN++; const txt = L.petTapReaction(pet, ui.petTapN);
      svg.classList.remove('jump'); void svg.getBoundingClientRect(); svg.classList.add('jump');
      const old = btn.querySelector('.pet-tapmsg'); if (old) old.remove();
      btn.appendChild(h('span', { class: 'pet-tapmsg', 'aria-live': 'polite', text: txt }));
    } }, svg);
    return btn;
  }
  function petTodayCard() {
    const pet = state.pet, t = today();
    if (pet && !pet.hidden) {
      return h('section', { class: 'card pet-card', 'aria-label': `Tu compañero ${pet.name}` }, petButton(pet),
        h('div', { class: 'stack', style: null }, h('p', { class: 'pet-name', text: pet.name + (pet.status === 'recuerdo' ? ' 🌈' : ' 🐾') }),
          h('p', { class: 'pet-say', text: L.petDailyMessage(pet, t) }),
          h('div', null, h('button', { type: 'button', class: 'btn small comida', id: 'open-compa', onclick: openCompa, text: L.isPetAnniversary(pet, t) ? '💛 Ver sus recuerdos' : 'Recuerdos y ajustes' }))));
    }
    if (!pet && !state.petInviteHidden) {
      return h('section', { class: 'card', 'aria-labelledby': 'pet-inv-h' }, h('p', { class: 'eyebrow', text: 'Nuevo' }),
        h('h2', { id: 'pet-inv-h', text: '🐾 Sumá a tu compañero' }),
        h('p', { class: 'muted', text: '¿Tenés o tuviste una mascota que amás? Puede acompañarte acá todos los días, con sus colores y sus recuerdos.' }),
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn comida', id: 'pet-invite-yes', onclick: openCompa, text: 'Sumarlo' }),
          h('button', { type: 'button', class: 'btn ghost small', onclick: () => { state.petInviteHidden = true; commit(); }, text: 'Ahora no' })));
    }
    return null;
  }
  function openCompa() {
    ui.compa = { editing: !state.pet, form: state.pet ? null : newPetForm(), media: null, confirm: null, busy: false };
    switchTab('compa'); loadMedia();
  }
  function newPetForm(p) {
    p = p || {};
    return { name: p.name || '', species: p.species || 'perro', status: p.status || 'conmigo', voice: p.voice || 'acompana',
      anniversary: p.anniversary || '', colors: Object.assign({ main: '#c8a070', second: '#8c704e' }, p.colors || {}), photo: null };
  }
  async function loadMedia() {
    try { ui.compa.media = await Media.list(); } catch (e) { ui.compa.media = 'error'; }
    if (ui.tab === 'compa') render();
  }
  async function imageFromFile(file) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { return readAsImage(file); }
  }
  async function processPetPhoto(file) {
    if (!file || !/^image\//.test(file.type || '') || file.size > 25 * 1024 * 1024) throw new Error('foto');
    const img = await imageFromFile(file);
    const w0 = img.width, h0 = img.height; if (!(w0 > 0 && h0 > 0)) throw new Error('foto');
    const sm = document.createElement('canvas'); sm.width = 48; sm.height = 48;
    const sx = w0 * 0.25, sy = h0 * 0.25; // zona central: suele ser la mascota
    sm.getContext('2d').drawImage(img, sx, sy, w0 * 0.5, h0 * 0.5, 0, 0, 48, 48);
    const colors = L.petColorsFromPixels(sm.getContext('2d').getImageData(0, 0, 48, 48).data);
    const k = Math.min(1, 1000 / Math.max(w0, h0));
    const cv = document.createElement('canvas'); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    if (typeof img.close === 'function') img.close();
    const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.85));
    if (!blob) throw new Error('foto');
    return { colors, blob };
  }
  function mediaThumb(item) {
    let v = mediaViews.get(item.id);
    if (!v) {
      if (item.kind === 'video') {
        const el = document.createElement('video');
        el.controls = true; el.playsInline = true; el.preload = 'metadata';
        const url = URL.createObjectURL(item.blob); el.src = url; v = { el, url };
      } else {
        const el = document.createElement('canvas'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Recuerdo');
        v = { el, url: null };
        createImageBitmap(item.blob).then(bm => { el.width = bm.width; el.height = bm.height; el.getContext('2d').drawImage(bm, 0, 0); bm.close(); }).catch(() => {});
      }
      mediaViews.set(item.id, v);
    }
    return v.el;
  }
  async function addMedia(file, kind) {
    const c = ui.compa, list = Array.isArray(c.media) ? c.media : [];
    try {
      if (kind === 'foto') {
        if (list.filter(x => x.kind === 'foto').length >= MAX_FOTOS) { showToast(`Hasta ${MAX_FOTOS} fotos. Quitá alguna para sumar otra.`); return; }
        const r = await processPetPhoto(file); await Media.add('foto', r.blob);
      } else {
        if (!file || !/^video\/(mp4|webm|quicktime|3gpp)$/.test(file.type || '')) { showToast('Ese archivo no es un video (MP4 o WebM).'); return; }
        if (file.size > MAX_VIDEO_BYTES) { showToast('El video pesa más de 50 MB. Probá con uno más corto.'); return; }
        if (list.filter(x => x.kind === 'video').length >= MAX_VIDEOS) { showToast(`Hasta ${MAX_VIDEOS} videos. Quitá alguno para sumar otro.`); return; }
        await Media.add('video', file.slice(0, file.size, file.type));
      }
      showToast(kind === 'foto' ? 'Foto guardada en tus recuerdos 💛' : 'Video guardado en tus recuerdos 💛');
    } catch (e) { showToast(kind === 'foto' ? 'No pude abrir esa foto. Probá con otra (JPG o PNG).' : 'No pude guardar el video en este celu.'); }
    await loadMedia();
  }
  function filePick(id, accept, label, cls, onFile) {
    const input = h('input', { type: 'file', id, accept, class: 'sr-only', onchange: e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) onFile(f); } });
    const lab = h('label', { class: 'btn ' + cls, for: id, tabindex: 0, role: 'button', onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } } }, label);
    return [input, lab];
  }
  function viewCompa() {
    const c = ui.compa, pet = state.pet, out = [];
    out.push(h('button', { type: 'button', class: 'btn ghost small back-btn', id: 'compa-back', onclick: () => switchTab('hoy'), text: '← Volver a Hoy' }));
    if (c.editing || !pet) {
      const f = c.form || (c.form = newPetForm(pet));
      const prevPet = L.sanitizePet(Object.assign({}, f, { name: f.name || 'Tu compañero' }));
      const name = h('input', { class: 'field', id: 'pet-name', type: 'text', maxlength: 20, placeholder: 'Ej.: Toby, Mía, Luna', autocomplete: 'off', value: f.name,
        oninput: e => { f.name = e.target.value; } });
      const seg = (key, opts) => h('div', { class: 'seg', role: 'group' }, opts.map(([v, lb]) => h('button', { type: 'button', class: 'seg-btn comida', 'aria-pressed': String(f[key] === v), onclick: () => { f[key] = v; render(); }, text: lb })));
      const color = (key, lb) => h('label', null, h('input', { type: 'color', id: 'pet-color-' + key, value: f.colors[key], 'aria-label': lb, onchange: e => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) { f.colors[key] = e.target.value.toLowerCase(); render(); } } }), lb);
      out.push(h('section', { class: 'card pet-card big' }, petSVG(prevPet), h('p', { class: 'small-note', text: 'Así se va a ver. Si subís su foto, tomo sus colores.' })));
      out.push(h('form', { class: 'card add-form', autocomplete: 'off', onsubmit: async e => {
        e.preventDefault();
        if (c.busy) return;
        const p = L.sanitizePet(f);
        if (!p) { showToast('Poné su nombre 💛'); const el = document.getElementById('pet-name'); if (el) el.focus(); return; }
        p.hidden = !!(pet && pet.hidden);
        if (p.status !== 'recuerdo') p.anniversary = '';
        state.pet = p; state.petInviteHidden = true;
        c.busy = true;
        if (f.photo) { try { await Media.add('foto', f.photo); } catch (err) { /* sin recuerdos locales */ } }
        c.busy = false; c.editing = false; c.form = null; commit(); loadMedia();
        showToast(p.status === 'recuerdo' ? `${p.name} ya está con vos en Bonita 🌈` : `¡${p.name} se sumó a Bonita! 🐾`);
      } },
        h('p', { class: 'eyebrow', text: 'Mi compañero' }), h('h2', { text: pet ? 'Editar' : 'Contame de tu mascota' }),
        h('label', { class: 'lbl', for: 'pet-name', text: '¿Cómo se llama?' }), name,
        h('span', { class: 'lbl', text: '¿Qué es?' }), seg('species', [['perro', '🐶 Perro'], ['gato', '🐱 Gato'], ['conejo', '🐰 Conejo']]),
        h('span', { class: 'lbl', text: '¿Está con vos?' }), seg('status', [['conmigo', 'Está conmigo 🐾'], ['recuerdo', 'Ya no está 🌈']]),
        f.status === 'recuerdo' ? h('div', { class: 'note facu' }, h('p', { text: 'Lo que compartieron sigue con vos 💛 Su espacio en Bonita es tranquilo: sin avisos ni presiones, y lo podés ocultar cuando quieras.' })) : null,
        h('span', { class: 'lbl', text: '¿Cómo querés que te acompañe?' }),
        seg('voice', [['acompana', 'Que me acompañe'], ['habla', 'Que me hable']]),
        h('p', { class: 'small-note', text: f.voice === 'habla' ? 'Sus mensajes van a estar escritos como si te hablara.' : 'Bonita te va a contar que te acompaña, sin hablar por él o ella.' }),
        f.status === 'recuerdo' ? h('label', { class: 'lbl', for: 'pet-anniv', text: 'Fecha para recordarlo (opcional)' }) : null,
        f.status === 'recuerdo' ? h('input', { class: 'field', id: 'pet-anniv', type: 'date', value: f.anniversary, max: today(), onchange: e => { f.anniversary = L.isDateStr(e.target.value) ? e.target.value : ''; } }) : null,
        h('span', { class: 'lbl', text: 'Su foto (opcional)' }),
        h('div', { class: 'row' }, ...filePick('pet-photo', 'image/*', f.photo ? '📸 Cambiar foto' : '📸 Subir su foto', 'ghost small', async file => {
          try { const r = await processPetPhoto(file); f.colors = r.colors; f.photo = r.blob; render(); showToast('¡Listo! Tomé sus colores 🎨'); }
          catch (err) { showToast('No pude abrir esa foto. Probá con otra (JPG o PNG).'); }
        }), f.photo ? h('span', { class: 'small-note', text: '✓ Foto lista' }) : null),
        h('div', { class: 'color-row' }, color('main', 'Color principal'), color('second', 'Orejas y patitas')),
        h('p', { class: 'small-note', text: '🔒 Sus fotos y videos quedan solo en este celu: no se suben a la nube.' }),
        h('div', { class: 'row' }, h('button', { class: 'btn comida', type: 'submit', id: 'pet-save', text: pet ? 'Guardar' : '🐾 Listo' }),
          pet ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => { c.editing = false; c.form = null; render(); }, text: 'Cancelar' }) : null)));
      return out;
    }
    const t = today();
    out.push(h('section', { class: 'card pet-card big', 'aria-label': pet.name }, petButton(pet, true),
      h('p', { class: 'pet-name', text: pet.name + (pet.status === 'recuerdo' ? ' 🌈' : ' 🐾') }), h('p', { class: 'pet-say', text: L.petDailyMessage(pet, t) }),
      h('p', { class: 'small-note', text: 'Tocalo para hacerle un mimo.' })));
    const media = c.media;
    const items = Array.isArray(media) ? media : [];
    const grid = items.length ? h('div', { class: 'media-grid' }, items.map(it => h('div', { class: 'media-item' }, mediaThumb(it),
      c.confirm === it.id ? h('button', { type: 'button', class: 'tiny-btn', onclick: async () => { const v = mediaViews.get(it.id); if (v && v.url) URL.revokeObjectURL(v.url); mediaViews.delete(it.id); c.confirm = null; try { await Media.remove(it.id); } catch (e) { /* nada */ } loadMedia(); }, text: '¿Quitar? Sí' })
        : h('button', { type: 'button', class: 'tiny-btn', 'aria-label': 'Quitar recuerdo', onclick: () => { c.confirm = it.id; render(); }, text: 'Quitar' }))))
      : h('p', { class: 'empty', text: media === 'error' ? 'Este navegador no deja guardar recuerdos.' : media === null ? 'Cargando recuerdos…' : 'Sumá fotos o videos para tenerlos siempre a mano.' });
    out.push(h('section', { class: 'card', 'aria-labelledby': 'rec-h' }, h('p', { class: 'eyebrow', text: 'Recuerdos' }), h('h2', { id: 'rec-h', text: `Momentos con ${pet.name}` }), grid,
      h('div', { class: 'row' }, ...filePick('rec-foto', 'image/*', '📸 Sumar foto', 'comida', f => addMedia(f, 'foto')), ...filePick('rec-video', 'video/*', '🎬 Sumar video', 'facu', f => addMedia(f, 'video'))),
      h('p', { class: 'small-note', text: '🔒 Quedan solo en este celu. Si cambiás de teléfono no se pasan solos.' })));
    out.push(h('section', { class: 'card' }, h('p', { class: 'eyebrow', text: 'Ajustes' }),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn ghost small', id: 'pet-edit', onclick: () => { c.editing = true; c.form = newPetForm(pet); render(); }, text: '✏️ Editar' }),
        h('button', { type: 'button', class: 'btn ghost small', id: 'pet-hide', onclick: () => { pet.hidden = !pet.hidden; commit(); showToast(pet.hidden ? `${pet.name} queda guardado. Volvés cuando quieras desde Ajustes.` : `${pet.name} vuelve a Hoy 🐾`); }, text: pet.hidden ? '👀 Mostrar en Hoy' : '🙈 Ocultar por ahora' })),
      c.confirm === '__pet' ? h('div', { class: 'note ocio' }, h('p', { text: `Se borra ${pet.name} de Bonita, con todas sus fotos y videos de este celu. No se puede deshacer.` }),
        h('button', { type: 'button', class: 'btn ocio small', id: 'pet-del-yes', onclick: async () => { releaseMediaViews(); try { await Media.clear(); } catch (e) { /* nada */ } state.pet = null; c.confirm = null; commit(); switchTab('hoy'); }, text: 'Sí, borrar' }),
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => { c.confirm = null; render(); }, text: 'Cancelar' }))
        : h('button', { type: 'button', class: 'tiny-btn', id: 'pet-del', onclick: () => { c.confirm = '__pet'; render(); }, text: 'Borrar compañero' })));
    return out;
  }

  // ---- ¿Cómo estás hoy? (la foto se analiza en el celu y no se guarda) ----
  let photoCanvas = null;
  const Face = (() => {
    let p = null;
    const cfg = () => { const c = window.BONITA_FACE; return { script: (c && typeof c.script === 'string') ? c.script : 'face-api-1.7.14.js', models: (c && typeof c.models === 'string') ? c.models : '.' }; };
    function load() {
      if (p) return p;
      p = new Promise((res, rej) => {
        if (window.faceapi) { res(); return; }
        const sc = document.createElement('script'); sc.src = cfg().script; sc.async = true;
        sc.onload = () => res(); sc.onerror = () => rej(new Error('script'));
        document.head.appendChild(sc);
      }).then(async () => {
        const fa = window.faceapi; if (!fa || !fa.nets) throw new Error('faceapi');
        await fa.nets.tinyFaceDetector.loadFromUri(cfg().models);
        await fa.nets.faceExpressionNet.loadFromUri(cfg().models);
      }).catch(e => { p = null; throw e; });
      return p;
    }
    return { load };
  })();
  function readAsImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('leer'));
      fr.onload = () => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('imagen')); img.src = String(fr.result); };
      fr.readAsDataURL(file);
    });
  }
  async function onPhoto(file) {
    if (!file) return;
    const fail = msg => { ui.foto = { estado: 'error', error: msg }; photoCanvas = null; render(); };
    if (!/^image\//.test(file.type || '')) { fail('Ese archivo no es una foto. Probá con una imagen JPG o PNG.'); return; }
    if (file.size > 25 * 1024 * 1024) { fail('La foto es muy pesada (más de 25 MB). Probá con otra.'); return; }
    ui.foto = { estado: 'cargando' }; render();
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { try { src = await readAsImage(file); } catch (e2) { fail('No pude abrir la foto. Probá con otra (JPG o PNG).'); return; } }
    const w0 = src.width, h0 = src.height;
    if (!(w0 > 0 && h0 > 0)) { fail('No pude abrir la foto. Probá con otra (JPG o PNG).'); return; }
    const k = Math.min(1, 720 / Math.max(w0, h0));
    const cv = document.createElement('canvas'); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
    cv.setAttribute('aria-label', 'Tu foto'); cv.setAttribute('role', 'img');
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    if (typeof src.close === 'function') src.close();
    photoCanvas = cv; render();
    try { await Face.load(); } catch (e) { fail('No se pudo cargar el lector de ánimo. Revisá tu conexión y probá de nuevo.'); return; }
    let expr = null, caras = 0;
    try {
      const fa = window.faceapi;
      const dets = await fa.detectAllFaces(cv, new fa.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 })).withFaceExpressions();
      caras = Array.isArray(dets) ? dets.length : 0;
      let best = null, area = 0;
      for (const d of dets || []) { const b = d && d.detection && d.detection.box; const a = b ? b.width * b.height : 0; if (a > area) { area = a; best = d; } }
      expr = best ? best.expressions : null;
    } catch (e) { expr = null; }
    if (ui.tab !== 'foto' || photoCanvas !== cv) return; // la usuaria se fue de la pantalla
    const md = L.moodFromExpressions(expr), msg = L.pickMoodMessage(md.mood, ui.moodRecent);
    ui.moodRecent = ui.moodRecent.concat(msg.id).slice(-8);
    ui.foto = { estado: 'listo', mood: md.mood, msg: msg.text, caras };
    render();
  }
  function viewFoto() {
    const f = ui.foto, out = [];
    out.push(h('button', { type: 'button', class: 'btn ghost small back-btn', id: 'foto-back', onclick: () => switchTab('hoy'), text: '← Volver a Hoy' }));
    const input = h('input', { type: 'file', id: 'foto-input', accept: 'image/*', class: 'sr-only', onchange: e => { const fl = e.target.files && e.target.files[0]; e.target.value = ''; onPhoto(fl); } });
    const pick = (txt, cls) => h('label', { class: 'btn ' + cls, for: 'foto-input', tabindex: 0, role: 'button',
      onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } } }, txt);
    if (f.estado === 'inicio' || f.estado === 'error') {
      out.push(h('section', { class: 'card' }, h('p', { class: 'eyebrow', text: 'Tu ánimo' }), h('h2', { text: '¿Cómo estás hoy? 📸' }),
        h('p', { class: 'muted', text: 'Subí una selfie y te digo algo lindo según cómo te vea.' }),
        f.estado === 'error' ? h('p', { class: 'err', role: 'alert', text: f.error }) : null,
        h('div', { class: 'row' }, input, pick('📸 Elegir o sacar foto', 'ocio')),
        h('div', { class: 'note salud' }, h('p', { text: '🔒 La foto se mira acá, en tu celu. No se sube a ningún lado y no se guarda.' }))));
      return out;
    }
    if (photoCanvas) out.push(h('div', { class: 'photo-frame' }, photoCanvas));
    if (f.estado === 'cargando') { out.push(h('section', { class: 'card mood-card' }, h('div', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { class: 'muted', text: 'Mirando tu foto…' }))); return out; }
    const info = L.MOODS[f.mood] || L.MOODS.sincara, bajon = ['triste', 'preocupada', 'enojada', 'molesta'].includes(f.mood);
    out.push(h('section', { class: 'card mood-card', 'aria-live': 'polite' }, h('div', { class: 'mood-emoji', 'aria-hidden': 'true', text: info.emoji }),
      h('p', { class: 'eyebrow', text: info.titulo + (f.caras > 1 ? ' (miré la cara más grande)' : '') }),
      h('p', { class: 'mood-msg', text: f.msg }),
      bajon ? h('p', { class: 'muted', text: 'Si te sentís así muy seguido, hablarlo con alguien de confianza ayuda un montón 💛' }) : null,
      h('div', { class: 'row', style: null }, input, pick('📸 Otra foto', 'ocio'),
        bajon ? h('button', { type: 'button', class: 'btn salud', onclick: () => { addTask('Un rato para mí: 20 minutos', today(), 'yo', 'liviana', ''); showToast('Listo: te agendé un rato para vos 💛'); }, text: '+ Un rato para mí' }) : null),
      h('p', { class: 'small-note', text: 'Es una lectura automática y puede equivocarse. Vos sabés mejor que nadie cómo estás.' })));
    return out;
  }

  // ---- Privacidad: PIN y exportar ----
  const PIN_KEY = 'bonita.pin';
  const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  const fromHex = hx => new Uint8Array(hx.match(/../g).map(x => parseInt(x, 16)));
  async function pinHash(pin, saltHex, iters) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: iters }, key, 256));
  }
  function pinStored() {
    try { const p = JSON.parse(lsGet(PIN_KEY) || 'null'); return p && /^[0-9a-f]{32}$/.test(p.s) && /^[0-9a-f]{64}$/.test(p.h) && p.i >= 100000 && p.i <= 1000000 ? p : null; } catch (e) { return null; }
  }
  async function pinSet(pin) { const s0 = toHex(crypto.getRandomValues(new Uint8Array(16))), it = 210000; lsSet(PIN_KEY, JSON.stringify({ s: s0, h: await pinHash(pin, s0, it), i: it })); }
  async function pinCheck(pin) { const p = pinStored(); if (!p) return true; const hh = await pinHash(pin, p.s, p.i); let d = 0; for (let i = 0; i < hh.length; i++) d |= hh.charCodeAt(i) ^ p.h.charCodeAt(i); return d === 0; }
  const PIN_RE = /^\d{4,6}$/;
  let locked = !!pinStored(), lockFails = 0, lockUntil = 0, hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (pinStored() && hiddenAt && Date.now() - hiddenAt > 5 * 60000) { locked = true; renderOverlays(); }
  });
  function lockScreen() {
    const inp = h('input', { class: 'field pin-field', id: 'pin-in', type: 'password', inputmode: 'numeric', maxlength: 6, autocomplete: 'off', 'aria-label': 'PIN' });
    const wait = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
    const box = h('form', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lock-h', onsubmit: async e => {
      e.preventDefault();
      if (Date.now() < lockUntil) return;
      if (await pinCheck(inp.value)) { locked = false; lockFails = 0; ui.lockMsg = ''; renderOverlays(); render(); return; }
      lockFails++; if (lockFails >= 5) { lockUntil = Date.now() + 30000; lockFails = 0; ui.lockMsg = 'Demasiados intentos. Esperá 30 segundos.'; setTimeout(renderOverlays, 30500); }
      else ui.lockMsg = 'PIN incorrecto.';
      renderOverlays();
    } },
      h('h2', { id: 'lock-h', text: '🔒 Bonita está bloqueada' }), h('p', { class: 'muted', text: 'Ingresá tu PIN para entrar.' }), inp,
      ui.lockMsg ? h('p', { class: 'err', role: 'alert', text: wait ? `Demasiados intentos. Esperá ${wait} segundos.` : ui.lockMsg }) : null,
      h('button', { class: 'btn ocio', type: 'submit', id: 'pin-go', text: 'Entrar' }),
      ui.confirm === '__forgot' ? h('div', { class: 'note ocio' }, h('p', { text: 'Para entrar sin PIN hay que borrar todos los datos de este celu (si tenés cuenta, lo que está en la nube vuelve al entrar). ¿Borrar?' }),
        h('button', { class: 'btn ocio small', type: 'button', onclick: async () => { try { localStorage.clear(); } catch (e) { /* nada */ } try { await Media.clear(); } catch (e) { /* nada */ } location.reload(); }, text: 'Sí, borrar y entrar' }),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = null; renderOverlays(); }, text: 'Cancelar' }))
        : h('button', { class: 'link-btn', type: 'button', onclick: () => { ui.confirm = '__forgot'; renderOverlays(); }, text: 'Me olvidé el PIN' }));
    setTimeout(() => { const el = document.getElementById('pin-in'); if (el) el.focus(); }, 30);
    return h('div', { class: 'lock' }, box);
  }
  function pinSettings() {
    const on = !!pinStored();
    const a = h('input', { class: 'field pin-field', id: 'pin-new', type: 'password', inputmode: 'numeric', maxlength: 6, autocomplete: 'new-password', placeholder: on ? 'PIN actual' : 'PIN (4 a 6 números)', 'aria-label': on ? 'PIN actual' : 'Nuevo PIN' });
    const b = h('input', { class: 'field pin-field', id: 'pin-new2', type: 'password', inputmode: 'numeric', maxlength: 6, autocomplete: 'new-password', placeholder: 'Repetilo', 'aria-label': 'Repetir PIN' });
    return h('form', { class: 'add-form', onsubmit: async e => {
      e.preventDefault();
      if (on) { if (await pinCheck(a.value)) { lsDel(PIN_KEY); showToast('Bloqueo desactivado'); renderOverlays(); } else showToast('PIN incorrecto'); return; }
      if (!PIN_RE.test(a.value)) { showToast('El PIN tiene que tener de 4 a 6 números.'); return; }
      if (a.value !== b.value) { showToast('Los PIN no coinciden.'); return; }
      await pinSet(a.value); showToast('Bloqueo activado 🔒'); renderOverlays();
    } }, h('h3', { text: '🔒 Bloqueo con PIN' }),
      h('p', { class: 'small-note', text: on ? 'Bonita pide el PIN al abrirse y después de 5 minutos sin usarla.' : 'Pide un PIN al abrir Bonita. Si te lo olvidás, vas a tener que borrar los datos de este celu para entrar.' }),
      h('div', { class: 'form-row' }, a, on ? null : b, h('button', { class: 'btn ghost small', type: 'submit', id: 'pin-save', text: on ? 'Desactivar' : 'Activar' })));
  }
  function exportData() {
    const data = JSON.stringify({ app: 'Bonita', exportado: new Date().toISOString(), nota: 'Las fotos y videos del compañero no se incluyen.', datos: state }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'bonita-datos-' + today() + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Descargando tus datos ⬇️');
  }

  // ---- Capas ----
  let overlayRoot = null;
  function renderOverlays() {
    if (!overlayRoot) { overlayRoot = h('div', { id: 'overlays' }); document.body.appendChild(overlayRoot); }
    overlayRoot.replaceChildren();
    if (locked) { overlayRoot.appendChild(lockScreen()); return; }
    if (ui.migrate && Cloud.user) overlayRoot.appendChild(migrateSheet());
    else if (ui.login && Cloud.enabled && !Cloud.user) overlayRoot.appendChild(loginSheet());
    else if (ui.celebrate) overlayRoot.appendChild(celebrateLayer());
    else if (ui.settings) overlayRoot.appendChild(settingsSheet());
    if (ui.toast) {
      const tt = ui.toast;
      overlayRoot.appendChild(h('div', { class: 'toast', role: 'status' }, h('span', { text: tt.text }),
        tt.undo ? h('button', { type: 'button', onclick: () => { ui.toast = null; clearTimeout(toastTimer); tt.undo(); renderOverlays(); }, text: 'Deshacer' }) : null));
    }
  }
  function layer(box, close) {
    const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov && close) close(); }, onkeydown: e => { if (e.key === 'Escape' && close) close(); } }, box);
    return ov;
  }
  function celebrateLayer() {
    const c = ui.celebrate;
    const big = s('svg', { class: 'big', viewBox: '-32 -50 64 56', 'aria-hidden': 'true' });
    big.appendChild(c.kind === 'meta' ? s('g', { class: 'pop' }, tree(0, 4, 1, c.cat)) : flower(0, 4, 1.7, c.cat, true));
    const close = () => { ui.celebrate = null; renderOverlays(); };
    const btn = h('button', { class: 'btn ' + col(c.cat), type: 'button', id: 'celebrate-ok', onclick: close, text: '¡Gracias! 💖' });
    const box = h('div', { class: 'celebrate', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cel-h' }, big,
      h('h2', { id: 'cel-h', text: c.phrase }), h('p', { text: c.kind === 'meta' ? '+1 paso hacia tu sueño 🌳' : '+1 flor de ' + CAT_LABEL[c.cat] }),
      state.pet && !state.pet.hidden ? h('p', { class: 'pet-say', text: state.pet.status === 'recuerdo' ? `${state.pet.name} te acompaña 💛` : `${state.pet.name} festeja con vos 🐾` }) : null, btn);
    const colors = ['--ocio', '--facu', '--salud', '--comida', '--empleo'];
    for (let i = 0; i < 18; i++) {
      const p = h('span', { class: 'petal-fx', 'aria-hidden': 'true' });
      const a = (i / 18) * Math.PI * 2;
      p.style.setProperty('--dx', Math.round(Math.cos(a) * (90 + (i % 3) * 30)) + 'px');
      p.style.setProperty('--dy', Math.round(Math.sin(a) * (80 + (i % 4) * 20)) + 'px');
      p.style.setProperty('--rot', (i * 47 % 360) + 'deg');
      p.style.background = 'var(' + colors[i % 5] + ')';
      box.appendChild(p);
    }
    setTimeout(() => btn.focus(), 30);
    return layer(box, close);
  }
  function loginSheet() {
    const email = h('input', { class: 'field', id: 'login-email', type: 'email', maxlength: 120, autocomplete: 'email', placeholder: 'tu@mail.com', 'aria-label': 'Mail', required: true });
    const pass = h('input', { class: 'field', id: 'login-pass', type: 'password', minlength: 8, maxlength: 72, autocomplete: 'current-password', placeholder: 'Contraseña (mínimo 8)', 'aria-label': 'Contraseña', required: true });
    async function go(kind) {
      const em = L.cleanText(email.value, 120), pw = pass.value;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { ui.loginErr = 'Revisá el mail.'; keepValues(['login-email'], renderOverlays); return; }
      if (pw.length < 8 || pw.length > 72) { ui.loginErr = 'La contraseña tiene que tener entre 8 y 72 caracteres.'; keepValues(['login-email'], renderOverlays); return; }
      ui.loginBusy = true; ui.loginErr = ''; keepValues(['login-email', 'login-pass'], renderOverlays);
      const msg = kind === 'in' ? await Cloud.signIn(em, pw) : await Cloud.signUp(em, pw);
      ui.loginBusy = false; ui.loginErr = msg;
      if (!Cloud.user) keepValues(['login-email'], renderOverlays);
    }
    const box = h('form', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'login-h', onsubmit: e => { e.preventDefault(); go('in'); } },
      h('h2', { id: 'login-h', text: '¡Hola, bonita! 🌸' }),
      h('p', { class: 'muted', text: 'Entrá con tu cuenta para tener tu día en el celu y en la compu.' }),
      h('label', { class: 'lbl', for: 'login-email', text: 'Mail' }), email,
      h('label', { class: 'lbl', for: 'login-pass', text: 'Contraseña' }), pass,
      ui.loginErr ? h('p', { class: 'err', role: 'alert', text: ui.loginErr }) : null,
      h('div', { class: 'row' },
        h('button', { class: 'btn ocio', type: 'submit', disabled: ui.loginBusy, text: ui.loginBusy ? 'Un segundo…' : 'Entrar' }),
        h('button', { class: 'btn facu', type: 'button', disabled: ui.loginBusy, onclick: () => go('up'), text: 'Crear cuenta' })),
      h('button', { class: 'link-btn', type: 'button', onclick: () => { lsSet(SKIP_KEY, '1'); ui.login = false; renderOverlays(); }, text: 'Seguir sin cuenta (solo en este celu)' }));
    setTimeout(() => { const el = document.getElementById('login-email'); if (el && !el.value) el.focus(); }, 30);
    return layer(box, null);
  }
  function migrateSheet() {
    const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mig-h' },
      h('h2', { id: 'mig-h', text: 'Encontramos datos en este celu' }),
      h('p', { class: 'muted', text: 'Hay tareas o comidas guardadas acá sin cuenta. ¿Son tuyas y querés subirlas a ' + (Cloud.user.email || 'tu cuenta') + '?' }),
      h('p', { class: 'small-note', text: 'Si no las reconocés, elegí "Usar solo mi cuenta": se borran de este celu.' }),
      h('div', { class: 'row' },
        h('button', { class: 'btn salud', type: 'button', id: 'mig-up', onclick: () => Cloud.resolveMigration(true), text: 'Sí, subirlas' }),
        h('button', { class: 'btn ghost', type: 'button', id: 'mig-no', onclick: () => Cloud.resolveMigration(false), text: 'Usar solo mi cuenta' })));
    return layer(box, null);
  }
  function settingsSheet() {
    const close = () => { ui.settings = false; ui.confirm = null; renderOverlays(); };
    const pr = state.profile;
    const name = h('input', { class: 'field', id: 'name-input', type: 'text', maxlength: 30, placeholder: 'Tu nombre', autocomplete: 'off', value: state.name });
    const age = h('input', { class: 'field', id: 'p-age', type: 'number', min: 10, max: 100, step: 1, inputmode: 'numeric', value: pr.age || '' });
    const height = h('input', { class: 'field', id: 'p-height', type: 'number', min: 120, max: 220, step: 1, inputmode: 'numeric', value: pr.height || '' });
    const weight = h('input', { class: 'field', id: 'p-weight', type: 'number', min: 30, max: 250, step: 0.1, inputmode: 'decimal', value: pr.weight || '' });
    const level = h('select', { class: 'field', id: 'p-act', 'aria-label': 'Actividad diaria' }, Object.keys(L.ACTIVITY_LEVELS).map(k => { const o = h('option', { value: k, text: ACT_LABEL[k] }); if (pr.activity === k) o.selected = true; return o; }));
    const confirming = ui.confirm;
    const cloudPart = !Cloud.enabled ? h('div', { class: 'note empleo' }, h('p', { text: 'Tus datos quedan solo en este dispositivo. Bonita no tiene publicidad ni estadísticas de uso; lo único que se descarga de afuera son las tipografías (Google Fonts).' })) :
      Cloud.user ? h('div', { class: 'stack' }, h('div', { class: 'note empleo' }, h('p', { text: 'Cuenta: ' + (Cloud.user.email || '') + ' · ' + Cloud.status })),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost small', type: 'button', id: 'logout', onclick: () => { if (state.cycle.starts.length || state.checkins.length) { ui.confirm = '__logout'; renderOverlays(); } else { Cloud.signOut(); close(); } }, text: 'Cerrar sesión' }),
          confirming === '__cuenta' ? null : h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = '__cuenta'; renderOverlays(); }, text: 'Borrar mi cuenta' })),
        confirming === '__cuenta' ? h('div', { class: 'note ocio' }, h('p', { text: 'Se borra tu cuenta y todos tus datos de la nube. No se puede deshacer.' }),
          h('button', { class: 'btn ocio small', type: 'button', onclick: async () => { const m = await Cloud.deleteAccount(); ui.confirm = null; close(); showToast(m || 'Cuenta borrada. ¡Gracias por todo!'); }, text: 'Sí, borrar cuenta' }),
          h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = null; renderOverlays(); }, text: 'Cancelar' })) : null) :
        h('div', { class: 'row' }, h('p', { class: 'spacer muted', text: 'Sin cuenta: tus datos quedan solo en este celu.' }), h('button', { class: 'btn ocio small', type: 'button', onclick: () => { lsDel(SKIP_KEY); ui.settings = false; ui.login = true; renderOverlays(); }, text: 'Entrar o crear cuenta' }));
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'set-h' },
      h('div', { class: 'row' }, h('h2', { id: 'set-h', class: 'spacer', text: 'Ajustes' }), h('button', { type: 'button', class: 'btn small ocio', id: 'close-settings', onclick: close, text: 'Listo' })),
      cloudPart,
      h('form', { class: 'add-form', onsubmit: e => {
        e.preventDefault();
        state.name = L.cleanText(name.value, 30);
        const p = L.sanitizeState({ profile: { age: age.value === '' ? 0 : Number(age.value), height: height.value === '' ? 0 : Number(height.value), weight: weight.value === '' ? 0 : Number(weight.value), activity: level.value } }).profile;
        state.profile = p; ui.menu = null; commit();
        showToast(p.age && p.age < 18 ? 'Guardado. Para menores de 18 no estimamos calorías: eso lo ve mejor una profesional.' : 'Guardado ✨');
      } },
        h('label', { class: 'lbl', for: 'name-input', text: '¿Cómo te llamamos?' }), name,
        h('h3', { text: 'Tu perfil (opcional)' }),
        h('p', { class: 'small-note', text: 'Solo se usa para estimar la energía que usa tu cuerpo. No hay metas de peso.' }),
        h('div', { class: 'grid2' }, h('label', { class: 'lbl', for: 'p-age' }, 'Edad', age), h('label', { class: 'lbl', for: 'p-height' }, 'Altura (cm)', height), h('label', { class: 'lbl', for: 'p-weight' }, 'Peso (kg)', weight)),
        h('label', { class: 'lbl', for: 'p-act', text: 'Actividad diaria' }), level,
        h('div', null, h('button', { class: 'btn salud', type: 'submit', text: 'Guardar' }))),
      h('div', { class: 'row' }, h('span', { class: 'spacer', text: state.pet ? `Mi compañero: ${state.pet.name}` + (state.pet.hidden ? ' (oculto)' : '') : 'Mi compañero' }),
        h('button', { type: 'button', class: 'seg-btn comida', id: 'open-compa-settings', onclick: () => { ui.settings = false; renderOverlays(); openCompa(); }, text: state.pet ? 'Ver' : 'Sumar' })),
      ui.confirm === '__logout' ? h('div', { class: 'note ocio' }, h('p', { text: 'Tu ciclo y tus registros de sueño y ánimo están solo en este celu y se borran al cerrar sesión. ¿Los descargás antes?' }),
        h('button', { class: 'btn ocio small', type: 'button', onclick: () => { exportData(); ui.confirm = null; Cloud.signOut(); close(); }, text: 'Descargar y salir' }),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = null; Cloud.signOut(); close(); }, text: 'Salir igual' }),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = null; renderOverlays(); }, text: 'Cancelar' })) : null,
      pinSettings(),
      h('div', { class: 'row' }, h('span', { class: 'spacer', text: 'Mis datos' }),
        h('button', { type: 'button', class: 'seg-btn salud', id: 'export', onclick: exportData, text: '⬇️ Descargar' })),
      h('div', { class: 'row' }, h('span', { class: 'spacer', text: 'Sonido al cumplir algo' }),
        h('button', { type: 'button', class: 'seg-btn salud', id: 'sound-toggle', 'aria-pressed': String(state.sound), onclick: () => { state.sound = !state.sound; save(); renderOverlays(); }, text: state.sound ? 'Activado' : 'Apagado' })),
      h('div', { class: 'row' }, h('span', { class: 'spacer', text: 'Contar calorías (opcional)' }),
        h('button', { type: 'button', class: 'seg-btn comida', id: 'numbers-toggle', 'aria-pressed': String(state.calorias), onclick: () => { state.calorias = !state.calorias; commit(); }, text: state.calorias ? 'Sí' : 'No' })),
      confirming === '__all' ?
        h('div', { class: 'note ocio' }, h('p', { text: 'Se borran todas tus tareas, sueños, comidas y flores. No se puede deshacer.' }),
          h('button', { class: 'btn ocio small', type: 'button', id: 'wipe-yes', onclick: () => { const keepName = state.name; state = L.sanitizeState({ name: keepName }); Media.clear().catch(() => {}); ui.compa.media = null; ui.confirm = null; commit(); close(); showToast('Listo, empezaste de cero. 🌱'); }, text: 'Sí, borrar todo' }),
          h('button', { class: 'btn ghost small', type: 'button', onclick: () => { ui.confirm = null; renderOverlays(); }, text: 'Cancelar' })) :
        h('button', { type: 'button', class: 'btn ghost small', id: 'wipe', onclick: () => { ui.confirm = '__all'; renderOverlays(); }, text: 'Borrar todos mis datos' }));
    return layer(sheet, close);
  }

  // ---- Render ----
  function switchTab(tab) {
    if (ui.tab === 'foto' && tab !== 'foto') { photoCanvas = null; ui.foto = { estado: 'inicio' }; } // la foto no queda en memoria
    if (ui.tab === 'compa' && tab !== 'compa') releaseMediaViews();
    ui.tab = tab; ui.confirm = null; ui.toast = null; render(); window.scrollTo(0, 0);
  }
  function render() {
    const hr = new Date().getHours();
    const saludo = hr < 12 ? 'Buen día' : hr < 20 ? 'Buenas tardes' : 'Buenas noches';
    document.getElementById('greet').textContent = state.name ? `${saludo}, ${state.name}` : `${saludo}`;
    const tt = today(), tdy = state.tasks.filter(x => x.date === tt), hechas = tdy.filter(x => x.done).length;
    const flores = state.blooms.filter(b => b.date === tt).length, en = todayEnergy();
    const chips = [
      h('span', { class: 'hero-chip', text: tdy.length ? `✓ ${hechas}/${tdy.length} hechas` : '✓ Día libre' }),
      h('span', { class: 'hero-chip', text: `🌸 ${flores} ${flores === 1 ? 'flor' : 'flores'}` })];
    if (en) chips.push(h('span', { class: 'hero-chip', text: { alta: '⚡ A full', media: '🔋 Normal', baja: '🪫 Bajón' }[en] }));
    const ci = L.cycleInfo(state.cycle, tt); if (ci) chips.push(h('span', { class: 'hero-chip', text: L.PHASE_INFO[ci.phase].emoji + ' ' + L.PHASE_INFO[ci.phase].nombre }));
    document.getElementById('hero-stats').replaceChildren(...chips);
    document.getElementById('today-label').textContent = prettyDate(today());
    if (locked) { document.getElementById('view').replaceChildren(); renderOverlays(); return; } // bloqueada: sin datos en pantalla
    const v = ui.tab;
    const content = v === 'hoy' ? viewHoy() : v === 'semana' ? viewSemana() : v === 'cuerpo' ? viewCuerpo() : v === 'libros' ? viewLibros() : v === 'suenos' ? viewSuenos() : v === 'celu' ? viewCelu() : v === 'foto' ? viewFoto() : v === 'compa' ? viewCompa() : viewJardin();
    document.getElementById('view').replaceChildren(...content.flat().filter(Boolean));
    document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === v)));
    renderOverlays();
  }

  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('open-settings').addEventListener('click', () => { ui.settings = true; ui.toast = null; renderOverlays(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ui.tab === 'celu' && (ui.celu.estado === 'sinpermiso' || ui.celu.estado === 'listo') && !ui.celu.ejemplo) loadCelu();
  });
  window.addEventListener('storage', e => {
    if (e.key === OWNER_KEY || e.key === null) { location.reload(); return; } // sesión cambiada en otra pestaña
    if (e.key === KEY) { loadLocal(); render(); }
  });
  let lastDay = today();
  setInterval(() => { const t = today(); if (t !== lastDay) { if (ui.date === lastDay) ui.date = t; lastDay = t; applyRollover(); save(false); render(); } }, 60000);

  const first = loadLocal();
  if (first && !Cloud.enabled) seedExamples();
  applyRollover();
  L.pruneOld(state, today());
  save(false);
  render();
  Cloud.start();
})();
