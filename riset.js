/* ============================================================================
   MODUL RISET LAPANGAN untuk E-Theses  (riset.js)
   Dipasang SETELAH skrip utama di index.html. Memakai S, api, render, ACT, CHG, esc, $, toast,
   guard, busy, unbusy, openModal, closeModal, toB64, download, store dari aplikasi.
   Menambah satu tampilan: S.view === 'riset'.
   ========================================================================== */
(function () {
  'use strict';
  var RS = window.RS = { has: undefined, proyek: null, pid: null, tab: 'home', cur: null, rec: null, hold: {}, offline: false,
                         admin: null, aview: 'list', ov: null };
  var MAXREC = 600; // detik

  /* ---------- util ---------- */
  function h(s) { return esc(s == null ? '' : s); }
  function jget(k, d) { try { var v = store.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { store.set(k, JSON.stringify(v)); } catch (e) {} }
  function isNet(e) { return e && /Tidak dapat menghubungi/.test(e.message || ''); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function qlist(m) { var l = []; m.bagian.forEach(function (b) { b.pertanyaan.forEach(function (q) { l.push(q); }); }); return l; }
  function proj() { return (RS.proyek || []).filter(function (p) { return p.id === RS.pid; })[0] || (RS.proyek || [])[0] || null; }
  function fmtDur(s) { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function fmtTgl(t) { if (!t) return ''; var p = String(t).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : t; }
  function dirty() { return jget('rs_dirty', {}); }
  function setDirty(pid, qid, val) { var m = dirty(); m[pid + '|' + qid] = val; jset('rs_dirty', m); }
  function clearDirty(key, val) { var m = dirty(); if (JSON.stringify(m[key]) === JSON.stringify(val)) { delete m[key]; jset('rs_dirty', m); } }
  function nDirty() { return Object.keys(dirty()).length; }
  function gkey() { return store.get('rs_gkey') || ''; }
  function sttOn() { return !!gkey(); }

  var CSS = '.rs-tabs{display:flex;gap:6px;overflow-x:auto;margin:12px 0}.rs-tabs button{flex:none;border:1px solid var(--line);background:var(--card);border-radius:999px;padding:8px 14px;font:600 .875rem var(--font);color:var(--muted);cursor:pointer}' +
    '.rs-tabs button.on{background:var(--navy);color:#fff;border-color:var(--navy)}' +
    '.rs-q{padding:14px 0;border-top:1px solid var(--line)}.rs-q:first-of-type{border-top:0}.rs-q h4{margin:0 0 6px;font-size:1.05rem;line-height:1.4}' +
    '.rs-q textarea{min-height:130px;font-size:1rem}.rs-chips{display:flex;flex-wrap:wrap;gap:8px}' +
    '.rs-chip{border:1.5px solid var(--line);background:var(--card);border-radius:999px;padding:10px 16px;font:600 .9rem var(--font);cursor:pointer;min-height:44px}' +
    '.rs-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}' +
    '.rs-rec{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.rs-rec .btn{min-height:44px}' +
    '.rs-recing{background:#fdecea;border:1px solid #f3b4ad;border-radius:12px;padding:10px 12px;display:flex;align-items:center;gap:10px;font-weight:600;color:var(--red)}' +
    '.rs-dot{width:10px;height:10px;border-radius:50%;background:var(--red);animation:rsb 1s infinite}@keyframes rsb{50%{opacity:.2}}' +
    '.rs-clip{background:var(--fill);border-radius:10px;padding:8px 10px;margin-top:6px;font-size:.875rem}.rs-clip audio{width:100%;margin-top:6px}' +
    '.rs-bar{height:8px;border-radius:6px;background:var(--fill);overflow:hidden}.rs-bar i{display:block;height:100%;background:var(--green)}' +
    '.rs-bar.zero{outline:1px dashed var(--amber)}.rs-trk{display:grid;grid-template-columns:minmax(0,1.4fr) 36px minmax(0,1fr);gap:6px 10px;align-items:center;font-size:.875rem}' +
    '.rs-st{position:sticky;top:0;z-index:5;background:var(--glass);backdrop-filter:blur(8px);padding:8px 0;font-size:.8125rem;color:var(--muted);display:flex;justify-content:space-between;gap:10px}' +
    '.rs-guide p{margin:6px 0}.rs-x{font-size:.8125rem;color:var(--muted)}.rs-memo{border-left:3px solid var(--gold);padding:6px 12px;margin:10px 0;background:var(--card);border-radius:0 10px 10px 0;white-space:pre-wrap}' +
    '.rs-bn{background:var(--gold-l);border:1px solid #ecd9a6;color:var(--gold-ink);border-radius:12px;padding:10px 14px;margin:10px 0;font-size:.9rem}' +
    '.rs-mono{width:100%;min-height:340px;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace}' +
    '.rs-tbl{width:100%;border-collapse:collapse;font-size:.8125rem}.rs-tbl td,.rs-tbl th{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left}';
  (function () { var st = document.createElement('style'); st.id = 'rs-css'; st.textContent = CSS; document.head.appendChild(st); })();

  /* ---------- kait ke aplikasi ---------- */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M7 20V9m5 11V4m5 16v-7"/></svg>';
  RS.navItem = function () {
    if (!S.me) return '';
    if (S.me.role === 'student' && RS.has === undefined) { RS.has = null; probe(); }
    return (S.me.role === 'admin' || RS.has) ? nav('riset', 'Riset') : '';
  };
  RS.tabbar = function (it) {
    if (S.me && (S.me.role === 'admin' || RS.has)) { it = it.slice(); it.splice(1, 0, ['riset', 'Riset', ICON]); }
    return it;
  };
  async function probe() {
    try { var r = await api('risetProbe'); RS.has = !!r.has; } catch (e) { RS.has = false; if (e && e.code === 'AUTH') return; }
    if (RS.has) { if (S.view !== 'boot') render(); }
  }
  RS.enter = async function () {
    S.view = 'riset'; RS.cur = null; RS.aview = 'list'; render();
    await guard(async function () { if (S.me.role === 'admin') await adminLoad(); else await stuLoad(); render(); }, 'Memuat data riset…');
  };
  var oldGo = ACT.go;
  ACT.go = function (t, e) { if (t.dataset.v === 'riset') return RS.enter(); return oldGo(t, e); };
  var oldClear = window.clearAuth;
  window.clearAuth = function () { RS.has = undefined; RS.proyek = null; RS.cur = null; RS.admin = null; RS.ov = null; RS.pid = null; RS.tab = 'home'; stopRec(true); store.del('rs_gkey'); return oldClear.apply(this, arguments); };

  RS.view = function () {
    if (!S.me) return '';
    return S.me.role === 'admin' ? adminView() : stuView();
  };

  /* ---------- mahasiswa: data ---------- */
  async function stuLoad() {
    try {
      var d = await api('risetMine'); RS.proyek = d.proyek; RS.offline = false;
      jset('rs_mine', d);
    } catch (e) {
      if (e.code === 'AUTH' || !isNet(e)) throw e;
      var c = jget('rs_mine', null); if (!c) throw e;
      RS.proyek = c.proyek; RS.offline = true;
    }
    if (!RS.pid || !RS.proyek.some(function (p) { return p.id === RS.pid; })) RS.pid = RS.proyek[0] ? RS.proyek[0].id : null;
    flush();
  }
  async function flush() {
    var m = dirty(), keys = Object.keys(m);
    for (var i = 0; i < keys.length; i++) {
      var pq = keys[i].split('|');
      try { await api('risetAnsSave', { pid: pq[0], qid: pq[1], teks: m[keys[i]] }); clearDirty(keys[i], m[keys[i]]); }
      catch (e) { if (isNet(e)) return; if (e.code === 'AUTH') return; clearDirty(keys[i], m[keys[i]]); }
    }
    var st = $('#rs-st'); if (st && !nDirty()) st.firstChild.textContent = 'Semua tersimpan.';
  }
  window.addEventListener('online', function () { if (S.view === 'riset' && S.me && S.me.role === 'student') flush(); });

  /* ---------- mahasiswa: tampilan ---------- */
  function stuView() {
    if (RS.cur) return interviewView();
    var p = proj();
    if (!RS.proyek) return '<div class="card"><p class="muted">Memuat…</p></div>';
    if (!p) return '<div class="card mk"><div class="big">🧭</div><h2>Belum ada proyek riset</h2><p class="muted">Dosen belum menugaskan proyek riset kepada Anda.</p></div>';
    var sel = RS.proyek.length > 1 ? '<label class="f">Proyek<select class="inp" data-chg="rs_pick">' + RS.proyek.map(function (x) { return '<option value="' + h(x.id) + '"' + (x.id === p.id ? ' selected' : '') + '>' + h(x.nama) + '</option>'; }).join('') + '</select></label>' : '';
    var tabs = [['home', 'Beranda'], ['part', 'Wawancara'], ['guide', 'Panduan'], ['memo', 'Catatan'], ['exp', 'Ekspor']];
    var body = RS.tab === 'part' ? partTab(p) : RS.tab === 'guide' ? guideTab(p) : RS.tab === 'memo' ? memoTab(p) : RS.tab === 'exp' ? expTab(p) : homeTab(p);
    return '<div class="card"><small class="muted">' + h(p.program) + '</small><h2 style="margin:2px 0 4px">' + h(p.nama) + '</h2>' +
      (RS.offline ? '<div class="rs-bn">Anda sedang offline. Data terakhir ditampilkan. Jawaban yang diisi tersimpan di HP dan dikirim saat sinyal kembali.</div>' : '') + sel + '</div>' +
      '<div class="rs-tabs">' + tabs.map(function (t) { return '<button class="' + (RS.tab === t[0] ? 'on' : '') + '" data-act="rs_tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' + body;
  }
  function counts(p) {
    var real = p.part.filter(function (x) { return x.status !== 'uji'; });
    return { selesai: real.filter(function (x) { return x.status === 'selesai'; }).length, jalan: real.filter(function (x) { return x.status === 'berjalan'; }).length, uji: p.part.length - real.length, real: real };
  }
  function homeTab(p) {
    var c = counts(p), tg = p.modul.target || '';
    return '<div class="strip" style="grid-template-columns:repeat(3,1fr)"><div><small>Wawancara selesai</small><b>' + c.selesai + '</b><em>' + (tg ? 'target ' + h(tg) : '') + '</em></div>' +
      '<div><small>Sedang berjalan</small><b>' + c.jalan + '</b><em>belum ditandai selesai</em></div><div><small>Catatan</small><b>' + p.memo.length + '</b><em>memo dan lapangan</em></div></div>' +
      '<div class="card"><button class="btn primary block" data-act="rs_new" style="min-height:52px;font-size:1.05rem">+ Mulai wawancara baru</button>' +
      '<p class="rs-x" style="margin:8px 0 0">Sebelum mulai, Anda akan diminta memastikan partisipan memenuhi syarat dan bersedia direkam.</p></div>' +
      '<div class="card"><h3 style="margin-top:0">Keragaman partisipan</h3>' + tracker(p.modul, c.real) + '</div>' + recent(p, c) + keyCard();
  }
  function keyCard() {
    var on = sttOn();
    return '<div class="card"><h3 style="margin-top:0">Rekam suara jadi tulisan (opsional)</h3>' +
      (on ? '<p><span class="tag g">Aktif</span> Kunci Gemini tersimpan di HP/peramban ini saja (berakhir …' + h(gkey().slice(-4)) + ').</p><button class="btn sm ghost" data-act="rs_key_del">Hapus kunci dari perangkat ini</button>'
          : '<p class="muted">Tanpa kunci, rekaman tetap tersimpan, tetapi Anda yang mengetik transkripnya (atau pakai Dikte langsung). Untuk transkrip otomatis, buat kunci Gemini milik Anda sendiri:</p>' +
            '<ol class="rs-x"><li>Buka aistudio.google.com/apikey dan masuk dengan akun Google Anda.</li><li>Klik <b>Create API key</b>, salin kuncinya.</li><li>Tempel di bawah.</li></ol>' +
            '<label class="f">Kunci Gemini API<input class="inp" id="rs-gk" type="password" autocomplete="off" placeholder="AIza…"></label><button class="btn sm primary" data-act="rs_key_save">Simpan dan uji kunci</button>') +
      '<div class="rs-bn" style="margin-top:12px">Penting: pada kunci gratis, Google dapat memakai isi rekaman untuk memperbaiki produknya. Rekaman wawancara berisi suara partisipan, jadi pastikan naskah persetujuan menyebut hal ini, atau gunakan akun dengan penagihan aktif. Kunci Anda rahasia: jangan dibagikan.</div></div>';
  }
  function recent(p, c) {
    if (!p.part.length) return '';
    var l = p.part.slice().reverse().slice(0, 4);
    return '<div class="card"><h3 style="margin-top:0">Terakhir dikerjakan</h3>' + l.map(function (x) { return partRow(p, x); }).join('') + '</div>';
  }
  function tracker(modul, parts) {
    var qs = qlist(modul).filter(function (q) { return q.sampel; });
    if (!qs.length) return '<p class="muted">Modul ini belum menandai pertanyaan untuk pelacak keragaman.</p>';
    if (!parts.length) return '<p class="muted">Belum ada partisipan. Pelacak terisi otomatis setelah profil partisipan dijawab.</p>';
    var out = '<p class="rs-x" style="margin-top:0">Garis putus-putus oranye = belum ada partisipan di kelompok itu. Arahkan wawancara berikutnya ke sana.</p>';
    qs.forEach(function (q) {
      var cnt = {}; q.opsi.forEach(function (o) { cnt[o] = 0; });
      parts.forEach(function (x) { var v = x.profil && x.profil[q.id]; if (!v) return; String(v).split(' | ').forEach(function (a) { if (a in cnt) cnt[a]++; }); });
      var mx = Math.max.apply(null, Object.keys(cnt).map(function (k) { return cnt[k]; }).concat([1]));
      out += '<h4 style="margin:14px 0 6px">' + h(q.judulRekap || q.q) + '</h4><div class="rs-trk">' + q.opsi.map(function (o) {
        return '<span>' + h(o) + '</span><b>' + cnt[o] + '</b><div class="rs-bar' + (cnt[o] ? '' : ' zero') + '"><i style="width:' + Math.round(cnt[o] / mx * 100) + '%"></i></div>';
      }).join('') + '</div>';
    });
    return out;
  }
  function partRow(p, x) {
    var total = qlist(p.modul).length, tag = x.status === 'selesai' ? '<span class="tag g">Selesai</span>' : x.status === 'uji' ? '<span class="tag y">Latihan</span>' : '<span class="tag a">Berjalan</span>';
    return '<div class="row" style="justify-content:space-between;padding:10px 0;border-top:1px solid var(--line);gap:10px"><div style="min-width:0"><b>' + h(x.kode) + '</b> ' + tag +
      '<div class="rs-x">' + fmtTgl(x.tanggal) + (x.lokasi ? ' · ' + h(x.lokasi) : '') + ' · terisi ' + x.nJawab + '/' + total + '</div></div>' +
      '<button class="btn sm" data-act="rs_open" data-id="' + h(x.id) + '">Buka</button></div>';
  }
  function partTab(p) {
    return '<div class="card"><button class="btn primary block" data-act="rs_new">+ Mulai wawancara baru</button></div><div class="card">' +
      (p.part.length ? p.part.slice().reverse().map(function (x) { return partRow(p, x); }).join('') : '<p class="muted">Belum ada wawancara.</p>') + '</div>';
  }
  function guideTab(p) {
    var m = p.modul, out = '<div class="card rs-guide">';
    if (m.pembuka) out += '<h3 style="margin-top:0">Pembuka</h3><p>' + h(m.pembuka) + '</p>';
    if (m.saring.length) out += '<h3>Pertanyaan saring</h3><p class="rs-x">Semua harus dijawab "ya" sebelum wawancara dimulai.</p><ol>' + m.saring.map(function (s) { return '<li>' + h(s) + '</li>'; }).join('') + '</ol>';
    if (m.persetujuan) out += '<h3>Naskah persetujuan (dibaca keras-keras)</h3><div class="mdbox" style="white-space:pre-wrap">' + h(m.persetujuan) + '</div>';
    if (m.pancing.length) out += '<h3>Kalimat pancingan umum</h3><div class="rs-chips">' + m.pancing.map(function (s) { return '<span class="tag b">' + h(s) + '</span>'; }).join('') + '</div>';
    out += '</div>';
    m.bagian.forEach(function (b) {
      out += '<div class="card rs-guide"><h3 style="margin-top:0">' + h(b.judul) + '</h3>' + (b.catatan ? '<p class="rs-x">' + h(b.catatan) + '</p>' : '') +
        '<ol>' + b.pertanyaan.map(function (q) { return '<li>' + h(q.q) + (q.pancing && q.pancing.length ? '<div class="rs-x">Pancing: ' + q.pancing.map(h).join(' · ') + '</div>' : '') + '</li>'; }).join('') + '</ol></div>';
    });
    return out;
  }
  function memoTab(p) {
    var parts = p.part.map(function (x) { return '<option value="' + h(x.id) + '">' + h(x.kode) + '</option>'; }).join('');
    var form = '<div class="card"><h3 style="margin-top:0">' + (RS.memoEdit ? 'Ubah catatan' : 'Catatan baru') + '</h3>' +
      '<div class="grid2"><label class="f">Jenis<select class="inp" id="rs-mj"><option>Memo analisis</option><option>Catatan lapangan</option><option>Observasi</option></select></label>' +
      '<label class="f">Tanggal<input class="inp" type="date" id="rs-mt" value="' + today() + '"></label></div>' +
      '<label class="f">Terkait wawancara (boleh kosong)<select class="inp" id="rs-mp"><option value="">Tidak ada</option>' + parts + '</select></label>' +
      '<label class="f">Isi catatan<textarea class="inp" id="rs-mx" style="min-height:120px" placeholder="Tulis apa yang Anda lihat, dengar, atau pikirkan. Memo analisis: apa pola yang mulai Anda lihat?"></textarea></label>' +
      '<div class="row"><button class="btn primary" data-act="rs_memo_save">Simpan catatan</button>' + (RS.memoEdit ? '<button class="btn ghost" data-act="rs_memo_cancel">Batal</button>' : '') + '</div></div>';
    var list = p.memo.length ? p.memo.map(function (m) {
      var pk = m.pid ? (p.part.filter(function (x) { return x.id === m.pid; })[0] || {}).kode : '';
      return '<div class="card"><div class="row" style="justify-content:space-between;gap:8px"><span><span class="tag b">' + h(m.jenis) + '</span> <span class="rs-x">' + fmtTgl(m.tanggal) + (pk ? ' · ' + h(pk) : '') + '</span></span>' +
        '<span><button class="btn sm ghost" data-act="rs_memo_edit" data-id="' + h(m.id) + '">Ubah</button> <button class="btn sm ghost" data-act="rs_memo_del" data-id="' + h(m.id) + '">Hapus</button></span></div><div class="rs-memo">' + h(m.teks) + '</div></div>';
    }).join('') : '<div class="card"><p class="muted">Belum ada catatan.</p></div>';
    return form + list;
  }
  function expTab(p) {
    return '<div class="card"><h3 style="margin-top:0">Ekspor data</h3><p class="muted">Wawancara latihan tidak ikut diekspor. Berkas dibuat di HP/komputer Anda.</p>' +
      '<div class="row" style="flex-direction:column;align-items:stretch;gap:10px">' +
      '<button class="btn block" data-act="rs_exp" data-k="tabel-doc">Tabel karakteristik partisipan (Word)</button>' +
      '<button class="btn block" data-act="rs_exp" data-k="tabel-csv">Tabel karakteristik partisipan (Excel/CSV)</button>' +
      '<button class="btn block" data-act="rs_exp" data-k="trans-doc">Semua transkrip wawancara (Word)</button></div></div>';
  }

  /* ---------- mahasiswa: aksi dasar ---------- */
  Object.assign(ACT, {
    rs_tab: function (t) { RS.tab = t.dataset.t; RS.memoEdit = null; render(); },
    rs_back: async function () { stopRec(true); RS.cur = null; await guard(stuLoad); render(); },
    rs_new: function () {
      var p = proj(), m = p.modul;
      openModal('<div class="card" style="max-width:560px;margin:auto"><h3 style="margin-top:0">Mulai wawancara baru</h3>' +
        (m.saring.length ? '<p class="muted">Centang bila jawaban partisipan "ya". Semua harus dicentang.</p>' + m.saring.map(function (s, i) { return '<label class="row" style="gap:10px;align-items:flex-start;margin:8px 0"><input type="checkbox" class="rs-sc" style="margin-top:4px;width:20px;height:20px"> <span>' + h(s) + '</span></label>'; }).join('') : '') +
        (m.persetujuan ? '<details style="margin:10px 0"><summary><b>Naskah persetujuan (baca keras-keras)</b></summary><div class="mdbox" style="white-space:pre-wrap;margin-top:8px">' + h(m.persetujuan) + '</div></details>' : '') +
        '<label class="row" style="gap:10px;margin:10px 0"><input type="checkbox" id="rs-uji" style="width:20px;height:20px"> <span>Ini wawancara latihan (tidak dihitung sebagai data)</span></label>' +
        '<div class="row" style="justify-content:flex-end;gap:8px"><button class="btn ghost" data-act="rs_modal_close">Batal</button><button class="btn primary" data-act="rs_new_go">Mulai</button></div></div>');
    },
    rs_modal_close: function () { closeModal(); },
    rs_new_go: async function () {
      var cs = document.querySelectorAll('.rs-sc'), ok = true; cs.forEach(function (c) { if (!c.checked) ok = false; });
      if (!ok) return toast('Semua syarat harus terpenuhi sebelum wawancara dimulai.', 'err');
      var uji = !!$('#rs-uji').checked, p = proj();
      await guard(async function () {
        var r = await api('risetPNew', { projectId: p.id, setuju: true, uji: uji });
        closeModal(); await openPart(r.id);
      }, 'Menyiapkan wawancara…');
    },
    rs_open: async function (t) { await guard(function () { return openPart(t.dataset.id); }, 'Membuka…'); },
    rs_memo_save: async function () {
      var p = proj(), body = { projectId: p.id, jenis: $('#rs-mj').value, tanggal: $('#rs-mt').value, pid: $('#rs-mp').value, teks: $('#rs-mx').value };
      if (RS.memoEdit) body.id = RS.memoEdit;
      await guard(async function () { await api('risetMemoSave', body); RS.memoEdit = null; await stuLoad(); render(); toast('Catatan tersimpan.'); }, 'Menyimpan…');
    },
    rs_memo_edit: function (t) {
      var p = proj(), m = p.memo.filter(function (x) { return x.id === t.dataset.id; })[0]; if (!m) return;
      RS.memoEdit = m.id; render();
      $('#rs-mj').value = m.jenis; $('#rs-mt').value = m.tanggal; $('#rs-mp').value = m.pid || ''; $('#rs-mx').value = m.teks; window.scrollTo(0, 0);
    },
    rs_memo_cancel: function () { RS.memoEdit = null; render(); },
    rs_memo_del: async function (t) {
      if (!confirm('Hapus catatan ini?')) return;
      await guard(async function () { await api('risetMemoDel', { id: t.dataset.id }); await stuLoad(); render(); }, 'Menghapus…');
    },
    rs_key_save: async function () {
      var k = ($('#rs-gk').value || '').trim();
      await guard(async function () { var r = await api('risetKeyTest', { apiKey: k }); store.set('rs_gkey', k); render(); toast(r.note || 'Kunci berfungsi dan tersimpan di perangkat ini.'); }, 'Menguji kunci…');
    },
    rs_key_del: function () { store.del('rs_gkey'); render(); toast('Kunci dihapus dari perangkat ini.'); },
    rs_exp: async function (t) { await guard(function () { return doExport(t.dataset.k, proj().id, null); }, 'Menyiapkan berkas…'); }
  });
  Object.assign(CHG, { rs_pick: function (el) { RS.pid = el.value; render(); } });

  /* ---------- mahasiswa: layar wawancara ---------- */
  async function openPart(id) {
    var d;
    try { d = await api('risetPGet', { id: id }); jset('rs_c_' + id, d); }
    catch (e) { if (!isNet(e)) throw e; d = jget('rs_c_' + id, null); if (!d) throw e; }
    var ans = {}; d.jawaban.forEach(function (j) { ans[j.qid] = { teks: j.teks || '', audio: j.audio || [] }; });
    RS.cur = { id: id, p: d.p, ans: ans }; RS.tab = 'part'; render(); window.scrollTo(0, 0);
  }
  function curVal(q) {
    var c = RS.cur, key = c.id + '|' + q.id, m = dirty(), v = key in m ? m[key] : (c.ans[q.id] ? c.ans[q.id].teks : '');
    return v == null ? '' : v;
  }
  function answered(q) {
    var v = curVal(q); if (Array.isArray(v)) return v.length > 0;
    return String(v).trim() !== '' || (RS.cur.ans[q.id] && RS.cur.ans[q.id].audio.length > 0);
  }
  function interviewView() {
    var pr = proj(), m = pr.modul, c = RS.cur, p = c.p, qs = qlist(m), done = qs.filter(answered).length;
    var o = '<div class="rs-st"><span id="rs-st">' + (nDirty() ? 'Ada jawaban di HP yang belum terkirim.' : 'Semua tersimpan.') + '</span><span>' + done + '/' + qs.length + ' terisi</span></div>' +
      '<div class="card"><div class="row" style="justify-content:space-between"><button class="btn sm ghost" data-act="rs_back">← Kembali</button><span><b style="font-size:1.2rem">' + h(p.kode) + '</b> ' +
      (p.status === 'selesai' ? '<span class="tag g">Selesai</span>' : p.status === 'uji' ? '<span class="tag y">Latihan</span>' : '<span class="tag a">Berjalan</span>') + '</span></div>' +
      '<div class="grid2" style="margin-top:10px"><label class="f">Tanggal<input class="inp" type="date" id="rs-pt" value="' + h(p.tanggal) + '" data-chg="rs_meta"></label>' +
      '<label class="f">Hari<select class="inp" id="rs-ph" data-chg="rs_meta">' + ['', 'Hari kerja', 'Akhir pekan', 'Libur'].map(function (x) { return '<option value="' + x + '"' + (p.hari === x ? ' selected' : '') + '>' + (x || 'Pilih') + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="grid2"><label class="f">Lokasi<input class="inp" id="rs-pl" list="rs-loc" value="' + h(p.lokasi) + '" data-chg="rs_meta" placeholder="Ketik atau pilih"><datalist id="rs-loc">' + m.lokasi.map(function (x) { return '<option value="' + h(x) + '">'; }).join('') + '</datalist></label>' +
      '<label class="f">Lama wawancara (menit)<input class="inp" type="number" inputmode="numeric" id="rs-pd" value="' + h(p.durasi) + '" data-chg="rs_meta"></label></div>' +
      (m.pembuka ? '<details><summary class="rs-x">Pengingat pembuka</summary><p>' + h(m.pembuka) + '</p></details>' : '') + '</div>';
    m.bagian.forEach(function (b) {
      o += '<div class="card"><h3 style="margin-top:0">' + h(b.judul) + '</h3>' + (b.catatan ? '<p class="rs-x">' + h(b.catatan) + '</p>' : '');
      b.pertanyaan.forEach(function (q) { o += '<div class="rs-q" id="rsq-' + q.id + '">' + qHtml(q, m) + '</div>'; });
      o += '</div>';
    });
    o += '<div class="card"><h3 style="margin-top:0">Catatan pewawancara</h3><p class="rs-x">Kondisi wawancara, gangguan, kesan singkat. Bukan tafsiran teori.</p>' +
      '<textarea class="inp" id="rs-pc" data-chg="rs_meta" style="min-height:90px">' + h(p.catatan) + '</textarea></div>' +
      '<div class="card"><div class="row" style="gap:10px;flex-wrap:wrap">' +
      (p.status === 'selesai' ? '<button class="btn" data-act="rs_status" data-s="berjalan">Buka lagi (belum selesai)</button>' : '<button class="btn primary" data-act="rs_status" data-s="selesai">Tandai wawancara selesai</button>') +
      '<button class="btn ghost" data-act="rs_pdel" style="color:var(--red)">Hapus wawancara ini</button></div></div>';
    return o;
  }
  function qHtml(q, m) {
    var o = '<h4>' + h(q.q) + '</h4>', v = curVal(q), c = RS.cur;
    if (q.type === 'open') {
      var pc = (q.pancing && q.pancing.length ? q.pancing : m.pancing) || [];
      if (pc.length) o += '<details><summary class="rs-x">Kalimat pancingan</summary><div class="rs-chips" style="margin:6px 0">' + pc.map(function (s) { return '<span class="tag b">' + h(s) + '</span>'; }).join('') + '</div></details>';
      o += '<textarea class="inp" id="rsa-' + q.id + '" data-rsq="' + q.id + '" placeholder="Tulis jawaban partisipan di sini, atau pakai rekam suara di bawah.">' + h(v) + '</textarea>';
      o += '<div class="rs-rec" id="rsc-' + q.id + '">' + recCtrl(q) + '</div>';
      o += '<div id="rsk-' + q.id + '">' + clips(q) + '</div>';
    } else if (q.type === 'pilih' || q.type === 'skala') {
      var opts = q.type === 'skala' ? ['1', '2', '3', '4', '5'] : q.opsi;
      o += '<div class="rs-chips">' + opts.map(function (x) { return '<button class="rs-chip' + (v === x ? ' on' : '') + '" data-act="rs_pick1" data-q="' + q.id + '" data-v="' + h(x) + '">' + h(x) + '</button>'; }).join('') + '</div>';
    } else if (q.type === 'banyak') {
      var sel = Array.isArray(v) ? v : String(v || '').split(' | ').filter(Boolean);
      o += '<div class="rs-chips">' + q.opsi.map(function (x) { return '<button class="rs-chip' + (sel.indexOf(x) >= 0 ? ' on' : '') + '" data-act="rs_pickn" data-q="' + q.id + '" data-v="' + h(x) + '">' + h(x) + '</button>'; }).join('') + '</div>';
    } else {
      o += '<input class="inp" id="rsa-' + q.id + '" data-rsq="' + q.id + '" ' + (q.type === 'angka' ? 'type="number" inputmode="decimal"' : '') + ' value="' + h(v) + '">';
    }
    return o;
  }
  function recCtrl(q) {
    var r = RS.rec, hold = RS.hold[RS.cur.id + '|' + q.id], SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (r && r.qid === q.id) return '<div class="rs-recing" style="flex:1"><span class="rs-dot"></span><span id="rs-tm">0:00</span><span style="flex:1"></span><button class="btn sm primary" data-act="rs_rec" data-q="' + q.id + '">Selesai</button></div>';
    if (RS.sr && RS.sr.qid === q.id) return '<div class="rs-recing" style="flex:1"><span class="rs-dot"></span>Mendengarkan…<span style="flex:1"></span><button class="btn sm primary" data-act="rs_dikte" data-q="' + q.id + '">Berhenti</button></div>';
    var b = '<button class="btn" data-act="rs_rec" data-q="' + q.id + '">🎙️ Rekam suara</button>';
    if (!sttOn() && SR) b += '<button class="btn" data-act="rs_dikte" data-q="' + q.id + '">🗣️ Dikte langsung</button>';
    if (hold) b += '<div class="rs-bn" style="width:100%">Rekaman (' + fmtDur(hold.dur) + ') belum terkirim. <button class="btn sm primary" data-act="rs_resend" data-q="' + q.id + '">Kirim ulang</button> <button class="btn sm" data-act="rs_savehold" data-q="' + q.id + '">Simpan ke HP</button></div>';
    return b;
  }
  function clips(q) {
    var a = RS.cur.ans[q.id]; if (!a || !a.audio.length) return '';
    return a.audio.map(function (c) {
      var note = c.ts === 'done' ? 'sudah jadi tulisan' : c.ts === 'error' ? 'gagal jadi tulisan' : c.ts === 'none' ? 'tersimpan (belum ditranskripsi)' : 'menunggu';
      return '<div class="rs-clip"><div class="row" style="justify-content:space-between;gap:6px"><span>🎧 ' + fmtDur(c.dur) + ' · ' + note + '</span><span>' +
        '<button class="btn sm ghost" data-act="rs_play" data-q="' + q.id + '" data-c="' + h(c.id) + '">Putar</button> ' +
        (c.ts !== 'done' && sttOn() ? '<button class="btn sm ghost" data-act="rs_tr" data-q="' + q.id + '" data-c="' + h(c.id) + '">Jadikan tulisan</button> ' : '') +
        '<button class="btn sm ghost" data-act="rs_cdel" data-q="' + q.id + '" data-c="' + h(c.id) + '">Hapus</button></span></div>' +
        (c.err ? '<div class="rs-x" style="color:var(--red)">' + h(c.err) + '</div>' : '') + '<div id="rsp-' + h(c.id) + '"></div></div>';
    }).join('');
  }
  function refreshQ(qid) {
    var m = proj().modul, q = qlist(m).filter(function (x) { return x.id === qid; })[0], el = $('#rsc-' + qid);
    if (el) el.innerHTML = recCtrl(q);
    var k = $('#rsk-' + qid); if (k) k.innerHTML = clips(q);
  }
  function setSt(t) { var s = $('#rs-st'); if (s) s.textContent = t; }

  /* simpan jawaban: ketik -> simpan di HP -> kirim setelah jeda */
  var timers = {};
  document.addEventListener('input', function (e) {
    var t = e.target, q = t.dataset && t.dataset.rsq; if (!q || !RS.cur) return;
    setDirty(RS.cur.id, q, t.value); setSt('Menyimpan…');
    clearTimeout(timers[q]); timers[q] = setTimeout(function () { sendAns(q); }, 1200);
  });
  document.addEventListener('focusout', function (e) { var q = e.target.dataset && e.target.dataset.rsq; if (q && RS.cur) { clearTimeout(timers[q]); sendAns(q); } });
  async function sendAns(qid) {
    var c = RS.cur; if (!c) return; var key = c.id + '|' + qid, m = dirty(); if (!(key in m)) return;
    var val = m[key];
    try {
      await api('risetAnsSave', { pid: c.id, qid: qid, teks: val });
      clearDirty(key, val); (c.ans[qid] = c.ans[qid] || { teks: '', audio: [] }).teks = Array.isArray(val) ? val.join(' | ') : val;
      cacheCur(); setSt(nDirty() ? 'Ada jawaban di HP yang belum terkirim.' : 'Semua tersimpan.');
    } catch (e) {
      if (e.code === 'AUTH') return logout(e.message);
      if (isNet(e)) setSt('Offline. Tersimpan di HP, dikirim saat sinyal kembali.');
      else { clearDirty(key, val); toast(e.message, 'err'); setSt('Gagal menyimpan jawaban ini.'); }
    }
  }
  function cacheCur() {
    var c = RS.cur; if (!c) return;
    var d = jget('rs_c_' + c.id, null); if (!d) return;
    d.jawaban = Object.keys(c.ans).map(function (k) { return { qid: k, teks: c.ans[k].teks, audio: c.ans[k].audio }; }); jset('rs_c_' + c.id, d);
  }

  Object.assign(ACT, {
    rs_pick1: async function (t) {
      var q = t.dataset.q, v = t.dataset.v, cur = dirty()[RS.cur.id + '|' + q], now = cur !== undefined ? cur : (RS.cur.ans[q] || {}).teks;
      v = now === v ? '' : v; setDirty(RS.cur.id, q, v); await sendAns(q); refreshChoice(q);
    },
    rs_pickn: async function (t) {
      var q = t.dataset.q, v = t.dataset.v, cur = dirty()[RS.cur.id + '|' + q], now = cur !== undefined ? cur : (RS.cur.ans[q] || {}).teks;
      var sel = Array.isArray(now) ? now.slice() : String(now || '').split(' | ').filter(Boolean), i = sel.indexOf(v);
      if (i >= 0) sel.splice(i, 1); else sel.push(v);
      setDirty(RS.cur.id, q, sel); await sendAns(q); refreshChoice(q);
    },
    rs_status: async function (t) {
      var s = t.dataset.s;
      await guard(async function () { await api('risetPSave', { id: RS.cur.id, status: s }); RS.cur.p.status = s; var pp = proj().part.filter(function (x) { return x.id === RS.cur.id; })[0]; if (pp) pp.status = s; render(); toast(s === 'selesai' ? 'Wawancara ditandai selesai.' : 'Wawancara dibuka lagi.'); }, 'Menyimpan…');
    },
    rs_pdel: async function () {
      if (!confirm('Hapus wawancara ' + RS.cur.p.kode + ' beserta semua jawaban dan rekamannya? Ini tidak bisa dibatalkan.')) return;
      await guard(async function () { await api('risetPDel', { id: RS.cur.id }); RS.cur = null; await stuLoad(); render(); toast('Wawancara dihapus.'); }, 'Menghapus…');
    }
  });
  function refreshChoice(q) {
    var m = proj().modul, qq = qlist(m).filter(function (x) { return x.id === q; })[0], el = $('#rsq-' + q); if (el) el.innerHTML = qHtml(qq, m);
  }
  Object.assign(CHG, {
    rs_meta: async function () {
      if (!RS.cur) return;
      var body = { id: RS.cur.id, tanggal: $('#rs-pt').value, hari: $('#rs-ph').value, lokasi: $('#rs-pl').value, durasi: $('#rs-pd').value, catatan: $('#rs-pc').value };
      try { await api('risetPSave', body); Object.assign(RS.cur.p, body); setSt('Semua tersimpan.'); }
      catch (e) { if (isNet(e)) toast('Offline. Data pembuka belum terkirim; ulangi saat sinyal kembali.', 'err'); else throw e; }
    }
  });

  /* ---------- rekam suara ---------- */
  function stopRec(discard) {
    var r = RS.rec; if (r) { r.discard = !!discard; try { r.mr.stop(); } catch (e) {} clearInterval(r.timer); }
    if (RS.sr) { try { RS.sr.rec.stop(); } catch (e) {} RS.sr = null; }
  }
  Object.assign(ACT, {
    rs_rec: async function (t) {
      var qid = t.dataset.q;
      if (RS.rec) { if (RS.rec.qid === qid) { RS.rec.mr.stop(); return; } return toast('Selesaikan rekaman yang sedang berjalan dulu.', 'err'); }
      if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Peramban ini tidak mendukung rekam suara. Gunakan Chrome, atau ketik manual.', 'err');
      var stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { return toast('Izin mikrofon ditolak. Aktifkan izin mikrofon untuk situs ini di pengaturan peramban.', 'err'); }
      var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function (x) { return MediaRecorder.isTypeSupported(x); })[0] || '';
      var mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 }), chunks = [], t0 = Date.now();
      var r = RS.rec = { qid: qid, mr: mr, t0: t0, discard: false };
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
      mr.onstop = async function () {
        clearInterval(r.timer); stream.getTracks().forEach(function (x) { x.stop(); }); RS.rec = null;
        var dur = (Date.now() - t0) / 1000, blob = new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' });
        if (r.discard) return;
        refreshQ(qid);
        if (blob.size < 500) return toast('Rekaman kosong. Coba lagi dan pastikan mikrofon tidak tertutup.', 'err');
        RS.hold[RS.cur.id + '|' + qid] = { blob: blob, dur: dur }; refreshQ(qid);
        await upload(qid);
      };
      mr.start(1000);
      r.timer = setInterval(function () {
        var s = (Date.now() - t0) / 1000, el = $('#rs-tm'); if (el) el.textContent = fmtDur(s);
        if (s >= MAXREC) { toast('Rekaman dibatasi 10 menit. Lanjutkan di rekaman berikutnya.'); mr.stop(); }
      }, 500);
      refreshQ(qid);
    },
    rs_resend: async function (t) { await upload(t.dataset.q); },
    rs_savehold: function (t) {
      var hd = RS.hold[RS.cur.id + '|' + t.dataset.q]; if (!hd) return;
      var ext = /mp4/.test(hd.blob.type) ? 'm4a' : /ogg/.test(hd.blob.type) ? 'ogg' : 'webm', a = document.createElement('a');
      a.href = URL.createObjectURL(hd.blob); a.download = RS.cur.p.kode + '_' + t.dataset.q + '.' + ext; document.body.appendChild(a); a.click(); a.remove();
    },
    rs_dikte: function (t) {
      var qid = t.dataset.q, SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (RS.sr) { var was = RS.sr.qid; try { RS.sr.rec.stop(); } catch (e) {} RS.sr = null; refreshQ(was); return; }
      var rec = new SR(); rec.lang = 'id-ID'; rec.continuous = true; rec.interimResults = false;
      var ta = $('#rsa-' + qid);
      rec.onresult = function (ev) {
        for (var i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) {
          var s = ev.results[i][0].transcript.trim(); if (!s) continue;
          ta.value = (ta.value && !/\s$/.test(ta.value) ? ta.value + ' ' : ta.value) + s;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        }
      };
      rec.onerror = function (ev) { toast(ev.error === 'not-allowed' ? 'Izin mikrofon ditolak.' : 'Dikte berhenti: ' + ev.error, 'err'); };
      rec.onend = function () { if (RS.sr && RS.sr.qid === qid) { RS.sr = null; refreshQ(qid); } };
      RS.sr = { qid: qid, rec: rec }; try { rec.start(); } catch (e) { RS.sr = null; return toast('Dikte tidak dapat dimulai.', 'err'); }
      refreshQ(qid);
    },
    rs_play: async function (t) {
      var box = $('#rsp-' + t.dataset.c); if (!box) return;
      if (box.firstChild) { box.innerHTML = ''; return; }
      await guard(async function () {
        var d = await api('risetAudioGet', { pid: RS.cur.id, qid: t.dataset.q, clipId: t.dataset.c });
        var bin = atob(d.b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        var au = document.createElement('audio'); au.controls = true; au.src = URL.createObjectURL(new Blob([a], { type: d.mime })); box.appendChild(au); au.play().catch(function () {});
      }, 'Memuat rekaman…');
    },
    rs_tr: async function (t) {
      await guard(async function () {
        var r = await api('risetTranscribe', { pid: RS.cur.id, qid: t.dataset.q, clipId: t.dataset.c, apiKey: gkey() });
        var a = RS.cur.ans[t.dataset.q]; a.teks = r.teks; a.audio.forEach(function (c) { if (c.id === t.dataset.c) { c.ts = 'done'; c.err = ''; } });
        var ta = $('#rsa-' + t.dataset.q); if (ta) ta.value = r.teks; refreshQ(t.dataset.q); toast('Rekaman sudah jadi tulisan. Periksa dan perbaiki bila perlu.');
      }, 'Mengubah suara jadi tulisan…');
    },
    rs_cdel: async function (t) {
      if (!confirm('Hapus rekaman ini? Tulisan jawaban tidak ikut terhapus.')) return;
      await guard(async function () {
        await api('risetAudioDel', { pid: RS.cur.id, qid: t.dataset.q, clipId: t.dataset.c });
        var a = RS.cur.ans[t.dataset.q]; a.audio = a.audio.filter(function (c) { return c.id !== t.dataset.c; }); refreshQ(t.dataset.q);
      }, 'Menghapus…');
    }
  });
  async function upload(qid) {
    var key = RS.cur.id + '|' + qid, hd = RS.hold[key]; if (!hd) return;
    var c = RS.cur;
    try {
      busy(sttOn() ? 'Mengirim rekaman dan mengubahnya jadi tulisan…' : 'Mengirim rekaman…');
      clearTimeout(timers[qid]); await sendAns(qid);
      var b64 = await toB64(hd.blob);
      var r = await api('risetAudioSave', { pid: c.id, qid: qid, mime: hd.blob.type || 'audio/webm', dur: Math.round(hd.dur), b64: b64, transkrip: sttOn(), apiKey: gkey() || undefined });
      delete RS.hold[key];
      var a = c.ans[qid] = c.ans[qid] || { teks: '', audio: [] }; a.teks = r.teks; a.audio.push(r.clip); cacheCur();
      var ta = $('#rsa-' + qid); if (ta) ta.value = r.teks;
      refreshQ(qid);
      if (r.clip.ts === 'done') toast('Selesai. Periksa tulisan hasil rekaman dan perbaiki bila ada yang salah.');
      else if (r.clip.ts === 'error') toast('Rekaman tersimpan, tetapi gagal jadi tulisan. Anda bisa coba lagi atau ketik manual.', 'err');
      else toast('Rekaman tersimpan. Ubah jadi tulisan dengan mengetik atau Dikte langsung.');
    } catch (e) {
      if (e.code === 'AUTH') { logout(e.message); return; }
      refreshQ(qid); toast(isNet(e) ? 'Sinyal bermasalah. Rekaman masih ada di layar ini: kirim ulang nanti, atau simpan ke HP.' : e.message, 'err');
    } finally { unbusy(); }
  }

  /* ---------- ekspor ---------- */
  function csvCell(v) { v = String(v == null ? '' : v).replace(/"/g, '""'); return '"' + v + '"'; }
  function rekapCols(modul) { return qlist(modul).filter(function (q) { return q.rekap; }); }
  function valOf(x, q) { var v = x.jawaban[q.id]; return v == null ? '' : String(v); }
  function tableRows(data) {
    var cols = rekapCols(data.proyek.modul), head = ['Kode'].concat(cols.map(function (q) { return q.judulRekap || q.q; })).concat(['Hari', 'Tanggal']);
    var rows = data.part.filter(function (x) { return x.status !== 'uji'; }).map(function (x) { return [x.kode].concat(cols.map(function (q) { return valOf(x, q); })).concat([x.hari, fmtTgl(x.tanggal)]); });
    return { head: head, rows: rows, cols: cols };
  }
  function freqRows(data) {
    var real = data.part.filter(function (x) { return x.status !== 'uji'; }), n = real.length, out = [];
    rekapCols(data.proyek.modul).filter(function (q) { return q.type === 'pilih' || q.type === 'banyak'; }).forEach(function (q) {
      var cnt = {}; q.opsi.forEach(function (o) { cnt[o] = 0; });
      real.forEach(function (x) { valOf(x, q).split(' | ').forEach(function (a) { if (a in cnt) cnt[a]++; }); });
      q.opsi.forEach(function (o, i) { out.push([i === 0 ? (q.judulRekap || q.q) : '', o, cnt[o], n ? Math.round(cnt[o] / n * 100) + '%' : '0%']); });
    });
    return { rows: out, n: n };
  }
  function docWrap(title, body) {
    return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + h(title) + '</title>' +
      '<style>body{font:11pt "Times New Roman",serif}h1{font-size:14pt}h2{font-size:12pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #444;padding:4px 6px;font-size:10pt;vertical-align:top}th{background:#eee}p{margin:4px 0}.t{white-space:pre-wrap}</style></head><body>' + body + '</body></html>';
  }
  function b64utf8(s) { return btoa(unescape(encodeURIComponent(s))); }
  async function doExport(kind, projectId, userId) {
    var data = await api('risetExport', { projectId: projectId, userId: userId || undefined }), base = (data.mahasiswa.npm || 'riset') + '_' + (data.proyek.modul.prefix || 'P');
    if (kind === 'tabel-csv') {
      var t = tableRows(data), lines = [t.head].concat(t.rows).map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n');
      download({ name: base + '_karakteristik.csv', mime: 'text/csv;charset=utf-8', b64: b64utf8('﻿' + lines) });
    } else if (kind === 'tabel-doc') {
      var tr = tableRows(data), fr = freqRows(data);
      var body = '<h1>Karakteristik Partisipan</h1><p>' + h(data.proyek.nama) + '. Jumlah partisipan: ' + fr.n + '.</p><h2>Tabel 1. Daftar partisipan</h2><table><tr>' + tr.head.map(function (x) { return '<th>' + h(x) + '</th>'; }).join('') + '</tr>' +
        tr.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + h(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' +
        '<h2>Tabel 2. Ringkasan karakteristik</h2><table><tr><th>Karakteristik</th><th>Kategori</th><th>n</th><th>%</th></tr>' +
        fr.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + h(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
      download({ name: base + '_karakteristik.doc', mime: 'application/msword', b64: b64utf8(docWrap('Karakteristik Partisipan', body)) });
    } else {
      var qs = qlist(data.proyek.modul).filter(function (q) { return q.type === 'open'; }), body2 = '<h1>Transkrip Wawancara</h1><p>' + h(data.proyek.nama) + '</p>';
      data.part.filter(function (x) { return x.status !== 'uji'; }).forEach(function (x) {
        body2 += '<h2>' + h(x.kode) + ' (' + fmtTgl(x.tanggal) + (x.lokasi ? ', ' + h(x.lokasi) : '') + ')</h2>';
        qs.forEach(function (q) { var a = valOf(x, q); if (a) body2 += '<p><b>' + h(q.q) + '</b></p><p class="t">' + h(a) + '</p>'; });
        if (x.catatan) body2 += '<p><i>Catatan pewawancara:</i> ' + h(x.catatan) + '</p>';
      });
      if (data.memo.length) { body2 += '<h2>Catatan dan memo</h2>'; data.memo.forEach(function (m) { body2 += '<p><b>' + h(m.jenis) + ' (' + fmtTgl(m.tanggal) + ')</b></p><p class="t">' + h(m.teks) + '</p>'; }); }
      download({ name: base + '_transkrip.doc', mime: 'application/msword', b64: b64utf8(docWrap('Transkrip', body2)) });
    }
  }

  /* ---------- dosen ---------- */
  async function adminLoad() { RS.admin = await api('risetAdminHome'); }
  var TEMPLATE = { tipe: 'gt', prefix: 'P', target: '10–15 partisipan', pembuka: '', persetujuan: '', saring: [], lokasi: [], pancing: ['Contohnya seperti apa?', 'Mengapa begitu?'],
    bagian: [{ judul: 'Bagian 1', catatan: '', pertanyaan: [{ id: 'q1', q: 'Tulis pertanyaan di sini.', type: 'open' }, { id: 'p1', q: 'Jenis kelamin', type: 'pilih', opsi: ['Laki-laki', 'Perempuan'], rekap: true, judulRekap: 'Jenis kelamin', sampel: true }] }] };
  function adminView() {
    if (RS.aview === 'ov' && RS.ov) return ovView();
    if (RS.aview === 'edit') return editView();
    if (!RS.admin) return '<div class="card"><p class="muted">Memuat…</p></div>';
    var a = RS.admin, o = '<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div><h2 style="margin:0">Riset lapangan</h2><p class="muted" style="margin:2px 0 0">Modul wawancara dan kuesioner untuk mahasiswa bimbingan.</p></div>' +
      '<span><button class="btn primary" data-act="rs_a_new">+ Proyek baru</button></span></div>' +
      '<p class="rs-x">Transkripsi suara memakai kunci Gemini milik tiap mahasiswa (diisi di tab Beranda mereka). Server tidak menyimpan kunci itu.</p></div>';
    if (!a.proyek.length) o += '<div class="card mk"><div class="big">🧭</div><h3>Belum ada proyek</h3><p class="muted">Pasang dua proyek Pantai Panjang yang sudah disiapkan, atau buat proyek baru.</p><button class="btn primary" data-act="rs_a_seed">Pasang 2 proyek Pantai Panjang</button></div>';
    a.proyek.forEach(function (p) {
      o += '<div class="card"><div class="row" style="justify-content:space-between;gap:8px"><div style="min-width:0"><small class="muted">' + h(p.program) + '</small><h3 style="margin:2px 0">' + h(p.nama) + '</h3>' +
        '<span class="tag b">' + (p.tipe === 'survei' ? 'Survei' : 'Grounded theory') + '</span> <span class="tag ' + (p.status === 'arsip' ? 'r' : 'g') + '">' + (p.status === 'arsip' ? 'Arsip' : 'Aktif') + '</span> <span class="rs-x">' + p.nQ + ' pertanyaan' + (p.target ? ' · target ' + h(p.target) : '') + '</span></div></div>' +
        '<p style="margin:8px 0 2px"><b>' + p.nPart + '</b> wawancara selesai · <b>' + p.nBerjalan + '</b> berjalan</p>' +
        '<div class="rs-x">Mahasiswa: ' + (p.akses.length ? p.akses.map(function (s) { return h(s.nama); }).join(', ') : 'belum ditugaskan') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm primary" data-act="rs_a_ov" data-id="' + h(p.id) + '">Pantau progres</button><button class="btn sm" data-act="rs_a_assign" data-id="' + h(p.id) + '">Tugaskan mahasiswa</button><button class="btn sm" data-act="rs_a_edit" data-id="' + h(p.id) + '">Edit modul</button></div></div>';
    });
    return o;
  }
  function ovView() {
    var d = RS.ov, o = '<div class="card"><button class="btn sm ghost" data-act="rs_a_home">← Kembali</button><h2 style="margin:8px 0 2px">' + h(d.nama) + '</h2><span class="rs-x">' + h(d.program) + '</span></div>';
    if (!d.siswa.length) return o + '<div class="card"><p class="muted">Belum ada mahasiswa yang ditugaskan.</p></div>';
    var total = qlist(d.modul).length;
    d.siswa.forEach(function (s) {
      var real = s.part.filter(function (x) { return x.status !== 'uji'; }), sel = real.filter(function (x) { return x.status === 'selesai'; }).length, last = s.part.length ? s.part.map(function (x) { return x.updatedAt; }).sort().pop() : '';
      o += '<div class="card"><h3 style="margin-top:0">' + h(s.nama) + ' <span class="rs-x">' + h(s.npm) + '</span></h3>' +
        '<div class="strip" style="grid-template-columns:repeat(3,1fr);box-shadow:none"><div><small>Selesai</small><b>' + sel + '</b><em>' + (d.modul.target ? 'target ' + h(d.modul.target) : '') + '</em></div><div><small>Berjalan</small><b>' + (real.length - sel) + '</b><em>&nbsp;</em></div><div><small>Catatan</small><b>' + s.memo.length + '</b><em>' + (last ? 'aktif ' + fmtTgl(last) : 'belum aktif') + '</em></div></div>' +
        '<h4>Keragaman partisipan</h4>' + tracker(d.modul, real) +
        '<h4>Daftar wawancara</h4>' + (s.part.length ? s.part.map(function (x) {
          return '<div class="row" style="justify-content:space-between;padding:8px 0;border-top:1px solid var(--line);gap:8px"><div><b>' + h(x.kode) + '</b> <span class="tag ' + (x.status === 'selesai' ? 'g' : x.status === 'uji' ? 'y' : 'a') + '">' + h(x.status) + '</span><div class="rs-x">' + fmtTgl(x.tanggal) + (x.hari ? ' · ' + h(x.hari) : '') + ' · terisi ' + x.nJawab + '/' + total + '</div></div><button class="btn sm" data-act="rs_a_view" data-id="' + h(x.id) + '" data-p="' + h(d.id) + '">Baca</button></div>';
        }).join('') : '<p class="muted">Belum ada wawancara.</p>') +
        '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm" data-act="rs_a_exp" data-k="tabel-doc" data-u="' + h(s.userId) + '" data-p="' + h(d.id) + '">Tabel karakteristik (Word)</button><button class="btn sm" data-act="rs_a_exp" data-k="tabel-csv" data-u="' + h(s.userId) + '" data-p="' + h(d.id) + '">Excel/CSV</button><button class="btn sm" data-act="rs_a_exp" data-k="trans-doc" data-u="' + h(s.userId) + '" data-p="' + h(d.id) + '">Transkrip (Word)</button></div></div>';
    });
    return o;
  }
  function editView() {
    var e = RS.edit;
    return '<div class="card"><button class="btn sm ghost" data-act="rs_a_home">← Kembali</button><h2 style="margin:8px 0">' + (e.id ? 'Edit modul' : 'Proyek baru') + '</h2>' +
      '<label class="f">Nama proyek<input class="inp" id="rs-en" value="' + h(e.nama) + '"></label><div class="grid2"><label class="f">Program<input class="inp" id="rs-ep" value="' + h(e.program) + '" placeholder="mis. Artikel 1 · Konsumen"></label>' +
      '<label class="f">Status<select class="inp" id="rs-es"><option value="aktif"' + (e.status !== 'arsip' ? ' selected' : '') + '>Aktif</option><option value="arsip"' + (e.status === 'arsip' ? ' selected' : '') + '>Arsip (disembunyikan dari mahasiswa)</option></select></label></div>' +
      '<label class="f">Isi modul (JSON)<textarea class="inp rs-mono" id="rs-em" spellcheck="false">' + h(e.modul) + '</textarea></label>' +
      '<details><summary class="rs-x">Cara menulis modul</summary><div class="rs-x"><p><b>tipe</b>: "gt" (wawancara) atau "survei". <b>prefix</b>: huruf awal kode partisipan (K → K-01). <b>saring</b>: pertanyaan syarat. <b>bagian</b>: kelompok pertanyaan.</p>' +
      '<p>Tiap pertanyaan: <b>id</b> unik (huruf kecil/angka/_), <b>q</b> teks, <b>type</b>: open (cerita; ada rekam suara), pilih, banyak, angka, skala (1–5), teks. Untuk pilih/banyak isi <b>opsi</b>. <b>rekap</b>: true agar masuk tabel karakteristik; <b>judulRekap</b>: nama kolom; <b>sampel</b>: true agar masuk pelacak keragaman. <b>pancing</b>: daftar kalimat pancingan.</p><p>Jangan mengganti id pertanyaan yang sudah berisi jawaban, karena jawaban lama terlepas dari pertanyaannya.</p></div></details>' +
      '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" data-act="rs_a_save">Simpan</button></div></div>';
  }
  Object.assign(ACT, {
    rs_a_home: async function () { RS.aview = 'list'; await guard(adminLoad, 'Memuat…'); render(); },
    rs_a_seed: async function () { await guard(async function () { var r = await api('risetAdminSeed'); await adminLoad(); render(); toast(r.dibuat + ' proyek dipasang.'); }, 'Memasang proyek…'); },
    rs_a_new: function () { RS.edit = { id: '', nama: '', program: '', status: 'aktif', modul: JSON.stringify(TEMPLATE, null, 1) }; RS.aview = 'edit'; render(); },
    rs_a_edit: async function (t) { await guard(async function () { RS.edit = await api('risetAdminGet', { id: t.dataset.id }); RS.aview = 'edit'; render(); }, 'Memuat…'); },
    rs_a_save: async function () {
      var e = RS.edit, body = { id: e.id || undefined, nama: $('#rs-en').value, program: $('#rs-ep').value, status: $('#rs-es').value, modul: $('#rs-em').value };
      await guard(async function () { await api('risetAdminSave', body); RS.aview = 'list'; await adminLoad(); render(); toast('Modul disimpan.'); }, 'Menyimpan…');
    },
    rs_a_ov: async function (t) { await guard(async function () { RS.ov = await api('risetAdminOverview', { projectId: t.dataset.id }); RS.aview = 'ov'; render(); window.scrollTo(0, 0); }, 'Memuat progres…'); },
    rs_a_assign: function (t) {
      var p = RS.admin.proyek.filter(function (x) { return x.id === t.dataset.id; })[0], on = {}; p.akses.forEach(function (s) { on[s.userId] = 1; });
      openModal('<div class="card" style="max-width:520px;margin:auto;max-height:80vh;overflow:auto"><h3 style="margin-top:0">Tugaskan mahasiswa</h3><p class="rs-x">' + h(p.nama) + '. Centang untuk memberi akses; hapus centang untuk mencabut (data tidak dihapus).</p>' +
        RS.admin.mahasiswa.map(function (m) { return '<label class="row" style="gap:10px;margin:8px 0"><input type="checkbox" style="width:20px;height:20px" data-chg="rs_a_tog" data-p="' + h(p.id) + '" data-u="' + h(m.id) + '"' + (on[m.id] ? ' checked' : '') + '> <span>' + h(m.nama) + ' <span class="rs-x">' + h(m.npm) + '</span></span></label>'; }).join('') +
        '<div class="row" style="justify-content:flex-end"><button class="btn primary" data-act="rs_a_assign_done">Selesai</button></div></div>');
    },
    rs_a_assign_done: async function () { closeModal(); await guard(adminLoad); render(); },
    rs_a_view: async function (t) {
      await guard(async function () {
        var d = await api('risetPGet', { id: t.dataset.id }), p = RS.ov, qs = qlist(p.modul), by = {}; d.jawaban.forEach(function (j) { by[j.qid] = j; });
        var o = '<div class="card" style="max-width:720px;margin:auto;max-height:85vh;overflow:auto"><div class="row" style="justify-content:space-between"><h3 style="margin:0">' + h(d.p.kode) + '</h3><button class="btn sm ghost" data-act="rs_modal_close">Tutup</button></div><p class="rs-x">' + fmtTgl(d.p.tanggal) + ' ' + h(d.p.hari) + ' ' + h(d.p.lokasi) + (d.p.durasi ? ' · ' + h(d.p.durasi) + ' menit' : '') + '</p>';
        qs.forEach(function (q) { var j = by[q.id]; if (!j || !j.teks) return; o += '<p style="margin:12px 0 2px"><b>' + h(q.q) + '</b></p><div style="white-space:pre-wrap">' + h(j.teks) + '</div>'; });
        if (d.p.catatan) o += '<p class="rs-x" style="margin-top:12px">Catatan pewawancara: ' + h(d.p.catatan) + '</p>';
        openModal(o + '</div>');
      }, 'Membuka…');
    },
    rs_a_exp: async function (t) { await guard(function () { return doExport(t.dataset.k, t.dataset.p, t.dataset.u); }, 'Menyiapkan berkas…'); }
  });
  Object.assign(CHG, {
    rs_a_tog: async function (el) {
      try { await api('risetAdminAssign', { projectId: el.dataset.p, userId: el.dataset.u, on: el.checked }); }
      catch (e) { el.checked = !el.checked; throw e; }
    }
  });
})();
