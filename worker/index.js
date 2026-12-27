import { cairoDay, isFriday } from '../shared/day.js';
import { PLANS, isPlan } from '../shared/plans.js';

const WINDOW = 30; // الالتزام بيتحسب على آخر 30 يوم
const BACKFILL = 7; // أقصى تأخير لمزامنة موبايل كان من غير نت

class Fail extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const CORS = {
  'access-control-allow-origin': '*', // آمن: الدخول بـBearer token مش بكوكيز
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE',
  'access-control-allow-headers': 'authorization,content-type',
  'access-control-max-age': '86400',
  'cache-control': 'no-store',
};
const json = (data, status = 200) => Response.json(data, { status, headers: CORS });

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 حرف، من غير المتشابه
const newCode = () => 'WIRD-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => ABC[b % 32]).join('');

function text(v, label) {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (!s || s.length > 24) throw new Fail(400, `${label} لازم يكون من حرف لـ 24 حرف`);
  return s;
}
function plan(v) {
  if (!isPlan(v)) throw new Fail(400, 'اختار قدر الورد');
  return v;
}
function day(v, today, me) {
  if (!Number.isInteger(v) || v > today || v < today - BACKFILL || v < me.joined_day) throw new Fail(400, 'اليوم ده مش متاح');
  return v;
}
// رقم الختمة والجزء (أو الحزب) بتاع النهارده => ترتيب
function position(p, v) {
  const no = v?.no, part = v?.part;
  if (!Number.isInteger(no) || no < 1 || no > 9999 || !Number.isInteger(part) || part < 1 || part > PLANS[p].steps)
    throw new Fail(400, 'راجع رقم الختمة ورقم الورد');
  return (no - 1) * PLANS[p].steps + part - 1;
}
const isUnique = (e, col) => /UNIQUE/.test(e.message) && e.message.includes(col);

async function auth(req, db) {
  const t = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  const me = t && await db.prepare('SELECT * FROM members WHERE token_hash=?').bind(await hash(t)).first();
  if (!me) throw new Fail(401, 'سجّل دخولك من جديد');
  return me;
}
async function limit(req, env) {
  const { success } = await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') ?? 'local' });
  if (!success) throw new Fail(429, 'محاولات كتير، استنى دقيقة وجرّب تاني');
}

const startKhatma = (db, gid, p, today, by) =>
  db.prepare('INSERT OR IGNORE INTO khatmas VALUES (?,?,?,0,?)').bind(gid, p, today, by);

async function state(db, me, today) {
  const g = await db.prepare('SELECT * FROM groups WHERE id=?').bind(me.group_id).first();
  const [people, reads, kahf, khatmas, sent, cheers] = (await db.batch([
    db.prepare(`SELECT m.id, m.name, m.plan, m.hide, m.joined_day,
        COUNT(r.day) AS past, EXISTS(SELECT 1 FROM reads t WHERE t.member_id=m.id AND t.day=?1) AS today
      FROM members m LEFT JOIN reads r ON r.member_id=m.id AND r.day<?1 AND r.day>=?1-${WINDOW}
      WHERE m.group_id=?2 GROUP BY m.id ORDER BY m.name`).bind(today, g.id),
    db.prepare('SELECT day FROM reads WHERE member_id=? ORDER BY day DESC LIMIT 1000').bind(me.id),
    db.prepare('SELECT day, mask FROM kahf WHERE member_id=? ORDER BY day DESC LIMIT 200').bind(me.id),
    db.prepare('SELECT plan, day, idx FROM khatmas WHERE group_id=?').bind(g.id),
    db.prepare('SELECT name, at FROM sent WHERE group_id=? AND day=?').bind(g.id, today),
    db.prepare('SELECT c.member_id, m.name FROM cheers c JOIN members m ON m.id=c.member_id WHERE c.group_id=? AND c.day=?').bind(g.id, today),
  ])).map(r => r.results);

  // النهارده مايتحسبش على حد لسه ماقرأش
  const ranked = people.map(p => {
    const n = p.past + p.today, of = Math.min(WINDOW, today - p.joined_day) + p.today;
    return { name: p.name, plan: p.plan, me: p.id === me.id, hide: p.hide, n, pc: of ? Math.round(n / of * 100) : null };
  }).sort((a, b) => (b.pc ?? -1) - (a.pc ?? -1) || b.n - a.n);
  const pick = ({ name, plan, me, pc }) => ({ name, plan, me, pc });

  return {
    day: today,
    group: { name: g.name, code: g.code, owner: g.owner_id === me.id },
    me: { name: me.name, plan: me.plan, hide: !!me.hide, reads: reads.map(r => r.day), kahf: Object.fromEntries(kahf.map(k => [k.day, k.mask])) },
    khatmas: Object.fromEntries(khatmas.map(k => [k.plan, { day: k.day, idx: k.idx }])),
    // المخفي مايوصلش لغيره أصلًا، مش مجرد إخفاء في الواجهة
    top: ranked.filter(r => !r.hide && r.pc !== null).slice(0, 3).map(pick),
    mine: pick(ranked.find(r => r.me)),
    others: people.filter(p => p.id !== me.id).map(p => ({ name: p.name, done: !!p.today })),
    sent: sent[0] ?? null,
    cheered: cheers.some(c => c.member_id === me.id),
    cheeredBy: cheers.filter(c => c.member_id !== me.id).map(c => c.name),
  };
}

async function create(db, b, today) {
  const name = text(b.name, 'الاسم'), gname = text(b.groupName, 'اسم الجروب'), p = plan(b.plan);
  const at = ['juz', 'half'].filter(k => b[k]).map(k => [k, position(k, b[k])]);
  const gid = crypto.randomUUID(), mid = crypto.randomUUID(), token = newToken(), th = await hash(token);
  for (let tries = 0; ; tries++) {
    try {
      await db.batch([
        db.prepare('INSERT INTO groups VALUES (?,?,?,?,?)').bind(gid, gname, newCode(), mid, today),
        db.prepare('INSERT INTO members VALUES (?,?,?,?,?,0,?)').bind(mid, gid, name, p, th, today),
        ...at.map(([k, i]) => db.prepare('INSERT INTO khatmas VALUES (?,?,?,?,NULL)').bind(gid, k, today, i)),
        startKhatma(db, gid, p, today, mid),
      ]);
      return token;
    } catch (e) { if (tries > 3 || !isUnique(e, 'groups.code')) throw e; }
  }
}

async function join(db, b, today) {
  const name = text(b.name, 'الاسم'), p = plan(b.plan);
  const code = String(b.code ?? '').trim().toUpperCase();
  const g = await db.prepare('SELECT id FROM groups WHERE code=?').bind(code).first();
  if (!g) throw new Fail(404, 'الكود ده مش صح، راجعه مع اللي بعتهولك');
  const mid = crypto.randomUUID(), token = newToken();
  try {
    await db.batch([
      db.prepare('INSERT INTO members VALUES (?,?,?,?,?,0,?)').bind(mid, g.id, name, p, await hash(token), today),
      startKhatma(db, g.id, p, today, mid),
    ]);
  } catch (e) {
    if (isUnique(e, 'members.name')) throw new Fail(409, 'الاسم ده موجود في الجروب، ضيف اسم الأب');
    throw e;
  }
  return token;
}

async function patchMe(db, me, b, today) {
  const name = b.name === undefined ? me.name : text(b.name, 'الاسم');
  const p = b.plan === undefined ? me.plan : plan(b.plan);
  const hide = b.hide === undefined ? me.hide : +!!b.hide;
  const ops = [db.prepare('UPDATE members SET name=?, plan=?, hide=? WHERE id=?').bind(name, p, hide, me.id)];
  if (p !== me.plan) {
    // ختمة بدأتها النهارده ورجعت فيها ومحدش غيرك دخلها: تتلغي، بدل ما تفضل في رسايل الجروب
    ops.push(db.prepare(`DELETE FROM khatmas WHERE group_id=?1 AND plan=?2 AND day=?3 AND started_by=?4
      AND NOT EXISTS (SELECT 1 FROM members WHERE group_id=?1 AND plan=?2)`).bind(me.group_id, me.plan, today, me.id));
    ops.push(startKhatma(db, me.group_id, p, today, me.id));
  }
  try { await db.batch(ops); } catch (e) {
    if (isUnique(e, 'members.name')) throw new Fail(409, 'الاسم ده موجود في الجروب، ضيف اسم الأب');
    throw e;
  }
}

async function leave(db, me) {
  await db.batch([
    db.prepare('DELETE FROM members WHERE id=?').bind(me.id),
    db.prepare(`UPDATE groups SET owner_id=COALESCE((SELECT id FROM members WHERE group_id=?1 ORDER BY joined_day, rowid LIMIT 1), '')
      WHERE id=?1 AND owner_id=?2`).bind(me.group_id, me.id),
    db.prepare("DELETE FROM groups WHERE id=? AND owner_id=''").bind(me.group_id),
  ]);
}

async function handle(req, env) {
  const db = env.DB, today = cairoDay(), route = `${req.method} ${new URL(req.url).pathname}`;
  let b = {};
  if (req.method !== 'GET' && req.method !== 'DELETE') {
    const raw = await req.text();
    if (raw.length > 4096) throw new Fail(413, 'الطلب كبير');
    try { b = JSON.parse(raw || '{}'); } catch { throw new Fail(400, 'طلب غير صالح'); }
    if (!b || typeof b !== 'object') throw new Fail(400, 'طلب غير صالح');
  }

  if (route === 'POST /api/groups' || route === 'POST /api/join') {
    await limit(req, env);
    const token = await (route.endsWith('join') ? join : create)(db, b, today);
    const me = await db.prepare('SELECT * FROM members WHERE token_hash=?').bind(await hash(token)).first();
    return json({ token, state: await state(db, me, today) }, 201);
  }

  const me = await auth(req, db);
  switch (route) {
    case 'GET /api/state':
      break;
    case 'GET /api/cheer': { // الموبايل بيسأل عليه في الخلفية
      const r = await db.prepare(`SELECT 1 FROM cheers WHERE group_id=?1 AND day=?2 AND member_id<>?3
        AND NOT EXISTS (SELECT 1 FROM reads WHERE member_id=?3 AND day=?2) LIMIT 1`).bind(me.group_id, today, me.id).first();
      return json({ day: today, cheer: !!r });
    }
    case 'PATCH /api/me':
      await patchMe(db, me, b, today);
      break;
    case 'DELETE /api/me':
      await leave(db, me);
      return json({ ok: true });
    case 'PUT /api/read': {
      const d = day(b.day, today, me);
      await db.prepare(b.done ? 'INSERT OR IGNORE INTO reads VALUES (?,?)' : 'DELETE FROM reads WHERE member_id=? AND day=?').bind(me.id, d).run();
      break;
    }
    case 'PUT /api/kahf': {
      const d = day(b.day, today, me);
      if (!isFriday(d) || !Number.isInteger(b.mask) || b.mask < 0 || b.mask > 15) throw new Fail(400, 'سورة الكهف يوم الجمعة');
      await db.prepare('INSERT INTO kahf VALUES (?1,?2,?3) ON CONFLICT DO UPDATE SET mask=?3').bind(me.id, d, b.mask).run();
      break;
    }
    case 'PUT /api/sent':
      await db.prepare('INSERT INTO sent VALUES (?1,?2,?3,?4) ON CONFLICT DO UPDATE SET name=?3, at=?4')
        .bind(me.group_id, day(b.day, today, me), me.name, Date.now()).run();
      break;
    case 'PUT /api/cheer':
      await db.prepare('INSERT OR IGNORE INTO cheers VALUES (?,?,?)').bind(me.group_id, day(b.day, today, me), me.id).run();
      break;
    case 'PUT /api/khatma': {
      const g = await db.prepare('SELECT owner_id FROM groups WHERE id=?').bind(me.group_id).first();
      if (g.owner_id !== me.id) throw new Fail(403, 'صاحب الجروب بس اللي يقدر يظبطها');
      await db.prepare('INSERT INTO khatmas VALUES (?1,?2,?3,?4,NULL) ON CONFLICT DO UPDATE SET day=?3, idx=?4, started_by=NULL')
        .bind(me.group_id, plan(b.plan), today, position(b.plan, b)).run();
      break;
    }
    default:
      throw new Fail(404, 'غير موجود');
  }
  return json(await state(db, await db.prepare('SELECT * FROM members WHERE id=?').bind(me.id).first(), today));
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try { return await handle(req, env); } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'حصلت مشكلة، جرّب تاني' }, 500);
    }
  },
};
