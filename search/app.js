/* 符文戰場 Riftbound カード検索 — 統一規則：沒選＝不限制、選了＝只要這些；同組 OR、跨組 AND */
'use strict';
(function(){
var LANG_KEY = 'rb_lang', THEME_KEY = 'rbsearch_theme', PAGE_SIZE = 60, CMT = '_RBcomment';
var results = [], shown = 0, currentIdx = -1;
function el(id){ return document.getElementById(id); }
function lang(){ return localStorage.getItem(LANG_KEY) == 'en' ? 'en' : 'zh'; }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function norm(s){ return String(s).normalize('NFKC').toUpperCase(); }

/* ===== 標籤 ===== */
var TYPE_ZH = {legend:'傳奇', unit:'單位', spell:'法術', gear:'裝備', rune:'符文', battlefield:'戰場', other:'其他'};
var TYPE_EN = {legend:'Legend', unit:'Unit', spell:'Spell', gear:'Gear', rune:'Rune', battlefield:'Battlefield', other:'Other'};
var SUPER_ZH = {champion:'英雄', signature:'專屬', token:'衍生物', basic:'基本'};
var SUPER_EN = {champion:'Champion', signature:'Signature', token:'Token', basic:'Basic'};
var DOM_ZH = {fury:'狂怒', calm:'止靜', mind:'心智', body:'身軀', chaos:'渾沌', order:'秩序', colorless:'無色', none:'未標示'};
var DOM_EN = {fury:'Fury', calm:'Calm', mind:'Mind', body:'Body', chaos:'Chaos', order:'Order', colorless:'Colorless', none:'Unlisted'};
var DOM_HEX = {fury:'#d8423a', calm:'#3fae5a', mind:'#3f86d1', body:'#e08a2c', chaos:'#8a4fc2', order:'#d4af1f', colorless:'#9e9e9e', none:'#5f6b73'};
var DOMAINS = ['fury','calm','mind','body','chaos','order','colorless','none'];
var TYPE_ORDER = ['legend','unit','spell','gear','rune','battlefield','other'];

/* ===== 卡片欄位 helper ===== */
function superList(c){ return c[SUPER] ? c[SUPER].split('/') : []; }
function hasSuper(c, s){ return superList(c).indexOf(s) != -1; }
function isToken(c){ return hasSuper(c, 'token') || c[TYPE] == 'other'; }
function isChampionUnit(c){ return c[TYPE] == 'unit' && hasSuper(c, 'champion'); }
function isSignature(c){ return hasSuper(c, 'signature'); }
function domainList(c){ return c[DOMAIN] ? c[DOMAIN].split('/') : []; }
function tagList(c){ return c[TAGS] ? c[TAGS].split(',') : []; }
function isLandscape(c){ return c[ORIENT] == 'L'; }
function cName(c){ return lang() == 'en' ? c[EN_NAME] : c[NAME]; }
function cSub(c){ return lang() == 'en' ? c[EN_SUB] : c[SUB]; }
function cText(c){ return lang() == 'en' ? (c[EN_TEXT] || c[TEXT]) : c[TEXT]; }
function cEffect(c){ return lang() == 'en' ? (c[EN_EFFECT] || c[EFFECT]) : c[EFFECT]; }
function cFile(c){ return lang() == 'en' ? (c[EN_SRC] || c[SRC]) : c[SRC]; }
function imgUrl(file, landscape, big, rotate){
	var w = big ? (landscape ? 1039 : 744) : 300;
	var url = IMG_BASE + file + '?accountingTag=RB&fm=webp&q=85&w=' + w;
	if(rotate && landscape) url += '&fit=max&or=90';
	return url;
}
function thumb(c){ return imgUrl(cFile(c), isLandscape(c), false, true); }
function isBanned(c){ return BAN_LIST.indexOf(c[ID]) != -1; }
// 卡池跟著語言：中文＝中文版卡池（ENV_SETS.zh 的系列），EN＝全部系列
function inPool(c){ return lang() == 'en' || c[SETS].split(',').some(function(s){ return ENV_SETS.zh.indexOf(s) != -1; }); }
function poolSize(){ return cardData.filter(inPool).length; }
function isBanned2v2(c){ return BAN_LIST_2V2.indexOf(c[ID]) != -1; }
function costBucket(c){ if(c[ENERGY] === '') return []; var n = parseInt(c[ENERGY], 10); return [n >= 9 ? '9+' : String(n)]; }

/* ===== 每張卡預先算好各條件組的值 ===== */
var CARDS = cardData.map(function(c, i){
	var doms = domainList(c);
	return {
		c: c, idx: i,
		v: {
			type: [c[TYPE]],
			super: superList(c),
			domain: doms.length ? doms : ['none'],
			energy: costBucket(c),
			tag: tagList(c),
			set: c[SETS] ? c[SETS].split(',') : []
		},
		energy: c[ENERGY] !== '' ? +c[ENERGY] : null,
		power: c[POWER] !== '' ? +c[POWER] : null,
		might: c[MIGHT] !== '' ? +c[MIGHT] : null,
		hay: {}
	};
});

/* ===== 條件組定義 ===== */
function ordered(pref, all){ return pref.filter(function(v){ return all.indexOf(v) != -1; }).concat(all.filter(function(v){ return pref.indexOf(v) == -1; })); }
function allValues(key){ var a = []; CARDS.forEach(function(x){ x.v[key].forEach(function(v){ if(a.indexOf(v) == -1) a.push(v); }); }); return a; }
var SET_NAME = {}; PRODUCT_LIST.forEach(function(p){ SET_NAME[p[0]] = p[1]; });
var labelHtmlD = {}; DOMAINS.forEach(function(d){ labelHtmlD[d] = '<i class="color-chip" style="background:' + DOM_HEX[d] + '"></i>' + DOM_ZH[d]; });
function plainLabel(f, v){
	if(f.key == 'type') return TYPE_ZH[v];
	if(f.key == 'super') return SUPER_ZH[v];
	if(f.key == 'domain') return DOM_ZH[v];
	if(f.key == 'usable') return '目前傳奇可用';
	return v;
}
function typesSel(){ return state.sel.type; }
function typeAllows(list){ var s = typesSel(); return !s.length || s.some(function(t){ return list.indexOf(t) != -1; }); }
var TAGS_ALL = allValues('tag').sort(function(a, b){ return a.localeCompare(b, 'en'); });

var FACETS = [
	{key:'type', label:'種類', values:['legend','unit','spell','gear','rune','battlefield','other'], labelOf:function(v){ return TYPE_ZH[v]; }},
	{key:'super', label:'英雄／專屬／衍生物', values:['champion','signature','basic','token'], labelOf:function(v){ return SUPER_ZH[v]; }},
	{key:'domain', label:'流派', values: DOMAINS, domainMode:true, labelHtml: labelHtmlD, modal:'dm'},
	{key:'energy', label:'費用（能量）', values:['0','1','2','3','4','5','6','7','8','9+'], show:function(){ return typeAllows(['unit','spell','gear']); }, ctx:'單位・法術・裝備'},
	{key:'might', label:'戰力', range:true, show:function(){ return typeAllows(['unit']); }, ctx:'單位'},
	{key:'tag', label:'標籤', values: TAGS_ALL, scroll:true, modal:'tm'},
	{key:'usable', label:'目前傳奇', values:['usable'], labelOf:function(){ return '只顯示目前傳奇可用的卡'; }},
	{key:'set', label:'系列', values: ordered(PRODUCT_LIST.map(function(p){ return p[0]; }), allValues('set')), labelOf:function(v){ return esc(v) + (SET_NAME[v] ? ' <small>' + esc(SET_NAME[v]) + '</small>' : ''); }}
];
(function(){
	var f = facet('set'), all = f.values;
	Object.defineProperty(f, 'values', { get: function(){ return lang() == 'en' ? all : all.filter(function(s){ return ENV_SETS.zh.indexOf(s) != -1; }); } });
})();
/* ===== 稀有度（只在搜尋頁）：沒勾＝每張卡只顯示最低版本（同原本）；勾了＝搜尋結果改列出所選稀有度的各個版本（異圖各自一格） ===== */
function variantsOf(c){
	// 異圖（ALT_ARTS）沒有稀有度資料（官網有、但 scraper 沒存），不列入稀有度模式；只看基本卡的稀有度
	return [{rarity: c[RARITY]}];
}
var RARITY_ORDER = ["common", "uncommon", "rare", "epic", "showcase"];
CARDS.forEach(function(x){
	x.vars = variantsOf(x.c).filter(function(r){ return r; });
	if(x.vars.length) x.vars[0].base = true;
	x.v.rarity = [];
	x.vars.forEach(function(r){ if(r.rarity && x.v.rarity.indexOf(r.rarity) == -1) x.v.rarity.push(r.rarity); });
});
(function(){
	var f = {key:'rarity', label:'稀有度', values: ordered(RARITY_ORDER, allValues('rarity')), scroll: allValues('rarity').length > 12, labelOf:function(v){ return esc(v.charAt(0).toUpperCase() + v.slice(1)); }};
	var at = FACETS.map(function(f){ return f.key; }).indexOf("set");
	if(at >= 0) FACETS.splice(at, 0, f); else FACETS.push(f);
})();
function variantRow(c, r){
	var row = c.slice();
	if(r.id) row[ID] = r.id;   // 有獨立卡號的異圖用自己的卡號；沒有的維持原卡號、只換卡圖
	if(r.src != null) row[SRC] = r.src;
	if(typeof RARE !== 'undefined') row[RARE] = r.rarity;
	if(typeof RARITY !== 'undefined') row[RARITY] = r.rarity;
	row.baseId = c[ID];
	return row;
}
function expandRarity(out){
	var sel = state.sel.rarity;
	if(!sel || !sel.length) return out;
	var res = [];
	out.forEach(function(x){
		x.vars.forEach(function(r){
			if(sel.indexOf(r.rarity) == -1) return;
			res.push(r.base ? x : Object.assign({}, x, {c: variantRow(x.c, r), variant: true}));
		});
	});
	return res;
}
var MODE_HINT = {any:'任一：具有任一個所選項目即可。', all:'全部：所選項目都要有，可以多出其他項目。', exact:'完全一致：剛好就是所選項目，不能多也不能少。'};
function facet(key){ return FACETS.filter(function(f){ return f.key == key; })[0]; }
function visible(f){ return !f.show || f.show(); }

/* ===== 狀態（同步到網址） ===== */
var state = {q:'', sel:{}, mode:{domain:'any', tag:'any'}, range:{might:[null,null]}, sort:'id', dir:1};
FACETS.forEach(function(f){ if(!f.range) state.sel[f.key] = []; });

function toURL(){
	var p = new URLSearchParams();
	if(state.q) p.set('q', state.q);
	FACETS.forEach(function(f){
		if(f.range){ var r = state.range[f.key]; if(r[0] != null || r[1] != null) p.set(f.key, (r[0] != null ? r[0] : '') + '~' + (r[1] != null ? r[1] : '')); }
		else if(state.sel[f.key].length) p.set(f.key, state.sel[f.key].join(','));
	});
	FACETS.forEach(function(f){ if(f.modal && state.mode[f.key] != 'any') p.set(f.modal, state.mode[f.key]); });
	if(state.sort != 'id') p.set('sort', state.sort);
	if(state.dir < 0) p.set('dir', 'desc');
	var s = p.toString();
	history.replaceState(history.state, '', location.pathname + (s ? '?' + s : ''));
}
function fromURL(){
	var p = new URLSearchParams(location.search);
	state.q = p.get('q') || '';
	FACETS.forEach(function(f){
		var v = p.get(f.key); if(!v) return;
		if(f.range){ var m = v.split('~'); state.range[f.key] = [m[0] ? +m[0] : null, m[1] ? +m[1] : null]; }
		else state.sel[f.key] = v.split(',').filter(function(x){ return f.values.indexOf(x) != -1; });
	});
	FACETS.forEach(function(f){ if(f.modal){ var mv = p.get(f.modal); state.mode[f.key] = (mv == 'all' || mv == 'exact') ? mv : 'any'; } });
	state.sort = p.get('sort') || 'id';
	state.dir = p.get('dir') == 'desc' ? -1 : 1;
}

/* ===== 傳奇限定（讀目前牌組的傳奇） ===== */
function legendOf(){ return (typeof deck !== 'undefined' && deck.g && deck.g[0]) ? deck.g[0].c : null; }
function usableWithLegend(c){
	var l = legendOf(); if(!l) return true;
	if(isToken(c)) return false;
	if(c[TYPE] == 'legend' || c[TYPE] == 'battlefield') return true;
	var ld = domainList(l).filter(function(d){ return d != 'colorless'; }), champs = tagList(l);
	var doms = domainList(c);
	for(var i = 0; i < doms.length; i++){ if(doms[i] == 'colorless') continue; if(ld.indexOf(doms[i]) == -1) return false; }
	if(isSignature(c) && !tagList(c).some(function(t){ return champs.indexOf(t) != -1; })) return false;
	return true;
}

/* ===== 關鍵字＋語法（類 Scryfall） =====
 * 一般字：空格＝且、-字＝排除、"片語"（中英文都可搜）
 * 欄位：名:/n:  文:/o:  ID:  註:  標籤:/tag:
 * 流派 d：f狂怒 c止靜 m心智 b身軀 x渾沌 o秩序 w無色（也可打 狂怒／fury）
 *   d:f 含狂怒  d=f 剛好狂怒  d<=fm 只用狂怒心智以內  d!=f
 * 數值 e(能量)/cost、m/might(戰力)、p/power(符能)：= : > >= < <=
 * t:單位（種類）  s:OGN（系列）  is:champion signature token basic ban legend
 */
var FIELD_ALIAS = {'名':'name','NAME':'name','N':'name','文':'text','TEXT':'text','O':'text','ID':'id','註':'memo','MEMO':'memo','標籤':'tag','TAG':'tag'};
var DOM_LETTER = {'F':'fury','C':'calm','M':'mind','B':'body','X':'chaos','O':'order','W':'colorless'};
Object.keys(DOM_ZH).forEach(function(k){ DOM_LETTER[norm(DOM_ZH[k])] = k; DOM_LETTER[norm(DOM_EN[k])] = k; });
var KEY_ALIAS = {'D':'domain','DOM':'domain','DOMAIN':'domain','流派':'domain','E':'energy','COST':'energy','ENERGY':'energy','能量':'energy','費用':'energy',
	'M':'might','MIGHT':'might','戰力':'might','P':'power','POW':'power','POWER':'power','符能':'power',
	'T':'type','TYPE':'type','種類':'type','S':'set','SET':'set','系列':'set','IS':'is','HAS':'is'};
function parseDomains(v){
	var s = norm(v), out = [], parts = /[,、]/.test(s) ? s.split(/[,、]/) : (DOM_LETTER[s] ? [s] : (/^[FCMBXOW]+$/.test(s) ? s.split('') : [s]));
	for(var i = 0; i < parts.length; i++){ var d = DOM_LETTER[parts[i]]; if(!d) return null; if(out.indexOf(d) == -1) out.push(d); }
	return out.length ? out : null;
}
function setCompare(op, have, want){
	var hasAll = want.every(function(w){ return have.indexOf(w) != -1; });
	var within = have.length > 0 && have.every(function(h){ return want.indexOf(h) != -1; });
	if(op == ':' || op == '>=') return hasAll;
	if(op == '=') return hasAll && have.length == want.length;
	if(op == '!=') return !(hasAll && have.length == want.length);
	if(op == '<=') return within;
	if(op == '>') return hasAll && have.length > want.length;
	if(op == '<') return within && have.length < want.length;
	return false;
}
function numCompare(op, v, n){
	if(v == null || isNaN(v)) return false;
	if(op == ':' || op == '=') return v == n;
	if(op == '!=') return v != n;
	if(op == '>') return v > n; if(op == '>=') return v >= n;
	if(op == '<') return v < n; if(op == '<=') return v <= n;
	return false;
}
function buildSyntax(key, op, val){
	var k = KEY_ALIAS[norm(key)];
	if(!k) return null;
	if(k == 'domain'){ var ds = parseDomains(val); if(!ds) return null; return function(x){ return setCompare(op, x.v.domain.filter(function(d){ return d != 'none'; }), ds); }; }
	if(k == 'energy' || k == 'might' || k == 'power'){
		var n = +val; if(isNaN(n) || val === '') return null;
		return function(x){ return numCompare(op, x[k], n); };
	}
	if(op != ':' && op != '=') return null;
	var w = norm(val);
	if(k == 'type') return function(x){ return [x.c[TYPE], TYPE_ZH[x.c[TYPE]], TYPE_EN[x.c[TYPE]]].concat(superList(x.c).map(function(s){ return SUPER_ZH[s]; }), superList(x.c)).some(function(s){ return s && norm(s) == w; }); };
	if(k == 'set') return function(x){ return x.v.set.some(function(s){ return norm(s) == w; }) || norm(x.c[ID]).indexOf(w) == 0; };
	if(k == 'is'){
		var IS = {'CHAMPION': function(x){ return hasSuper(x.c, 'champion'); }, 'SIGNATURE': function(x){ return hasSuper(x.c, 'signature'); },
			'TOKEN': function(x){ return isToken(x.c); }, 'BASIC': function(x){ return hasSuper(x.c, 'basic'); },
			'BAN': function(x){ return isBanned(x.c) || isBanned2v2(x.c); }, 'LEGEND': function(x){ return x.c[TYPE] == 'legend'; }};
		IS['英雄'] = IS.CHAMPION; IS['專屬'] = IS.SIGNATURE; IS['衍生物'] = IS.TOKEN; IS['基本'] = IS.BASIC; IS['禁'] = IS.BAN; IS['傳奇'] = IS.LEGEND;
		return IS[w] || null;
	}
	return null;
}
function parseQuery(q){
	var out = [], re = /(-?)(?:"([^"]*)"|(\S+))/g, m;
	while((m = re.exec(q))){
		var neg = m[1] == '-';
		if(m[2] != null){ var ph = norm(m[2]); if(ph) out.push({neg: neg, field: null, word: ph}); continue; }
		var tok = m[3];
		var sm = tok.match(/^([^\s:：=<>!]+)(>=|<=|!=|=|:|：|>|<)(.+)$/);
		if(sm){
			var op = sm[2] == '：' ? ':' : sm[2], val = sm[3].replace(/^"|"$/g, '');
			var test = buildSyntax(sm[1], op, val);
			if(test){ out.push({neg: neg, test: test}); continue; }
			var field = (op == ':') ? FIELD_ALIAS[norm(sm[1])] : null;
			if(field){ out.push({neg: neg, field: field, word: norm(val)}); continue; }
		}
		var word = norm(tok);
		if(word) out.push({neg: neg, field: null, word: word});
	}
	return out;
}
function plain(s){ return String(s || '').replace(/<br>/g, ' '); }
function hay(x, field, comments){
	var c = x.c;
	if(field == 'name') return norm([c[NAME], c[SUB], c[EN_NAME], c[EN_SUB]].join('\u0001'));
	if(field == 'id') return norm(c[ID]);
	if(field == 'memo') return norm(comments[c[ID]] || '');
	if(field == 'text') return x.hay.t || (x.hay.t = norm(plain([c[TEXT], c[EFFECT], c[EN_TEXT], c[EN_EFFECT]].join('\u0001'))));
	if(field == 'tag') return norm(c[TAGS]);
	if(!x.hay.a) x.hay.a = norm(plain([c[ID], c[NAME], c[SUB], c[EN_NAME], c[EN_SUB], c[TEXT], c[EFFECT], c[EN_TEXT], c[EN_EFFECT], c[TAGS],
		TYPE_ZH[c[TYPE]], TYPE_EN[c[TYPE]], superList(c).map(function(s){ return SUPER_ZH[s] + ' ' + SUPER_EN[s]; }).join(' '),
		x.v.domain.map(function(d){ return DOM_ZH[d] + ' ' + DOM_EN[d]; }).join(' ')].join('\u0001')));
	return x.hay.a + '\u0001' + norm(comments[c[ID]] || '');
}
function textPass(x, terms, comments){
	for(var i = 0; i < terms.length; i++){
		var t = terms[i], hit;
		if(t.test) hit = t.test(x);
		else hit = hay(x, t.field, comments).indexOf(t.word) != -1;
		if(hit == t.neg) return false;
	}
	return true;
}

/* ===== 篩選（含各選項的張數） ===== */
function facetPass(f, x){
	if(f.key == 'usable') return !state.sel.usable.length || usableWithLegend(x.c);
	if(f.range){
		var r = state.range[f.key], v = x[f.key];
		if(r[0] == null && r[1] == null) return true;
		if(v == null) return false;
		return (r[0] == null || v >= r[0]) && (r[1] == null || v <= r[1]);
	}
	var sel = state.sel[f.key];
	if(!sel.length) return true;
	var vals = x.v[f.key];
	if(f.modal && state.mode[f.key] == 'all') return sel.every(function(s){ return vals.indexOf(s) != -1; });
	if(f.modal && state.mode[f.key] == 'exact') return vals.length == sel.length && sel.every(function(s){ return vals.indexOf(s) != -1; });
	return sel.some(function(s){ return vals.indexOf(s) != -1; });
}
function isActive(f){
	if(!visible(f)) return false;
	if(f.range){ var r = state.range[f.key]; return r[0] != null || r[1] != null; }
	return state.sel[f.key].length > 0;
}
var counts = {};
function compute(){
	var terms = parseQuery(state.q), comments = {};
	if(terms.length){ for(var k = 0; k < localStorage.length; k++){ var key = localStorage.key(k); if(key && key.slice(-CMT.length) == CMT) comments[key.slice(0, -CMT.length)] = localStorage.getItem(key) || ''; } }
	var act = FACETS.filter(isActive), out = [];
	counts = {}; FACETS.forEach(function(f){ counts[f.key] = {}; });
	function add(f, x){ if(f.range || !x.v[f.key]) return; x.v[f.key].forEach(function(v){ counts[f.key][v] = (counts[f.key][v] || 0) + 1; }); }
	CARDS.forEach(function(x){
		if(!inPool(x.c)) return;
		if(terms.length && !textPass(x, terms, comments)) return;
		var fails = [];
		for(var i = 0; i < act.length && fails.length < 2; i++) if(!facetPass(act[i], x)) fails.push(act[i]);
		if(!fails.length){ out.push(x); FACETS.forEach(function(f){ add(f, x); }); }
		else if(fails.length == 1) add(fails[0], x);
	});
	var s = state.sort, d = state.dir;
	if(s != 'id' || d < 0){
		var key2 = {id:function(x){ return x.idx; }, energy:function(x){ return x.energy; }, might:function(x){ return x.might; }, name:function(x){ return cName(x.c); },
			domain:function(x){ var i = DOMAINS.indexOf(x.v.domain[0]); return i == -1 ? 9 : i; }, type:function(x){ return TYPE_ORDER.indexOf(x.c[TYPE]); }}[s];
		out.sort(function(a, b){
			var va = key2(a), vb = key2(b);
			if(va == null && vb == null) return a.idx - b.idx;
			if(va == null) return 1; if(vb == null) return -1;
			var r = typeof va == 'string' ? va.localeCompare(vb, lang() == 'en' ? 'en' : 'zh') : (va == vb ? 0 : va < vb ? -1 : 1);
			return r ? r * d : a.idx - b.idx;
		});
	}
	return expandRarity(out);
}

/* ===== 畫面 ===== */
function chipHtml(f, v){
	var on = state.sel[f.key].indexOf(v) != -1, n = f.key == 'usable' ? '' : (counts[f.key][v] || 0);
	var label = f.labelHtml && f.labelHtml[v] ? f.labelHtml[v] : f.labelOf ? f.labelOf(v) : esc(v);
	var cls = 'chip' + (f.domainMode ? ' d-' + v : '') + (n === 0 && !on ? ' zero' : '');
	return '<label class="' + cls + '"><input type="checkbox" data-f="' + f.key + '" value="' + esc(v) + '"' + (on ? ' checked' : '') + '><span>' + label + (n === '' ? '' : ' <span class="n">' + n + '</span>') + '</span></label>';
}
function renderFacets(){
	var scrolls = {}; document.querySelectorAll('#facets .chips.scroll').forEach(function(e){ scrolls[e.dataset.f] = e.scrollTop; });
	var html = '<div class="helpbox">每一組：<b>沒選＝不限制</b>，選了＝只要這些。同組任一符合，不同組要同時符合。數字＝符合其他條件、且具有該選項的張數（0 的選項會變淡）。<br>' +
		'<details><summary><b>搜尋框語法</b>（可和下方條件一起用）</summary>' +
		'空格＝且，<code>-字</code>＝排除，<code>"…"</code>＝片語（中英文都可搜）；<code>名:</code> <code>文:</code> <code>ID:</code> <code>註:</code> <code>標籤:</code> 指定欄位<br>' +
		'<b>流派</b> <code>d</code>：f狂怒 c止靜 m心智 b身軀 x渾沌 o秩序 w無色（也可打 <code>d:狂怒</code>）<br>' +
		'　<code>d:f</code> 含狂怒　<code>d=f</code> 剛好狂怒　<code>d=fm</code> 剛好狂怒心智　<code>d<=fm</code> 狂怒心智以內　<code>d!=f</code><br>' +
		'<b>數值</b> <code>e</code>(能量) <code>m</code>(戰力) <code>p</code>(符能)：<code>= > >= < <=</code>，例 <code>e<=2</code> <code>m>=5</code><br>' +
		'<code>t:單位</code> 種類　<code>s:OGN</code> 系列<br>' +
		'<code>is:champion</code> <code>is:signature</code> <code>is:token</code> <code>is:basic</code> <code>is:ban</code>（前面加 <code>-</code> 為否定）</details></div>';
	FACETS.forEach(function(f){
		if(!visible(f)) return;
		var sub = f.ctx ? '<span class="sub">（' + f.ctx + '）</span>' : '';
		var clr = isActive(f) ? '<button data-clear="' + f.key + '">清除</button>' : '';
		html += '<div class="fgroup' + (f.ctx && typesSel().length ? ' ctx' : '') + '"><div class="hd"><h3>' + f.label + sub + '</h3>' + clr + '</div>';
		if(f.range){
			var r = state.range[f.key];
			html += '<div class="range"><input type="number" inputmode="numeric" data-r="' + f.key + '" data-i="0" placeholder="最小" value="' + (r[0] != null ? r[0] : '') + '">〜' +
				'<input type="number" inputmode="numeric" data-r="' + f.key + '" data-i="1" placeholder="最大" value="' + (r[1] != null ? r[1] : '') + '"></div>';
		} else {
			html += '<div class="chips' + (f.scroll ? ' scroll' : '') + '" data-f="' + f.key + '">' + f.values.map(function(v){ return chipHtml(f, v); }).join('') + '</div>';
			if(f.modal){ var md = state.mode[f.key]; html += '<div class="coloropts"><div class="seg small"><span class="seglabel">比對</span><button data-mf="' + f.key + '" data-mode="any" class="' + (md == 'any' ? 'on' : '') + '">任一</button><button data-mf="' + f.key + '" data-mode="all" class="' + (md == 'all' ? 'on' : '') + '">全部</button><button data-mf="' + f.key + '" data-mode="exact" class="' + (md == 'exact' ? 'on' : '') + '">完全一致</button></div></div>' + '<div class="note">' + MODE_HINT[md] + '</div>'; }
		}
		html += '</div>';
	});
	el('facets').innerHTML = html;
	document.querySelectorAll('#facets .chips.scroll').forEach(function(e){ if(scrolls[e.dataset.f]) e.scrollTop = scrolls[e.dataset.f]; });
}
function renderActive(){
	var html = '', n = 0;
	FACETS.forEach(function(f){
		if(!isActive(f)) return;
		var txt;
		if(f.range){ var r = state.range[f.key]; txt = (r[0] != null ? r[0] : '') + '〜' + (r[1] != null ? r[1] : ''); }
		else { var md = f.modal ? state.mode[f.key] : 'any'; txt = state.sel[f.key].map(function(v){ return esc(plainLabel(f, v)); }).join(md == 'any' ? '／' : '＋') + (md == 'exact' ? ' のみ' : ''); }
		html += '<button class="achip" data-rm="' + f.key + '"><i>' + f.label + '</i><b>' + txt + '</b><span class="x">✕</span></button>'; n++;
	});
	if(n > 1) html += '<button class="achip clearall" id="chipClearAll">全部清除</button>';
	el('activeChips').innerHTML = html;
	var b = el('filterBadge'); b.hidden = !n; b.textContent = n;
}
function cardTile(x, i){
	var c = x.c, dn = deckCopies(c), ban = isBanned(c) ? ' banned' : (isBanned2v2(c) ? ' banned2' : '');
	return '<button class="card" data-idx="' + i + '"><div class="imgwrap' + ban + '"><img loading="lazy" decoding="async" src="' + esc(thumb(c)) + '" alt="">' + (dn ? '<span class="inDeck">×' + dn + '</span>' : '') + '</div>' +
		'<div class="cap"><div class="cid">' + esc(c[ID]) + '</div><div class="cname">' + esc(cName(c)) + (cSub(c) ? ' <small>' + esc(cSub(c)) + '</small>' : '') + '</div></div></button>';
}
var RES = [];
function renderMore(){
	if(shown >= results.length) return;
	var end = Math.min(shown + PAGE_SIZE, results.length), html = '';
	for(var i = shown; i < end; i++) html += cardTile(RES[i], i);
	el('grid').insertAdjacentHTML('beforeend', html);
	shown = end;
}
function run(keepScroll){
	RES = compute();
	results = RES.map(function(x){ return x.c; });
	shown = 0;
	el('grid').innerHTML = results.length ? '' : '<div class="empty">沒有符合條件的卡片</div>';
	renderMore();
	el('count').textContent = results.length + ' / ' + poolSize() + ' 張';
	el('count2').textContent = results.length;
	el('sort').value = state.sort; el('dir').textContent = state.dir > 0 ? '↑' : '↓';
	renderActive();
	if(el('filterSheet').classList.contains('open')) renderFacets();
	toURL();
	if(!keepScroll) window.scrollTo(0, 0);
}
var timer = null;
function runLater(){ clearTimeout(timer); timer = setTimeout(run, 200); }

function clearFacet(key){ var f = facet(key); if(f.range) state.range[key] = [null, null]; else state.sel[key] = []; if(f.modal) state.mode[key] = 'any'; }
function clearAll(){ FACETS.forEach(function(f){ clearFacet(f.key); }); }

/* ===== 事件 ===== */
el('facets').addEventListener('change', function(e){
	var t = e.target;
	if(t.dataset.f){
		var s = state.sel[t.dataset.f], i = s.indexOf(t.value);
		if(t.checked && i == -1) s.push(t.value);
		if(!t.checked && i != -1) s.splice(i, 1);
		var f = facet(t.dataset.f); s.sort(function(a, b){ return f.values.indexOf(a) - f.values.indexOf(b); });
		run(true);
	} else if(t.dataset.r){
		state.range[t.dataset.r][+t.dataset.i] = t.value === '' ? null : +t.value;
		run(true);
	}
});
el('facets').addEventListener('click', function(e){
	var m = e.target.closest('[data-mode]'), c = e.target.closest('[data-clear]');
	if(m){ state.mode[m.dataset.mf] = m.dataset.mode; run(true); }
	if(c){ clearFacet(c.dataset.clear); run(true); }
});
el('activeChips').addEventListener('click', function(e){
	var b = e.target.closest('.achip'); if(!b) return;
	if(b.id == 'chipClearAll') clearAll(); else clearFacet(b.dataset.rm);
	run();
});
el('clearAll').addEventListener('click', function(){ clearAll(); run(true); });
el('q').addEventListener('input', function(){ state.q = this.value; el('searchbox').classList.toggle('has', !!this.value); runLater(); });
el('q').addEventListener('keydown', function(e){ if(e.key == 'Enter'){ this.blur(); run(); } });
el('clearText').addEventListener('click', function(){ el('q').value = state.q = ''; el('searchbox').classList.remove('has'); run(); });
el('sort').addEventListener('change', function(){ state.sort = this.value; state.dir = (this.value == 'might') ? -1 : 1; run(); });
el('dir').addEventListener('click', function(){ state.dir = -state.dir; run(); });
el('shareBtn').addEventListener('click', function(){
	var b = this;
	(navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function(){ b.textContent = '✓'; }, function(){ prompt('網址', location.href); }).then(function(){ setTimeout(function(){ b.textContent = '🔗'; }, 1200); });
});
el('filterBtn').addEventListener('click', function(){ renderFacets(); openSheet('filterSheet'); });
new IntersectionObserver(function(en){ if(en[0].isIntersecting) renderMore(); }, {rootMargin: '800px'}).observe(el('sentinel'));

var openStack = [];
function openSheet(id){ var s = el(id); if(!s.classList.contains('open')){ s.classList.add('open'); openStack.push(id); history.pushState({sheet: id}, '', location.href); document.body.style.overflow = 'hidden'; } }
function closeTop(){ var id = openStack.pop(); if(id) el(id).classList.remove('open'); if(!openStack.length) document.body.style.overflow = ''; }
window.addEventListener('popstate', closeTop);
document.querySelectorAll('[data-close]').forEach(function(b){ b.addEventListener('click', function(){ if(openStack.length) history.back(); }); });

function applyLang(){ document.querySelectorAll('#langSeg button').forEach(function(b){ b.classList.toggle('on', b.dataset.lang == lang()); }); }
document.querySelectorAll('#langSeg button').forEach(function(b){ b.addEventListener('click', function(){ localStorage.setItem(LANG_KEY, b.dataset.lang); applyLang(); var sv = facet('set').values; state.sel.set = state.sel.set.filter(function(x){ return sv.indexOf(x) != -1; }); run(true); renderDock(); }); });
function applyTheme(){ var t = localStorage.getItem(THEME_KEY); if(t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
el('themeBtn').addEventListener('click', function(){
	var dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme == 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
	localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); applyTheme();
});

/* ===== 詳情 ===== */
var RUNE_ICON = {
	zh: {fury:'怒', calm:'靜', mind:'心', body:'身', chaos:'混', order:'秩', rainbow:'任'},
	en: {fury:'F', calm:'C', mind:'M', body:'B', chaos:'X', order:'O', rainbow:'A'}
};
function formatText(t){
	var lg = lang();
	return String(t).split('<br>').map(function(line){
		line = line.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
		var s = esc(line);
		s = s.replace(/:rb_energy_(\d+):/g, "<span class='ic ic-energy' title='能量'>$1</span>");
		s = s.replace(/:rb_rune_(\w+?):/g, function(m, d){
			if(d == 'rainbow') return "<span class='ic ic-rune' title='任意符能' style='background:linear-gradient(135deg,#d8423a,#d4af1f,#3fae5a,#3f86d1,#8a4fc2)'>" + RUNE_ICON[lg].rainbow + '</span>';
			return "<span class='ic ic-rune' title='" + (DOM_ZH[d] || d) + "符能' style='background:" + (DOM_HEX[d] || '#777') + "'>" + (RUNE_ICON[lg][d] || '?') + '</span>';
		});
		s = s.replace(/:rb_might:/g, "<span class='ic ic-might' title='戰力'>⚔</span>");
		s = s.replace(/:rb_exhaust:/g, "<span class='ic ic-exhaust' title='橫置'>↷</span>");
		s = s.replace(/(\[[^\[\]]{1,24}\])/g, "<span class='kw'>$1</span>");
		return s;
	}).join('<br>');
}
function infoTable(d){
	var rows = [], lg = lang();
	function r(label, val){ if(val !== '' && val != null) rows.push('<tr><th>' + label + '</th><td>' + val + '</td></tr>'); }
	r('卡號', esc(d[ID]));
	r('卡名', '<b>' + esc(cName(d)) + '</b>' + (cSub(d) ? '<br>' + esc(cSub(d)) : ''));
	var other = lg == 'en' ? d[NAME] + (d[SUB] ? ' - ' + d[SUB] : '') : d[EN_NAME] + (d[EN_SUB] ? ' - ' + d[EN_SUB] : '');
	if(d[EN_NAME] != d[NAME] || d[EN_SUB] != d[SUB]) r(lg == 'en' ? '中文名' : '英文名', esc(other));
	var sup = superList(d).map(function(s){ return SUPER_ZH[s]; });
	r('種類', esc(TYPE_ZH[d[TYPE]] + (sup.length ? '（' + sup.join('・') + '）' : '')));
	var doms = domainList(d);
	r('流派', (doms.length ? doms : ['none']).map(function(x){ return '<i class="color-chip" style="background:' + DOM_HEX[x] + '"></i>' + DOM_ZH[x]; }).join('&ensp;'));
	if(d[TYPE] == 'legend') r('英雄', esc(tagList(d).join(', ')));
	var st = [];
	if(d[ENERGY] !== '') st.push('能量 <b>' + esc(d[ENERGY]) + '</b>');
	if(d[POWER] !== '') st.push('符能 <b>' + esc(d[POWER]) + '</b>');
	if(d[MIGHT] !== '') st.push('戰力 <b>' + esc(d[MIGHT]) + '</b>');
	if(d[MIGHTBONUS] !== '') st.push('戰力加成 <b>' + esc(d[MIGHTBONUS]) + '</b>');
	if(st.length) r('數值', st.join('&emsp;'));
	if(d[TAGS] && d[TYPE] != 'legend') r('標籤', esc(tagList(d).join(', ')));
	if(isBanned(d)) rows.push('<tr class="ban"><th>禁限</th><td>禁止卡（Standard／2v2 Constructed）</td></tr>');
	else if(isBanned2v2(d)) rows.push('<tr class="ban"><th>禁限</th><td>禁止卡（2v2 Constructed）</td></tr>');
	if(cText(d)) rows.push('<tr><td colspan="2">' + formatText(cText(d)) + '</td></tr>');
	if(cEffect(d)) rows.push('<tr><td colspan="2"><b>裝備效果：</b><br>' + formatText(cEffect(d)) + '</td></tr>');
	return '<table class="info">' + rows.join('') + '</table>';
}

/* 異圖：../js/alt_arts.js（ALT_ARTS[基本卡號] = [[異圖卡號, 中文卡圖, 英文卡圖], ...]） */
function altFile(a){ return lang() == 'en' ? (a[2] || a[1]) : a[1]; }
function artsOf(c){
	var list = [{key: c[ID], file: cFile(c)}];
	((typeof ALT_ARTS !== 'undefined' && ALT_ARTS[c[ID]]) || []).forEach(function(a){ list.push({key: a[0], file: altFile(a)}); });
	return list.map(function(a){ return {key: a.key, file: a.file, src: imgUrl(a.file, isLandscape(c), false, true), big: imgUrl(a.file, isLandscape(c), true, false)}; });
}
function showDetail(idx){
	currentIdx = idx;
	var d = results[idx], arts = artsOf(d);
	el('detailTitle').textContent = d[ID];
	var cm = localStorage.getItem(d[ID] + CMT) || '';
	el('detailBody').innerHTML =
		'<div class="navrow"><button class="btn" id="prevCard"' + (idx <= 0 ? ' disabled' : '') + '>‹ 上一張</button>' +
		'<span class="note">' + (idx + 1) + ' / ' + results.length + '</span>' +
		'<button class="btn" id="nextCard"' + (idx >= results.length - 1 ? ' disabled' : '') + '>下一張 ›</button></div>' +
		'<img class="detail-img" id="detailImg" src="' + esc(arts[0].big) + '" alt="' + esc(d[ID]) + '">' +
		altArtBlock(arts) +
		deckRowHtml() +
		infoTable(d) +
		'<div class="comment"><h3>註解（與 deckeditor 共用，可被關鍵字搜尋）</h3><textarea id="comment">' + esc(cm) + '</textarea>' +
		'<button class="btn" id="saveComment">更新</button></div>';
	el('detailBody').scrollTop = 0;
	wireAltArt(arts);
	wireDetailDeck(d);
	el('prevCard').onclick = function(){ if(idx > 0) showDetail(idx - 1); };
	el('nextCard').onclick = function(){ if(idx < results.length - 1) showDetail(idx + 1); };
	el('saveComment').onclick = function(){
		var v = el('comment').value;
		if(v != '') localStorage.setItem(d[ID] + CMT, v); else localStorage.removeItem(d[ID] + CMT);
		this.textContent = '已儲存 ✓'; var b = this; setTimeout(function(){ b.textContent = '更新'; }, 1200);
	};
	openSheet('detailSheet');
}
function altArtBlock(arts){
	if(arts.length <= 1) return '';
	return '<div class="altart"><button class="btn" id="altArtBtn">🖼 看所有異圖（' + arts.length + ' 張）</button>' +
		'<div class="note" id="altArtNow" hidden></div>' +
		'<div class="altart-grid" id="altArtGrid" hidden>' + arts.map(function(a, k){
			return '<button class="altart-item' + (k == 0 ? ' on' : '') + '" data-k="' + k + '">' +
				'<img loading="lazy" src="' + esc(a.src) + '" alt="" onerror="this.style.opacity=.3"><span>' + esc(a.key) + '</span></button>';
		}).join('') + '</div></div>';
}
function wireAltArt(arts){
	var btn = el('altArtBtn'); if(!btn) return;
	var grid = el('altArtGrid'), now = el('altArtNow'), n = arts.length;
	btn.onclick = function(){
		grid.hidden = !grid.hidden;
		btn.textContent = grid.hidden ? '🖼 看所有異圖（' + n + ' 張）' : '收起異圖';
	};
	grid.onclick = function(e){
		var it = e.target.closest('.altart-item'); if(!it) return;
		var a = arts[+it.dataset.k];
		detailArt = +it.dataset.k == 0 ? null : a.key;
		grid.querySelectorAll('.altart-item').forEach(function(x){ x.classList.toggle('on', x === it); });
		el('detailImg').src = a.big;
		el('detailTitle').textContent = a.key;
		now.hidden = +it.dataset.k == 0;
		now.textContent = '上方顯示：' + a.key;
		el('detailBody').scrollTo({top: 0, behavior: 'smooth'});
	};
}

/* ===== 組牌：Riftbound 設定 ===== */
var BYID = {}, ALT_INDEX = {};
cardData.forEach(function(c){ BYID[c[ID].toUpperCase()] = c; });
if(typeof ALT_ARTS !== 'undefined') Object.keys(ALT_ARTS).forEach(function(b){ ALT_ARTS[b].forEach(function(a){ ALT_INDEX[a[0].toUpperCase()] = [b, a]; }); });
var DOM_IDX = ['fury','calm','mind','body','chaos','order','colorless'];
function domainIdx(c){ var d = domainList(c), i = DOM_IDX.indexOf(d[0]); return (i == -1 ? 9 : i) * 10 + (d.length - 1); }
function typeIdx(c){ var i = TYPE_ORDER.indexOf(c[TYPE]); return i == -1 ? 9 : i; }
function costNum(c){ return c[ENERGY] === '' ? 99 : parseInt(c[ENERGY], 10); }
function idKey(c){
	var id = c[ID], s = PRODUCT_LIST.map(function(p){ return p[0]; }).indexOf(id.substr(0, 3)), rest = id.substr(4);
	var grp = /^\d/.test(rest) ? '0' : (rest.charAt(0) == 'R' ? '1' : '2');
	return (s == -1 ? 9 : s) + grp + rest;
}
function cmpId(a, b){ var x = idKey(a), y = idKey(b); return x < y ? -1 : (x > y ? 1 : 0); }
function isChosen(c){ var l = deck.g[0] && deck.g[0].c; return !!l && isChampionUnit(c) && tagList(c).some(function(t){ return tagList(l).indexOf(t) != -1; }); }
var GAME = {
	deckKey: 'rbsearch_deck', ZONES: ['g','b','r','m'], ZHEAD: {g:'legend', b:'battlefield', r:'rune', m:'main'},
	ZLABEL: {g:'傳奇', b:'戰場', r:'符文牌組', m:'主牌組'}, ZMAX: {g:1, b:3, r:12, m:40},
	namesKey: 'RBDeckNameList', codeKey: function(n){ return 'RB_deck_' + n; },
	invalidName: function(n){ return false; },
	zoneOf: function(c){
		if(isToken(c)) return null;
		if(c[TYPE] == 'legend') return 'g';
		if(c[TYPE] == 'battlefield') return 'b';
		if(c[TYPE] == 'rune') return 'r';
		if(c[TYPE] == 'unit' || c[TYPE] == 'spell' || c[TYPE] == 'gear') return 'm';
		return null;
	},
	check: function(c, z){
		if(!inPool(c)) return '中文版卡池未收錄（' + c[SETS] + '），切換 EN 可使用全部系列';
		if(z == 'g') return '';
		if(deck[z].length >= GAME.ZMAX[z]) return GAME.ZLABEL[z] + '已滿（' + GAME.ZMAX[z] + ' 張）';
		var same = deck[z].filter(function(e){ return e.c[ID] == c[ID]; }).length;
		if(z == 'b') return same >= 1 ? '同一張戰場只能放 1 張' : '';
		if(z == 'r') return '';
		var lim = LIMIT_LIST.indexOf(c[ID]) != -1 ? 1 : 3;
		if(same >= lim) return '同名卡最多 ' + lim + ' 張';
		if(isSignature(c) && deck.m.filter(function(e){ return isSignature(e.c); }).length >= 3) return '專屬卡合計最多 3 張';
		return '';
	},
	add: function(c, art, z){
		var e = {c: c, art: art || null};
		if(z == 'g') deck.g = [e]; else deck[z].push(e);
		if(isBanned(c)) setTimeout(function(){ toast('注意：' + cName(c) + ' 是禁止卡（' + BAN_LIST_DATE + ' 禁卡表）'); }, 50);
		else if(isBanned2v2(c)) setTimeout(function(){ toast('注意：' + cName(c) + ' 在 2v2 Constructed 是禁止卡'); }, 50);
	},
	sort: function(z){
		if(z == 'r') deck.r.sort(function(a, b){ return domainIdx(a.c) - domainIdx(b.c) || cmpId(a.c, b.c); });
		else if(z == 'm'){
			var grp = function(c){ return isChosen(c) ? 0 : isChampionUnit(c) ? 1 : 1 + typeIdx(c); };
			deck.m.sort(function(a, b){ return grp(a.c) - grp(b.c) || costNum(a.c) - costNum(b.c) || domainIdx(a.c) - domainIdx(b.c) || cmpId(a.c, b.c); });
		}
	},
	codeId: function(e){ return e.art || e.c[ID]; },
	entrySrc: function(e){
		var f = cFile(e.c);
		if(e.art && ALT_INDEX[e.art.toUpperCase()]) f = altFile(ALT_INDEX[e.art.toUpperCase()][1]);
		return imgUrl(f, isLandscape(e.c), false, true);
	},
	resolve: function(code){
		var up = String(code).toUpperCase();
		if(BYID[up]) return {c: BYID[up], art: null};
		var a = ALT_INDEX[up];
		return a && BYID[a[0].toUpperCase()] ? {c: BYID[a[0].toUpperCase()], art: a[1][0]} : null;
	},
	artsOf: function(c){ return artsOf(c).map(function(a){ return {key: a.key, src: a.src}; }); },
	applyArt: function(e, key){ e.art = key == e.c[ID] ? null : key; },
	same: function(e, c){ return e.c[ID] == c[ID]; },
	base: function(c){ return c; }
};

/* ===== 組牌（與 ../index.html 共用 localStorage 的牌組清單與 Deck Code） ===== */
/* 需要先定義 GAME：ZONES / ZHEAD / ZLABEL / ZMAX / namesKey / codeKey(name) / zoneOf(c) / check(c, z) / add(c, art, z)
 * sort(z) / codeId(e) / entrySrc(e) / resolve(id) / artsOf(c) → [{key, src}] / applyArt(e, key) / same(e, c) / base(c) / invalidName(name) */
var DECK_KEY = GAME.deckKey, ZONES = GAME.ZONES, ZHEAD = GAME.ZHEAD, ZMAX = GAME.ZMAX, ZLABEL = GAME.ZLABEL;
var deck = {name: '', dirty: false};   // 各區 deck[z] = [{c: 卡, art: 異圖或 null}]
ZONES.forEach(function(z){ deck[z] = []; });
function codeId(e){ return GAME.codeId(e); }
function deckCount(){ return ZONES.reduce(function(t, z){ return t + deck[z].length; }, 0); }
function deckCopies(c){ var z = GAME.zoneOf(c); return z ? deck[z].filter(function(e){ return GAME.same(e, c); }).length : 0; }
// 回傳空字串＝成功，否則是失敗原因
function deckAdd(c, art){
	var z = GAME.zoneOf(c);
	if(!z) return '這類卡不能加入牌組';
	var r = GAME.check(c, z); if(r) return r;
	GAME.add(c, art, z); GAME.sort(z); deckChanged(); return '';
}
function deckRemove(c){
	var z = GAME.zoneOf(c); if(!z) return;
	for(var i = deck[z].length - 1; i >= 0; i--) if(GAME.same(deck[z][i], c)){ deck[z].splice(i, 1); deckChanged(); return; }
}
function deckCode(){ return ZONES.map(function(z){ return [ZHEAD[z]].concat(deck[z].map(codeId)).join(','); }).join('\n'); }
function loadCode(code){
	var rows = {};
	String(code || '').replace(/\r/g, '').split('\n').forEach(function(ln){ var p = ln.trim().split(','); rows[p[0]] = p.slice(1); });
	ZONES.forEach(function(z){ deck[z] = (rows[ZHEAD[z]] || []).map(function(id){ return GAME.resolve(id.trim()); }).filter(Boolean); GAME.sort(z); });
}

/* 與 index.html 共用的牌組清單 */
function readNames(){
	var raw = localStorage.getItem(GAME.namesKey); if(!raw) return [];
	try { var j = JSON.parse(raw); if(Array.isArray(j)) return j; } catch(e){}
	return raw.split(',').filter(Boolean);
}
function writeNames(a){ localStorage.setItem(GAME.namesKey, JSON.stringify(a)); }
function persistDeck(){ try { localStorage.setItem(DECK_KEY, JSON.stringify({name: deck.name, dirty: deck.dirty, code: deckCode()})); } catch(e){} }
function toast(msg){
	var t = el('toast'); t.textContent = msg; t.classList.add('show');
	clearTimeout(toast.t); toast.t = setTimeout(function(){ t.classList.remove('show'); }, 1600);
}
function deckChanged(){ deck.dirty = true; persistDeck(); renderDock(); refreshBadges(); refreshDetailDeck(); if(state.sel.usable.length) run(true); }
function refreshBadges(){
	document.querySelectorAll('#grid .card').forEach(function(t){
		var c = results[+t.dataset.idx]; if(!c) return;
		var n = deckCopies(c), b = t.querySelector('.inDeck');
		if(n){ if(!b){ b = document.createElement('span'); b.className = 'inDeck'; t.querySelector('.imgwrap').appendChild(b); } b.textContent = '×' + n; }
		else if(b) b.remove();
	});
}

function renderDock(){
	el('dockName').textContent = (deck.name || '（未命名）') + (deck.dirty ? ' *' : '');
	var outN = ZONES.reduce(function(t, z){ return t + deck[z].filter(function(e){ return !inPool(e.c); }).length; }, 0);
	el('dockCounts').textContent = ZONES.map(function(z){ return deck[z].length + '/' + ZMAX[z]; }).join('　') + (outN ? '　⚠環境外 ' + outN : '');
	if(!el('dockPanel').classList.contains('open')) return;
	var names = readNames();
	el('deckSel').innerHTML = '<option value="">（目前工作中的牌組）</option>' + names.map(function(n){ return '<option value="' + esc(n) + '"' + (n == deck.name ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
	var html = '<div class="note" style="margin:0 0 4px">點上方卡庫的卡＝加入牌組，長按＝看詳細；長按（電腦：右鍵）牌組裡的卡圖可換卡圖</div>';
	ZONES.forEach(function(z){
		var groups = [];
		deck[z].forEach(function(e, i){ var k = codeId(e), g = groups[groups.length - 1]; if(g && g.k == k) g.n++; else groups.push({k: k, e: e, i: i, n: 1}); });
		html += '<div class="dzone"><h4>' + ZLABEL[z] + ' <span>' + deck[z].length + ' / ' + ZMAX[z] + '</span></h4><div class="dgrid">' +
			(groups.length ? groups.map(function(g){
				return '<div class="dcard' + (inPool(g.e.c) ? '' : ' outpool') + '"' + (inPool(g.e.c) ? '' : ' title="中文版卡池未收錄（' + esc(g.e.c[SETS]) + '）"') + '><img loading="lazy" src="' + esc(GAME.entrySrc(g.e)) + '" alt="" data-z="' + z + '" data-i="' + g.i + '" data-key="' + esc(g.k) + '">' +
					(g.n > 1 ? '<span class="inDeck">×' + g.n + '</span>' : '') +
					'<div class="dbtn"><button data-dm="' + z + ':' + g.i + '">−</button><button data-dp="' + z + ':' + g.i + '">＋</button></div></div>';
			}).join('') : '<div class="note">尚無卡片</div>') + '</div></div>';
	});
	el('dockBody').innerHTML = html;
}
function setDockOpen(open){
	el('dockPanel').classList.toggle('open', open);
	el('dockArrow').textContent = open ? '▼' : '▲';
	document.body.classList.toggle('dockOpen', open);
	if(open) renderDock();
}
function entryAt(s){ var p = s.split(':'); return {z: p[0], e: deck[p[0]][+p[1]]}; }
el('dockBar').addEventListener('click', function(){ setDockOpen(!el('dockPanel').classList.contains('open')); });
el('dockBody').addEventListener('click', function(e){
	var m = e.target.closest('[data-dm]'), p = e.target.closest('[data-dp]'), r;
	if(m){ r = entryAt(m.dataset.dm); if(r.e){ deck[r.z].splice(+m.dataset.dm.split(':')[1], 1); deckChanged(); } }
	else if(p){ r = entryAt(p.dataset.dp); if(r.e){ var msg = deckAdd(r.e.c, r.e.art); if(msg) toast(msg); } }
	else if(e.target.tagName == 'IMG'){ r = entryAt(e.target.dataset.z + ':' + e.target.dataset.i); var b = r.e && GAME.base(r.e.c), i = results.indexOf(b); if(b && i != -1) showDetail(i); else if(b) toast('此卡不在目前搜尋結果中'); }
});
function confirmDiscard(){ return !deck.dirty || deckCount() == 0 || confirm('目前牌組有未儲存的變更，要放棄嗎？'); }
function afterLoad(){ persistDeck(); renderDock(); refreshBadges(); refreshDetailDeck(); }
el('deckSel').addEventListener('change', function(){
	var n = this.value;
	if(!n || !confirmDiscard()){ renderDock(); return; }
	loadCode(localStorage.getItem(GAME.codeKey(n)) || ''); deck.name = n; deck.dirty = false; afterLoad();
});
function saveAs(name){
	if(!name){ toast('請輸入牌組名稱'); return; }
	if(GAME.invalidName(name)){ toast('名稱不可用'); return; }
	var names = readNames(), exist = names.indexOf(name) != -1;
	if(exist && name != deck.name && !confirm('已有同名牌組，要覆蓋嗎？')) return;
	localStorage.setItem(GAME.codeKey(name), deckCode());
	if(!exist){ names.push(name); writeNames(names); }
	deck.name = name; deck.dirty = false; persistDeck(); renderDock(); toast('已儲存「' + name + '」（index.html 也看得到）');
}
el('deckSave').addEventListener('click', function(){ if(deck.name) saveAs(deck.name); else { var n = prompt('牌組名稱'); if(n) saveAs(n.trim()); } });
el('deckSaveAs').addEventListener('click', function(){ var n = prompt('另存為（牌組名稱）', deck.name); if(n) saveAs(n.trim()); });
el('deckClear').addEventListener('click', function(){ if(!confirm('清空目前牌組？（不會刪除已儲存的牌組）')) return; ZONES.forEach(function(z){ deck[z] = []; }); deck.name = ''; deck.dirty = false; afterLoad(); });
if(el('deckDelete')) el('deckDelete').addEventListener('click', function(){   // 刪除已儲存的牌組（與 deckeditor 主頁共用）
	var n = el('deckSel').value || deck.name, names = readNames();
	if(!n || names.indexOf(n) == -1){ toast('請先在上方選擇要刪除的已儲存牌組'); return; }
	if(!confirm('刪除已儲存的牌組「' + n + '」？\n（deckeditor 主頁也會一起刪除，無法復原）')) return;
	localStorage.removeItem((typeof GAME !== 'undefined' && GAME.codeKey) ? GAME.codeKey(n) : n);
	writeNames(names.filter(function(x){ return x != n; }));
	if(deck.name == n){ deck.name = ''; deck.dirty = ZONES.some(function(z){ return deck[z].length; }); persistDeck(); }
	renderDock(); toast('已刪除「' + n + '」');
});
el('deckCopy').addEventListener('click', function(){ el('codeText').value = deckCode(); el('codeCopy').textContent = '複製'; openSheet('codeSheet'); });
el('codeCopy').addEventListener('click', function(){
	var t = el('codeText'), b = this; t.select();
	(navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(function(){ b.textContent = '已複製 ✓'; }, function(){ try { document.execCommand('copy'); b.textContent = '已複製 ✓'; } catch(e){ toast('請手動複製'); } });
});
el('deckImport').addEventListener('click', function(){
	var code = prompt('貼上 Deck Code'); if(!code) return;
	if(!confirmDiscard()) return;
	loadCode(code.replace(/\\n/g, '\n')); deck.name = ''; deck.dirty = true; afterLoad();
});
(function restoreDeck(){
	try { var s = JSON.parse(localStorage.getItem(DECK_KEY) || 'null'); if(s){ loadCode(s.code); deck.name = s.name || ''; deck.dirty = !!s.dirty; } } catch(e){}
	renderDock();
})();

/* 長按（或右鍵）牌組裡的卡 → 換卡圖 */
var artPick = null;
function openArtPick(c, key){
	var arts = GAME.artsOf(c);
	if(arts.length <= 1){ toast('這張卡沒有其他卡圖'); return; }
	artPick = {c: c, key: key};
	el('artPickTitle').textContent = c[NAME];
	var n = ZONES.reduce(function(t, z){ return t + deck[z].filter(function(e){ return codeId(e) == key; }).length; }, 0);
	el('artPickAll').parentNode.hidden = n < 2;
	el('artPickAll').checked = false;
	el('artPickGrid').innerHTML = arts.map(function(a){
		return '<button class="altart-item' + (a.key == key ? ' on' : '') + '" data-key="' + esc(a.key) + '"><img loading="lazy" src="' + esc(a.src) + '" alt="" onerror="this.style.opacity=.3"><span>' + esc(a.key) + '</span></button>';
	}).join('');
	openSheet('artSheet');
}
el('artPickGrid').addEventListener('click', function(e){
	var it = e.target.closest('.altart-item'); if(!it || !artPick) return;
	var key = artPick.key, all = el('artPickAll').checked, done = 0;
	ZONES.forEach(function(z){
		deck[z].forEach(function(en){
			if(codeId(en) != key) return;
			if(done && !all) return;
			GAME.applyArt(en, it.dataset.key); done++;
		});
	});
	if(done){ ZONES.forEach(GAME.sort); deckChanged(); }
	if(openStack.length) history.back();
	toast('已更換卡圖' + (done > 1 ? '（' + done + ' 張）' : ''));
});
(function(){
	var timer = null, fired = false;
	function clear(){ clearTimeout(timer); timer = null; }
	el('dockBody').addEventListener('pointerdown', function(e){
		var img = e.target.closest('.dcard img'); if(!img || e.button === 2) return;
		fired = false; clear();
		timer = setTimeout(function(){ fired = true; var r = entryAt(img.dataset.z + ':' + img.dataset.i); if(r.e) openArtPick(r.e.c, img.dataset.key); }, 1000);
	});
	['pointerup','pointerleave','pointercancel','pointermove'].forEach(function(ev){ el('dockBody').addEventListener(ev, clear); });
	el('dockBody').addEventListener('contextmenu', function(e){
		var img = e.target.closest('.dcard img'); if(!img) return;
		e.preventDefault(); clear(); fired = true; var r = entryAt(img.dataset.z + ':' + img.dataset.i); if(r.e) openArtPick(r.e.c, img.dataset.key);
	});
	el('dockBody').addEventListener('click', function(e){ if(fired && e.target.closest('.dcard img')){ e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true);
})();

/* 卡庫：牌組列收起＝點卡看詳細；展開＝點卡加入牌組、長按看詳細 */
(function(){
	var timer = null, fired = false;
	function dockOpen(){ return el('dockPanel').classList.contains('open'); }
	function clear(){ clearTimeout(timer); timer = null; }
	el('grid').addEventListener('pointerdown', function(e){
		var t = e.target.closest('.card'); if(!t || !dockOpen() || e.button === 2) return;
		fired = false; clear();
		timer = setTimeout(function(){ fired = true; showDetail(+t.dataset.idx); }, 1000);
	});
	['pointerup','pointerleave','pointercancel','pointermove'].forEach(function(ev){ el('grid').addEventListener(ev, clear); });
	el('grid').addEventListener('contextmenu', function(e){ if(dockOpen() && e.target.closest('.card')) e.preventDefault(); });
	el('grid').addEventListener('click', function(e){
		var t = e.target.closest('.card'); if(!t) return;
		if(fired){ fired = false; return; }
		if(dockOpen()){ var r = deckAdd(results[+t.dataset.idx], null); if(r) toast(r); return; }
		showDetail(+t.dataset.idx);
	});
})();

/* 詳情頁的加入／移除 */
var detailArt = null, detailCard = null;
function deckRowHtml(){ return '<div class="deckrow"><button class="btn" id="dkMinus">－</button><span id="dkInfo"></span><button class="btn primary" id="dkPlus">＋ 加入牌組</button></div>'; }
function refreshDetailDeck(){
	if(!detailCard || !el('dkInfo')) return;
	var z = GAME.zoneOf(detailCard);
	el('dkInfo').textContent = z ? '牌組內 ' + deckCopies(detailCard) + ' 張（' + ZLABEL[z] + ' ' + deck[z].length + '/' + ZMAX[z] + '）' : '此類卡不能加入牌組';
}
function wireDetailDeck(d){
	detailCard = d; detailArt = null;
	if(!el('dkPlus')) return;
	el('dkPlus').onclick = function(){ var r = deckAdd(d, detailArt); if(r) toast(r); };
	el('dkMinus').onclick = function(){ deckRemove(d); };
	refreshDetailDeck();
}


/* ===== 安裝 App / service worker ===== */
var deferredPrompt = null;
// 安裝 App：瀏覽器支援時直接跳出安裝視窗；不支援（iPhone Safari 等）或已被關過時，顯示手動安裝步驟
(function(){
  var btn = el('installBtn'); if(!btn) return;
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  if(standalone){ btn.hidden = true; return; }
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('appinstalled', function(){ deferredPrompt = null; btn.hidden = true; });
  btn.addEventListener('click', function(){
    if(deferredPrompt){
      var p = deferredPrompt; deferredPrompt = null; p.prompt();
      if(p.userChoice) p.userChoice.then(function(r){ if(r && r.outcome == 'accepted') btn.hidden = true; });
      return;
    }
    showInstallHelp();
  });
  function showInstallHelp(){
    var ua = navigator.userAgent;
    var ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var android = /Android/.test(ua);
    var steps, note = '';
    if(ios){
      steps = ['用 Safari 開啟這一頁', '點下方工具列的「分享」按鈕（方框加向上箭頭）', '往下找到「加入主畫面」，再點「新增」'];
      note = 'iOS 16.4 以上的 Chrome／Edge 也可從分享選單加入主畫面。';
    } else if(android){
      steps = ['用 Chrome 開啟這一頁', '點右上角的「⋮」選單', '選「安裝應用程式」或「加到主畫面」，再點「安裝」'];
      note = '若選單裡沒有這個選項，可能已經安裝過了，請到手機主畫面或應用程式列表找。';
    } else {
      steps = ['用 Chrome 或 Edge 開啟這一頁', '點網址列右側的「安裝」圖示', '或從右上角選單選「投放、儲存及分享」→「安裝網頁應用程式」（Edge：「應用程式」→「安裝此網站為應用程式」）'];
      note = 'macOS Safari 可用選單「檔案」→「加入 Dock」。';
    }
    var box = el('installHelp');
    if(!box){
      box = document.createElement('div'); box.id = 'installHelp';
      box.addEventListener('click', function(e){ if(e.target === box || e.target.className == 'close') box.hidden = true; });
      document.body.appendChild(box);
    }
    box.innerHTML = '<div class="box" role="dialog" aria-label="安裝 App"><h3>安裝 App</h3><ol>' +
      steps.map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      (note ? '<p>' + note + '</p>' : '') + '<button class="close" type="button">知道了</button></div>';
    box.hidden = false;
  }
})();
if('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js'); });
window.__proto = {state: state, compute: compute, run: run, parseQuery: parseQuery, deck: deck, deckAdd: deckAdd, deckRemove: deckRemove, deckCode: deckCode, loadCode: loadCode, saveAs: saveAs, readNames: readNames};
fromURL(); el('q').value = state.q; el('searchbox').classList.toggle('has', !!state.q);
applyTheme(); applyLang(); run();
})();

/* ===== 卡片詳細：左右滑切換上一張／下一張（手機） ===== */
(function(){
	var body = document.getElementById('detailBody'); if(!body) return;
	var sx = 0, sy = 0, st = 0, track = false;
	function scrollsSideways(node){   // 從手指位置往上找：有可以左右捲動的區塊（例如異圖列）就交給它，不切換卡片
		for(; node && node !== body; node = node.parentElement){
			if(node.scrollWidth > node.clientWidth + 1){ var ox = getComputedStyle(node).overflowX; if(ox == 'auto' || ox == 'scroll') return true; }
		}
		return false;
	}
	body.addEventListener('touchstart', function(e){
		track = e.touches.length == 1 && !e.target.closest('input, textarea, select') && !scrollsSideways(e.target);
		if(!track) return;
		sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
	}, {passive: true});
	body.addEventListener('touchmove', function(e){ if(track && e.touches.length > 1) track = false; }, {passive: true});
	body.addEventListener('touchend', function(e){
		if(!track) return; track = false;
		var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
		if(Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - st > 800) return;   // 要夠長、夠水平、夠快
		var b = document.getElementById(dx < 0 ? 'nextCard' : 'prevCard');   // 往左滑＝下一張、往右滑＝上一張
		if(b && !b.disabled) b.click();
	}, {passive: true});
})();

/* ===== 卡圖讀取失敗自動重試（手機快速捲動時，官網圖片偶爾會載入失敗） =====
 * 只處理搜尋結果的卡圖與詳細頁大圖：失敗後隔 1.5／4／8 秒重試；仍失敗就等它下次捲回畫面時再試。 */
(function(){
	var DELAYS = [1500, 4000, 8000];
	function target(img){ return img && img.tagName === 'IMG' && img.closest && (img.closest('#grid') || img.id === 'detailImg'); }
	function withRetry(url, n){
		if(/^data:/.test(url)) return url;
		var base = url.replace(/([?&])_r=\d+(&|$)/, function(m, a, b){ return b ? a : ''; });
		return base + (base.indexOf('?') == -1 ? '?' : '&') + '_r=' + n;
	}
	var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function(en){
		en.forEach(function(e){
			if(!e.isIntersecting) return;
			io.unobserve(e.target);
			var img = e.target; img._retryN = 0;
			img.setAttribute('src', withRetry(img._retryOrig || img.getAttribute('src'), Date.now() % 100000));
		});
	}, {rootMargin: '200px'}) : null;
	document.addEventListener('error', function(e){
		var img = e.target;
		if(!target(img)) return;
		var failed = img.getAttribute('src') || '';
		if(!failed) return;   // 取消讀取（src 被拿掉）不算失敗
		setTimeout(function(){
			if(!img.isConnected || (img.getAttribute('src') || '') !== failed) return;   // 已換成別的圖（例如縮圖改原圖、切換到下一張）就不管
			var n = img._retryN || 0;
			if(!img._retryOrig) img._retryOrig = failed;
			if(n < DELAYS.length){
				img._retryN = n + 1;
				setTimeout(function(){
					if(img.isConnected && (img.getAttribute('src') || '') === failed) img.setAttribute('src', withRetry(img._retryOrig, n + 1));
				}, DELAYS[n]);
			} else if(io){ io.observe(img); }
		}, 0);
	}, true);
	document.addEventListener('load', function(e){ var img = e.target; if(target(img)){ img._retryN = 0; img._retryOrig = null; } }, true);
})();

/* ===== 卡圖依捲動位置優先讀取 =====
 * 搜尋結果的卡圖先不給 src，進入畫面（上下各預留 300px）才開始讀；
 * 快速捲過、還沒讀完就離開畫面的卡圖會取消讀取，讓頻寬留給目前看得到的卡。 */
(function(){
	var grid = document.getElementById('grid');
	if(!grid || !('IntersectionObserver' in window) || !('MutationObserver' in window)) return;
	var io = new IntersectionObserver(function(entries){
		entries.forEach(function(e){
			var img = e.target, want = img.getAttribute('data-src');
			if(e.isIntersecting){
				if(want){ img.setAttribute('src', want); img.removeAttribute('data-src'); }
			} else if(!img.complete && img.getAttribute('src')){   // 還沒讀完就捲走：取消，回到畫面時再讀
				img.setAttribute('data-src', img.getAttribute('src'));
				img.removeAttribute('src');
			}
		});
	}, {rootMargin: '300px 0px'});
	function adopt(img){
		if(img.__vis) return; img.__vis = true;
		var s = img.getAttribute('src');
		if(s){ img.setAttribute('data-src', s); img.removeAttribute('src'); }
		io.observe(img);
	}
	function scan(node){
		if(node.nodeType != 1) return;
		if(node.tagName == 'IMG') adopt(node);
		else node.querySelectorAll('img').forEach(adopt);
	}
	scan(grid);
	new MutationObserver(function(ms){
		ms.forEach(function(m){
			m.addedNodes.forEach(scan);
			m.removedNodes.forEach(function(n){ if(n.nodeType == 1) (n.tagName == 'IMG' ? [n] : n.querySelectorAll('img')).forEach(function(i){ io.unobserve(i); }); });
		});
	}).observe(grid, {childList: true, subtree: true});
})();
