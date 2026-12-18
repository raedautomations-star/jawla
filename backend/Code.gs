/* =====================================================================
   منصة جولة — الخادم (Google Apps Script)
   - يقرأ ويكتب بيانات المنصة في هذا الجدول.
   - كل إضافة وتعديل وحذف تنكتب في تبويب «السجل»، والمحذوف ينحفظ كامل في «المحذوفات».
   - الدخول بمفاتيح من تبويب «المستخدمون». بدون مفتاح يرجع فقط العروض الجاهزة للعميل.
   ما فيه أي مفتاح أو نص داخلي: المفاتيح في تبويب «المستخدمون»، والنصوص الداخلية في ملف درايف خاص.
   ===================================================================== */
const TZ = 'Asia/Riyadh';
const DEMO_SEED = Date.parse('2026-11-05T12:38:39Z');
const VERSION = 'jawla-backend-3';

/* ---------- الأعمدة: [المفتاح، العنوان، النوع، تنسيق الرقم] ----------
   الأنواع: s نص، n رقم، b نعم/لا، j قائمة أو كائن (JSON)، e قيمة من قائمة ثابتة */
const TABS = {
  listings: { name: 'العروض', title: d => [d.type, d.district, d.area ? d.area + ' م²' : ''].filter(Boolean).join(' · '), fields: [
    ['id', 'المعرف', 's'], ['status', 'الحالة', 'e'], ['type', 'النوع', 's'], ['district', 'الحي', 's'], ['location', 'وصف الموقع', 's'],
    ['price', 'السعر (ريال)', 'n', '#,##0'], ['area', 'المساحة (م²)', 'n', '#,##0.##'], ['builtArea', 'مسطح البناء (م²)', 'n', '#,##0.##'],
    ['adLicense', 'رقم ترخيص الإعلان', 's'], ['adLicenseExp', 'ينتهي ترخيص الإعلان في', 's'],
    ['confirmedAt', 'آخر تأكيد توفر', 's'], ['confirmedBy', 'أكّد التوفر', 's'],
    ['plan', 'المخطط', 's'], ['plot', 'رقم القطعة', 's'], ['rooms', 'الغرف', 's'], ['baths', 'دورات المياه', 's'],
    ['age', 'العمر (سنوات)', 'n', '0'], ['floor', 'الدور', 's'], ['income', 'الدخل السنوي (ريال)', 'n', '#,##0'],
    ['features', 'المميزات', 'j'], ['photos', 'الصور', 'j'], ['tour3d', 'رابط الجولة ثلاثية الأبعاد', 's'], ['tour3dFurnished', 'رابط النسخة المؤثثة', 's'],
    ['contactId', 'جهة التواصل (المعرف)', 's'], ['lat', 'خط العرض', 'n', '0.000000'], ['lng', 'خط الطول', 'n', '0.000000'],
    ['districtKey', 'مفتاح الحي', 's'], ['city', 'المدينة', 's'], ['source', 'مصدر الإدخال', 's'], ['demo', 'عرض تجريبي', 'b'],
    ['createdAt', 'أُضيف في', 's'], ['createdBy', 'أضافه', 's'], ['updatedAt', 'آخر تعديل', 's'], ['updatedBy', 'آخر من عدّل', 's'],
    ['confirmHistory', 'سجل تأكيد التوفر', 'j'], ['notes', 'ملاحظات قديمة', 's']
  ]},
  internal: { name: 'بيانات الوساطة', title: d => 'العرض ' + d.id, fields: [
    ['id', 'معرف العرض', 's'], ['source', 'مصدر العرض', 's'], ['contractNo', 'رقم عقد الوساطة', 's'], ['contractEnd', 'ينتهي عقد الوساطة في', 's'],
    ['commission', 'العمولة (٪)', 'n', '0.##'], ['floorPrice', 'أقل سعر يقبله المالك', 'n', '#,##0'], ['notes', 'ملاحظات داخلية', 's'],
    ['updatedAt', 'آخر تعديل', 's'], ['updatedBy', 'آخر من عدّل', 's'], ['movedFrom', 'منقول من', 's']
  ]},
  contacts: { name: 'جهات التواصل', title: d => d.name || d.id, fields: [
    ['id', 'المعرف', 's'], ['name', 'الاسم', 's'], ['role', 'الصفة', 's'], ['phone', 'الجوال', 's'], ['fal', 'رخصة فال', 's'], ['notes', 'ملاحظات', 's'],
    ['updatedAt', 'آخر تعديل', 's'], ['updatedBy', 'آخر من عدّل', 's']
  ]},
  tours: { name: 'الجولات', title: d => 'جولة ' + (d.clientName || ''), fields: [
    ['id', 'المعرف', 's'], ['status', 'الحالة', 'e'], ['clientName', 'اسم العميل', 's'], ['startedAt', 'بدأت', 's'], ['endedAt', 'انتهت', 's'], ['outcome', 'النتيجة', 'e'],
    ['budgetMax', 'الميزانية (ريال)', 'n', '#,##0'], ['group', 'النوع المطلوب', 's'], ['districtKey', 'الحي', 's'], ['pay', 'طريقة الدفع', 's'], ['decider', 'صاحب القرار', 's'], ['when', 'متى يشتري', 's'],
    ['notes', 'ملاحظات', 's'], ['endNotes', 'ملاحظات النهاية', 's'], ['shortlist', 'المفضلة', 'j'], ['visited', 'تمت زيارته', 'j'], ['chosen', 'اختيار العميل', 'j'],
    ['ratings', 'الانطباعات', 'j'], ['events', 'الأحداث', 'j'], ['createdBy', 'بدأها', 's'], ['updatedAt', 'آخر تعديل', 's'], ['updatedBy', 'آخر من عدّل', 's']
  ]},
  deals: { name: 'العرابين', title: d => (d.snap && d.snap.title ? d.snap.title + ' · ' : '') + (d.buyerName || ''), fields: [
    ['id', 'المعرف', 's'], ['status', 'الحالة', 'e'], ['listingId', 'العرض', 's'], ['buyerName', 'المشتري', 's'], ['sellerName', 'البائع', 's'], ['sellerRole', 'صفة البائع', 's'],
    ['agreedPrice', 'السعر المتفق عليه', 'n', '#,##0'], ['earnest', 'العربون', 'n', '#,##0'], ['commission', 'العمولة (٪)', 'n', '0.##'], ['days', 'المهلة (أيام)', 'n', '0'], ['deadline', 'آخر موعد', 's'],
    ['pay', 'طريقة الدفع', 's'], ['contractNo', 'رقم عقد الوساطة', 's'], ['officeName', 'المكتب', 's'], ['brokerLicense', 'رخصة فال', 's'], ['tourId', 'الجولة', 's'],
    ['createdAt', 'سُجّل في', 's'], ['createdBy', 'سجّله', 's'], ['doneAt', 'تم الإفراغ في', 's'], ['cancelledAt', 'أُلغي في', 's'], ['undoneAt', 'أُرجع في', 's'],
    ['snap', 'ملخص العرض وقت التسجيل', 'j'], ['summary', 'السجل الداخلي', 's'], ['updatedAt', 'آخر تعديل', 's'], ['updatedBy', 'آخر من عدّل', 's']
  ]}
};
const ENUM = {
  listings: { status: { available: 'متاح', reserved: 'محجوز بعربون', sold: 'مباع', withdrawn: 'مسحوب' } },
  tours: { status: { active: 'جارية', ended: 'منتهية' }, outcome: { deposit: 'عربون', followup: 'متابعة', nomatch: 'ما ناسبه شي' } },
  deals: { status: { reserved: 'محجوز', transferred: 'تم الإفراغ', cancelled: 'أُلغي' } }
};
const SETTINGS = { name: 'الإعدادات', fields: [
  ['officeName', 'اسم المكتب', 's'], ['brokerLicense', 'رقم رخصة فال للمكتب', 's'], ['freshHours', 'مسار الجولة يقبل العرض إذا تأكد خلال (ساعات)', 'n'],
  ['browseHours', 'العميل يتصفح العرض إذا تأكد خلال (ساعات)', 'n'], ['priceCompare', 'مقارنة السعر للعميل (nums / verdict / hide)', 's'], ['updatedAt', 'آخر تعديل', 's'], ['updatedBy', 'آخر من عدّل', 's']
]};
const T_USERS = 'المستخدمون', T_LOG = 'السجل', T_DEL = 'المحذوفات', T_HELP = 'اقرأني';
const LOG_HEAD = ['الوقت', 'المستخدم', 'الدور', 'العملية', 'القسم', 'المعرف', 'العنوان', 'التغييرات', 'النسخة قبل التعديل (JSON)'];
const DEL_HEAD = ['الوقت', 'المستخدم', 'القسم', 'المعرف', 'العنوان', 'البيانات كاملة (JSON)'];
const USERS_HEAD = ['الاسم', 'الدور (مدير / وسيط)', 'المفتاح', 'مفعّل (نعم / لا)', 'ملاحظات', 'آخر دخول'];
const ROLE = { 'مدير': 'admin', 'وسيط': 'broker' };
const CAN_WRITE = { admin: ['listings', 'internal', 'contacts', 'tours', 'deals', 'settings'], broker: ['listings', 'internal', 'contacts', 'tours', 'deals'] };
const FT = {}; Object.keys(TABS).forEach(c => { FT[c] = {}; TABS[c].fields.forEach(f => FT[c][f[0]] = f[2]) });
const SFT = {}; SETTINGS.fields.forEach(f => SFT[f[0]] = f[2]);
const LABEL = {}; Object.keys(TABS).forEach(c => { LABEL[c] = {}; TABS[c].fields.forEach(f => LABEL[c][f[0]] = f[1]) });
LABEL.settings = {}; SETTINGS.fields.forEach(f => LABEL.settings[f[0]] = f[1]);
const COL_AR = { listings: 'العروض', internal: 'بيانات الوساطة', contacts: 'جهات التواصل', tours: 'الجولات', deals: 'العرابين', settings: 'الإعدادات', photos: 'الصور' };

/* نصوص داخلية للمكتب (مثل «عن النموذج» الكامل): ما تنكتب في كود الموقع العام.
   تنقرأ من ملف في درايف المالك بهذا الاسم، وتوصل فقط لمن معه مفتاح */
const TEXTS_NAME = 'جولة - نصوص داخلية.json';
function texts_() {
  const c = CacheService.getScriptCache(), hit = c.get('texts');
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  let t = {};
  try {
    const p = PropertiesService.getScriptProperties();
    let id = p.getProperty('TEXTS_FILE');
    if (!id) { const it = DriveApp.getFilesByName(TEXTS_NAME); if (it.hasNext()) { id = it.next().getId(); p.setProperty('TEXTS_FILE', id); } }
    if (id) t = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'));
  } catch (e) { console.error(e); }
  try { c.put('texts', JSON.stringify(t), 600); } catch (e) {}
  return t;
}

/* =============================== الدخول =============================== */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.a === 'sync') return out_(handle_({ a: 'sync', since: p.since }));
  return out_({ ok: true, app: VERSION });
}
function doPost(e) {
  let req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out_({ ok: false, code: 'bad_request', error: 'طلب غير مفهوم' }); }
  return out_(handle_(req));
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function handle_(req) {
  try {
    const a = String(req.a || '');
    const me = req.k ? userByKey_(String(req.k)) : null;
    if (req.k && !me) return { ok: false, code: 'bad_key', error: 'مفتاح الدخول غير صحيح أو موقوف.' };
    if (me && !req.q) seen_(me, String(req.k));
    if (a === 'ping') return { ok: true, app: VERSION, ver: ver_() };
    if (a === 'me') return me ? { ok: true, name: me.name, role: me.role } : { ok: false, code: 'bad_key', error: 'اكتب مفتاح الدخول.' };
    if (a === 'sync') return sync_(me, req.since);
    if (a === 'write') return write_(me, req);
    if (a === 'upload') return upload_(me, req);
    if (a === 'resolve') return resolve_(me, req);
    return { ok: false, code: 'bad_request', error: 'عملية غير معروفة' };
  } catch (err) {
    const m = String(err && err.message || err);
    if (/^big:/.test(m)) return { ok: false, code: 'too_large', error: 'البيانات أكبر من المسموح في خانة واحدة.' };
    if (/Lock|lock/.test(m)) return { ok: false, code: 'busy', error: 'الجدول مشغول بحفظ ثاني. أعد المحاولة بعد ثواني.' };
    console.error(err);
    return { ok: false, code: 'server', error: 'خطأ في الخادم: ' + m.slice(0, 200) };
  }
}

/* =============================== القراءة =============================== */
function ver_() { return PropertiesService.getScriptProperties().getProperty('VER') || '1'; }
function bump_() { const v = String(Date.now()); PropertiesService.getScriptProperties().setProperty('VER', v); return v; }

function sync_(me, since) {
  const v = ver_();
  const kind = me ? 'all' : 'pub';
  const cache = CacheService.getScriptCache();
  const ck = kind + ':' + v;
  if (since && String(since) === v && cache.get('seen:' + kind + ':' + v)) return { ok: true, ver: v, same: true };
  let payload = null;
  const hit = cache.get(ck);
  if (hit) { try { payload = JSON.parse(hit); } catch (e) { payload = null; } }
  if (!payload) {
    const settings = readSettings_();
    const listings = readCol_('listings');
    if (me) {
      payload = { listings: listings, settings: settings, internal: readCol_('internal'), contacts: readCol_('contacts'),
        tours: readCol_('tours').sort((x, y) => String(y.startedAt || '').localeCompare(String(x.startedAt || ''))).slice(0, 60),
        deals: readCol_('deals').sort((x, y) => String(y.createdAt || '').localeCompare(String(x.createdAt || ''))).slice(0, 100) };
    } else {
      payload = { listings: listings.filter(l => publicOk_(l, settings)).map(publicListing_), settings: settings };
    }
    const s = JSON.stringify(payload);
    if (s.length < 95000) { try { cache.put(ck, s, 30); } catch (e) {} }
    try { cache.put('seen:' + kind + ':' + v, '1', 30); } catch (e) {}
  }
  const res = Object.assign({ ok: true, ver: v }, payload);
  if (me) { res.me = { name: me.name, role: me.role }; res.texts = texts_(); }
  return res;
}

/* نفس قاعدة الظهور للعميل في الموقع: متاح، وله ترخيص إعلان ساري، وتأكد توفره خلال مدة التصفح */
function publicOk_(l, st) {
  if (l.status !== 'available' || !l.adLicense) return false;
  if (l.adLicenseExp) { const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); if (String(l.adLicenseExp).slice(0, 10) < today) return false; }
  let t = Date.parse(l.confirmedAt || ''); if (!isFinite(t)) return false;
  if (l.demo && t <= DEMO_SEED) t = Date.now() - (DEMO_SEED - t);
  const hrs = Math.max(Number(st.browseHours) || 168, Number(st.freshHours) || 48);
  return (Date.now() - t) / 36e5 <= hrs;
}
function publicListing_(l) {
  const o = {};
  ['id', 'status', 'type', 'district', 'districtKey', 'city', 'location', 'lat', 'lng', 'plan', 'plot', 'area', 'builtArea', 'price', 'income', 'rooms', 'baths', 'age', 'floor',
    'features', 'photos', 'tour3d', 'tour3dFurnished', 'adLicense', 'adLicenseExp', 'confirmedAt', 'demo', 'createdAt', 'updatedAt'].forEach(k => { if (l[k] !== undefined) o[k] = l[k]; });
  return o;
}

function ss_() {
  try { const a = SpreadsheetApp.getActiveSpreadsheet(); if (a) return a; } catch (e) {}
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
}
function sheet_(col) {
  const ss = ss_(), t = TABS[col];
  let sh = ss.getSheetByName(t.name);
  if (!sh) sh = makeTab_(ss, col);
  return sh;
}
function makeTab_(ss, col) {
  const t = TABS[col], sh = ss.insertSheet(t.name);
  const n = t.fields.length;
  sh.getRange(1, 1, 1, n).setValues([t.fields.map(f => f[1])]).setFontWeight('bold').setBackground('#e8efe9').setWrap(true);
  sh.getRange(2, 1, 1, n).setValues([t.fields.map(f => f[0])]).setFontColor('#999999').setFontSize(8);
  sh.setFrozenRows(2); sh.setFrozenColumns(1); sh.hideRows(2);
  sh.setRightToLeft(true);
  t.fields.forEach((f, i) => sh.getRange(3, i + 1, Math.max(1, sh.getMaxRows() - 2), 1).setNumberFormat(fmtOf_(f[2], f[3])));
  return sh;
}
function fmtOf_(ty, f) { return ty === 'n' ? (f || '0.######') : ty === 'b' ? 'General' : '@'; }
function header_(sh) {
  const lc = Math.max(1, sh.getLastColumn());
  const v = sh.getRange(1, 1, 2, lc).getValues();
  return { labels: v[0].map(String), keys: v[1].map(x => String(x).trim()) };
}
function readCol_(col) {
  const sh = sheet_(col);
  const lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 3) return [];
  const vals = sh.getRange(1, 1, lr, lc).getValues();
  const keys = vals[1].map(x => String(x).trim());
  const res = [];
  for (let r = 2; r < vals.length; r++) {
    const row = vals[r], id = String(row[0] || '').trim();
    if (!id) continue;
    const d = { id: id };
    for (let c = 1; c < keys.length; c++) { const k = keys[c]; if (!k || k === 'id') continue; const x = dec_(col, k, row[c]); if (x !== undefined) d[k] = x; }
    res.push(d);
  }
  return res;
}
function dec_(col, k, v) {
  if (v === '' || v === null || v === undefined) return undefined;
  const ty = (FT[col] && FT[col][k]) || 'auto';
  if (v instanceof Date) v = /Exp$|End$|deadline/.test(k) ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : v.toISOString();
  if (ty === 'n') { if (typeof v === 'number') return v; const n = Number(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬\s]/g, '')); return isFinite(n) ? n : String(v); }
  if (ty === 'b') return v === true || /^(true|نعم|1)$/i.test(String(v).trim());
  if (ty === 'j') { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return k === 'features' ? v.split(/[،,]/).map(s => s.trim()).filter(Boolean) : undefined; } }
  if (ty === 'e') { const m = (ENUM[col] || {})[k] || {}, s = String(v).trim(); for (const code in m) if (m[code] === s) return code; return s; }
  if (ty === 's') return typeof v === 'string' ? v : String(v);
  if (typeof v === 'string' && /^[\[{]/.test(v)) { try { return JSON.parse(v); } catch (e) {} }
  return v;
}
function enc_(col, k, v) {
  if (v === null || v === undefined) return '';
  const ty = (FT[col] && FT[col][k]) || autoType_(v);
  if (ty === 'j') { const s = JSON.stringify(v); if (s.length > 49000) throw new Error('big:' + k); return s; }
  if (ty === 'e') return ((ENUM[col] || {})[k] || {})[v] || String(v);
  if (ty === 'n') return (typeof v === 'number' && isFinite(v)) ? v : String(v);
  if (ty === 'b') return v === true;
  const s = String(v); if (s.length > 49000) throw new Error('big:' + k); return s;
}
function autoType_(v) { return (Array.isArray(v) || (v && typeof v === 'object')) ? 'j' : typeof v === 'number' ? 'n' : typeof v === 'boolean' ? 'b' : 's'; }

/* ------------------------------ الإعدادات ------------------------------ */
function settingsSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SETTINGS.name);
  if (!sh) {
    sh = ss.insertSheet(SETTINGS.name);
    sh.getRange(1, 1, 1, 3).setValues([['المفتاح', 'القيمة', 'الوصف']]).setFontWeight('bold').setBackground('#e8efe9');
    sh.getRange(2, 1, SETTINGS.fields.length, 3).setValues(SETTINGS.fields.map(f => [f[0], '', f[1]]));
    sh.getRange(2, 2, 40, 1).setNumberFormat('@');
    sh.setFrozenRows(1); sh.setRightToLeft(true);
  }
  return sh;
}
function readSettings_() {
  const sh = settingsSheet_(), lr = sh.getLastRow();
  const o = {};
  if (lr < 2) return o;
  sh.getRange(2, 1, lr - 1, 2).getValues().forEach(r => {
    const k = String(r[0] || '').trim(); if (!k) return;
    let v = r[1]; if (v === '' || v === null) return;
    if (SFT[k] === 'n') { const n = Number(v); if (isFinite(n)) v = n; } else v = String(v);
    o[k] = v;
  });
  return o;
}
function writeSettings_(data, replace) {
  const sh = settingsSheet_(), lr = sh.getLastRow();
  const rows = lr >= 2 ? sh.getRange(2, 1, lr - 1, 3).getValues() : [];
  const idx = {}; rows.forEach((r, i) => idx[String(r[0]).trim()] = i);
  const keys = Object.keys(data);
  if (replace) rows.forEach(r => { const k = String(r[0]).trim(); if (k && !(k in data)) r[1] = ''; });
  keys.forEach(k => {
    const v = data[k] === null || data[k] === undefined ? '' : (typeof data[k] === 'object' ? JSON.stringify(data[k]) : data[k]);
    if (k in idx) rows[idx[k]][1] = v; else { rows.push([k, v, LABEL.settings[k] || '']); idx[k] = rows.length - 1; }
  });
  if (rows.length) { sh.getRange(2, 2, rows.length, 1).setNumberFormat('@'); sh.getRange(2, 1, rows.length, 3).setValues(rows.map(r => [r[0], r[1] === '' ? '' : String(r[1]), r[2]])); }
}

/* =============================== الكتابة =============================== */
const ID_RE = /^[A-Za-z0-9_\-.]{1,64}$/;
function write_(me, req) {
  if (!me) return { ok: false, code: 'bad_key', error: 'سجّل الدخول بمفتاح المكتب أولًا.' };
  const path = String(req.path || ''), op = String(req.op || '');
  const m = path.match(/^([a-z]+)\/(.+)$/);
  if (!m || !ID_RE.test(m[2]) || ['set', 'update', 'delete'].indexOf(op) < 0) return { ok: false, code: 'bad_request', error: 'مسار غير صالح' };
  const col = m[1], id = m[2];
  if (!(col in TABS) && col !== 'settings') return { ok: false, code: 'bad_request', error: 'قسم غير معروف' };
  if ((CAN_WRITE[me.role] || []).indexOf(col) < 0) return { ok: false, code: 'forbidden', error: col === 'settings' ? 'الإعدادات يعدّلها مدير المنصة فقط.' : 'ما عندك صلاحية لهذا التعديل.' };
  const data = req.data && typeof req.data === 'object' && !Array.isArray(req.data) ? req.data : {};
  if (JSON.stringify(data).length > 200000) return { ok: false, code: 'too_large', error: 'البيانات كبيرة جدًا.' };
  delete data.id;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const now = new Date().toISOString();
    if (col === 'settings') {
      if (id !== 'app') return { ok: false, code: 'bad_request', error: 'إعداد غير معروف' };
      const before = readSettings_();
      if (op === 'delete') return { ok: false, code: 'forbidden', error: 'ما ينحذف ملف الإعدادات.' };
      const next = Object.assign({}, op === 'update' ? before : {}, data, { updatedBy: me.name });
      writeSettings_(next, op === 'set');
      log_(me, op === 'set' && !Object.keys(before).length ? 'إضافة' : 'تعديل', 'settings', 'app', 'إعدادات المكتب', diff_('settings', before, next), before);
      return { ok: true, ver: bump_(), doc: next };
    }
    const sh = sheet_(col);
    const found = findRow_(sh, id);
    const before = found ? rowDoc_(col, sh, found) : null;
    if (op === 'delete') {
      if (!found) return { ok: true, ver: ver_(), missing: true };
      archive_(me, col, id, before);
      sh.deleteRow(found);
      log_(me, 'حذف', col, id, title_(col, before, id), 'انحذف ونُقل كامل إلى تبويب «المحذوفات»', before);
      return { ok: true, ver: bump_() };
    }
    if (op === 'update' && !before) return { ok: false, code: 'not_found', error: 'العنصر غير موجود. يمكن انحذف من جهاز ثاني.' };
    const next = Object.assign({}, op === 'update' ? before : {}, data);
    delete next.id;
    next.updatedBy = me.name;
    writeRow_(col, sh, found, id, next);
    log_(me, before ? 'تعديل' : 'إضافة', col, id, title_(col, next, id), before ? diff_(col, before, next) : summary_(col, next), col === 'tours' ? null : before);
    return { ok: true, ver: bump_(), doc: Object.assign({ id: id }, next) };
  } finally { lock.releaseLock(); }
}
function findRow_(sh, id) {
  const lr = sh.getLastRow(); if (lr < 3) return 0;
  const ids = sh.getRange(3, 1, lr - 2, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === id) return i + 3;
  return 0;
}
function rowDoc_(col, sh, r) {
  const h = header_(sh), row = sh.getRange(r, 1, 1, h.keys.length).getValues()[0];
  const d = {};
  for (let c = 1; c < h.keys.length; c++) { const k = h.keys[c]; if (!k) continue; const x = dec_(col, k, row[c]); if (x !== undefined) d[k] = x; }
  return d;
}
function writeRow_(col, sh, r, id, doc) {
  let h = header_(sh);
  const missing = Object.keys(doc).filter(k => h.keys.indexOf(k) < 0 && doc[k] !== undefined && doc[k] !== null && doc[k] !== '');
  if (missing.length) {
    const start = h.keys.length + 1;
    sh.getRange(1, start, 2, missing.length).setValues([missing.map(k => LABEL[col][k] || k), missing]);
    sh.getRange(1, start, 1, missing.length).setFontWeight('bold').setBackground('#e8efe9');
    h = header_(sh);
  }
  const keys = h.keys;
  const vals = keys.map((k, i) => i === 0 ? id : (k ? enc_(col, k, doc[k]) : ''));
  const fmts = keys.map((k, i) => i === 0 ? '@' : fmtOf_((FT[col] && FT[col][k]) || autoType_(doc[k]), colFmt_(col, k)));
  const row = r || Math.max(3, sh.getLastRow() + 1);
  room_(sh, row);
  const rg = sh.getRange(row, 1, 1, keys.length);
  rg.setNumberFormats([fmts]);
  rg.setValues([vals]);
}
function room_(sh, row) { const mx = sh.getMaxRows(); if (row > mx) sh.insertRowsAfter(mx, Math.max(200, row - mx)); }
function colFmt_(col, k) { const f = TABS[col].fields.filter(x => x[0] === k)[0]; return f ? f[3] : null; }
function title_(col, d, id) { try { return TABS[col] ? String(TABS[col].title(Object.assign({}, d || {}, id ? { id: id } : {}))) : ''; } catch (e) { return ''; } }

/* =============================== السجل =============================== */
function logSheet_(name, head) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#f3e9d2'); sh.setFrozenRows(1); sh.setRightToLeft(true); sh.getRange(2, 1, sh.getMaxRows() - 1, head.length).setNumberFormat('@'); }
  return sh;
}
function stamp_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function log_(me, op, col, id, title, changes, before) {
  const sh = logSheet_(T_LOG, LOG_HEAD);
  const row = [stamp_(), me.name, me.role === 'admin' ? 'مدير' : 'وسيط', op, COL_AR[col] || col, id, title || '', String(changes || '').slice(0, 45000), before ? JSON.stringify(before).slice(0, 45000) : ''];
  const r = sh.getLastRow() + 1;
  room_(sh, r);
  sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row.map(String)]);
}
function archive_(me, col, id, doc) {
  const sh = logSheet_(T_DEL, DEL_HEAD);
  const r = sh.getLastRow() + 1;
  room_(sh, r);
  sh.getRange(r, 1, 1, DEL_HEAD.length).setNumberFormat('@').setValues([[stamp_(), me.name, COL_AR[col] || col, id, title_(col, doc, id), JSON.stringify(Object.assign({ id: id }, doc)).slice(0, 49000)]]);
}
function short_(v, col, k) {
  if (v === undefined || v === null || v === '') return '(فاضي)';
  const m = col && k ? (ENUM[col] || {})[k] : null;
  let s = m && typeof v === 'string' && m[v] ? m[v] : (typeof v === 'object' ? JSON.stringify(v) : String(v));
  return s.length > 120 ? s.slice(0, 117) + '…' : s;
}
function diff_(col, a, b) {
  const skip = { updatedAt: 1, updatedBy: 1 };
  const keys = {}; Object.keys(a || {}).forEach(k => keys[k] = 1); Object.keys(b || {}).forEach(k => keys[k] = 1);
  const out = [];
  Object.keys(keys).forEach(k => {
    if (skip[k]) return;
    const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
    const ex = (x === '' || x === null) ? undefined : x, ey = (y === '' || y === null) ? undefined : y;
    if (JSON.stringify(ex) === JSON.stringify(ey)) return;
    if (Array.isArray(ex) && Array.isArray(ey) && k !== 'features') { out.push((LABEL[col][k] || k) + ': ' + ex.length + ' ← ' + ey.length + ' عنصر'); return; }
    out.push((LABEL[col][k] || k) + ': من ' + short_(ex, col, k) + ' إلى ' + short_(ey, col, k));
  });
  return out.length ? out.join('\n') : 'بدون تغيير في البيانات';
}
function summary_(col, d) {
  const pick = { listings: ['status', 'type', 'district', 'price', 'area', 'adLicense'], internal: ['source', 'commission'], contacts: ['name', 'role'], tours: ['clientName', 'group', 'budgetMax'], deals: ['listingId', 'buyerName', 'agreedPrice', 'earnest'] }[col] || [];
  return pick.filter(k => d[k] !== undefined && d[k] !== '' && d[k] !== null).map(k => (LABEL[col][k] || k) + ': ' + short_(d[k], col, k)).join('\n');
}

/* =============================== الصور =============================== */
function upload_(me, req) {
  if (!me) return { ok: false, code: 'bad_key', error: 'سجّل الدخول بمفتاح المكتب أولًا.' };
  const b64 = String(req.b64 || '');
  if (!b64 || b64.length > 9000000) return { ok: false, code: 'too_large', error: 'الصورة أكبر من الحد المسموح (6 ميجا تقريبًا).' };
  const mime = /^image\/(jpeg|png|webp)$/.test(req.mime) ? req.mime : 'image/jpeg';
  const name = String(req.name || 'photo').replace(/[^\w.\-ء-ي ]/g, '').slice(0, 60) || 'photo';
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + '-' + name);
  const file = photosFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const id = 'gd:' + file.getId();
  log_(me, 'رفع صورة', 'photos', id, name, 'انحفظت في مجلد الصور في قوقل درايف', null);
  return { ok: true, id: id, url: 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w1600' };
}
function photosFolder_() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty('PHOTOS_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('جولة - صور العروض');
  p.setProperty('PHOTOS_FOLDER', f.getId());
  return f;
}

/* ===================== فك روابط قوقل ماب المختصرة ===================== */
/* الرابط اللي ينرسل من الجوال (maps.app.goo.gl) ما فيه إحداثيات، فنتبعه لين نوصل للرابط الكامل */
function resolve_(me, req) {
  if (!me) return { ok: false, code: 'bad_key', error: 'سجّل الدخول أولًا.' };
  let url = String(req.url || '').trim();
  const okHost = u => /^https:\/\/(maps\.app\.goo\.gl|goo\.gl|maps\.google\.com|(www\.)?google\.com(\.sa)?)\//.test(u);
  if (!okHost(url)) return { ok: false, code: 'bad_request', error: 'هذا مو رابط من قوقل ماب.' };
  for (let i = 0; i < 5; i++) {
    const r = UrlFetchApp.fetch(url, { followRedirects: false, muteHttpExceptions: true });
    const code = r.getResponseCode();
    if (code >= 300 && code < 400) {
      const h = r.getAllHeaders(); let loc = h.Location || h.location || '';
      if (Array.isArray(loc)) loc = loc[0];
      if (!loc) break;
      url = loc;
      if (/@-?\d+\.\d+,-?\d+\.\d+|!3d-?\d+\.\d+|[?&]q=-?\d+\.\d+/.test(url)) return { ok: true, url: url };
      if (!/^https:\/\//.test(url)) break;
      continue;
    }
    if (code === 200) {
      const body = r.getContentText().slice(0, 400000);
      const m = body.match(/https:\/\/www\.google\.com\/maps\/[^"'\s]*@-?\d+\.\d+,-?\d+\.\d+[^"'\s]*/) || body.match(/\[null,null,(-?\d{1,2}\.\d{4,}),(-?\d{1,3}\.\d{4,})\]/);
      if (m) return { ok: true, url: m[1] ? (m[1] + ', ' + m[2]) : m[0] };
    }
    break;
  }
  return { ok: true, url: url };
}

/* =============================== المستخدمون =============================== */
function userByKey_(key) {
  if (!key || key.length < 12) return null;
  const cache = CacheService.getScriptCache();
  const ck = 'u:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, key));
  const hit = cache.get(ck);
  if (hit) return hit === '-' ? null : JSON.parse(hit);
  const sh = ss_().getSheetByName(T_USERS);
  let u = null;
  if (sh && sh.getLastRow() >= 2) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach((r, i) => {
      if (u) return;
      const on = !/^(لا|no|false|0)$/i.test(String(r[3]).trim());
      if (on && String(r[2]).trim() === key && ROLE[String(r[1]).trim()]) u = { name: String(r[0]).trim(), role: ROLE[String(r[1]).trim()], row: i + 2 };
    });
  }
  cache.put(ck, u ? JSON.stringify(u) : '-', 60);
  return u;
}

/* آخر دخول: وقت آخر استخدام لكل مفتاح، في عمود «آخر دخول» بتبويب «المستخدمون».
   يتحدّث مرة كل 10 دقائق على الأكثر. الفحوص الآلية ترسل q:1 عشان ما تنحسب دخول لأحد */
const SEEN_COL = 6;
function seen_(me, key) {
  try {
    const c = CacheService.getScriptCache(), ck = 'last:u:' + me.row;
    if (!me.row || c.get(ck)) return;
    c.put(ck, '1', 600);
    const sh = ss_().getSheetByName(T_USERS);
    if (!sh || String(sh.getRange(me.row, 3).getValue()).trim() !== key) return;
    const head = sh.getRange(1, SEEN_COL);
    if (String(head.getValue()).trim() !== 'آخر دخول') {
      head.setValue('آخر دخول');
      try { sh.getRange(1, SEEN_COL - 1).copyFormatToRange(sh, SEEN_COL, SEEN_COL, 1, 1); } catch (e) {}
    }
    sh.getRange(me.row, SEEN_COL).setNumberFormat('@').setValue(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
  } catch (err) { console.error(err); }
}

/* =========================== تعديل يدوي في الجدول =========================== */
function onEdit(e) {
  try {
    bump_();
    const sh = e.range.getSheet(), name = sh.getName();
    if ([T_LOG, T_DEL, T_USERS, T_HELP].indexOf(name) >= 0) return;
    const ls = e.source.getSheetByName(T_LOG);
    if (!ls) return;
    const a1 = e.range.getA1Notation();
    const v = e.range.getNumRows() === 1 && e.range.getNumColumns() === 1 ? String(e.value === undefined ? '(فاضي)' : e.value).slice(0, 200) : 'عدة خانات';
    const id = e.range.getRow() >= 3 ? String(sh.getRange(e.range.getRow(), 1).getValue()) : '';
    ls.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), 'تعديل يدوي في الجدول', '', 'تعديل يدوي', name, id, a1, 'القيمة الجديدة: ' + v, '']);
  } catch (err) {}
}

/* =============================== التجهيز =============================== */
/* شغّلها مرة وحدة من المحرر: تجهّز التبويبات ومجلد الصور، وتطلب الصلاحيات */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  Object.keys(TABS).forEach(c => sheet_(c));
  settingsSheet_();
  logSheet_(T_LOG, LOG_HEAD); logSheet_(T_DEL, DEL_HEAD);
  photosFolder_();
  texts_();
  if (!PropertiesService.getScriptProperties().getProperty('VER')) bump_();
  return 'تمام: الجدول ومجلد الصور جاهزين';
}
