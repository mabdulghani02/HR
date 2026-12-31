/* Edit angka slip, kirim slip via WhatsApp, halaman Data Karyawan. Dimuat paling akhir. */
const HR_F = [['pokok','Gaji Pokok'],['jabatan','Jabatan'],['prestasi','Prestasi'],['kesehatan','Kesehatan'],['jamKerja','Lembur'],['zakat','Zakat'],['loyalitas','Kebersihan/Loyalitas'],['lainLain','Lain-lain'],['kasbon','Potongan Kasbon'],['cicilan','Potongan Cicilan']];
const HR_KEY = 'hr_slip_edit';
const hrStore = () => { try { return JSON.parse(localStorage.getItem(HR_KEY)) || {}; } catch (e) { return {}; } };
const hrSave = s => { try { localStorage.setItem(HR_KEY, JSON.stringify(s)); } catch (e) { showToast('Gagal menyimpan edit di perangkat ini.'); } };
const hrEmp = nama => (DB.masterSalary || []).find(e => cleanText(e.nama) === cleanText(nama));
const hrWa = n => String(n || '').replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628');

const _hrCalc = window.getCalculatedPayrollList;
window.getCalculatedPayrollList = function (s, e, d) {
  const store = hrStore();
  return _hrCalc(s, e, d).map(r => {
    const o = store[`${r.nama}|${s}|${e}`];
    if (!o) return r;
    const x = { ...r, ...o };
    const masuk = HR_F.slice(0, 8).reduce((t, [k]) => t + Number(x[k] || 0), 0);
    x.gajiBersih = Math.max(0, masuk - x.kasbon - x.bpjs - x.cicilan);
    return x;
  });
};

let _hrRows = [];
const hrPeriod = () => [$('slipStartDate')?.value, $('slipEndDate')?.value, $('slipFilterDept')?.value || 'ALL'];
const _hrRender = window.renderSlipPages;
window.renderSlipPages = function () {
  _hrRender();
  const c = $('slipPrintContainer');
  if (!c) return;
  let p = $('hrSlipPanel');
  if (!p) { p = document.createElement('div'); p.id = 'hrSlipPanel'; p.className = 'panel'; c.before(p); }
  _hrRows = window.getCalculatedPayrollList(...hrPeriod());
  p.innerHTML = '<div class="panel-title">Edit & Kirim Slip</div>' + _hrRows.map((r, i) =>
    `<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><span style="flex:1">${escapeHtml(r.nama)}<br><small>Rp ${formatNum(r.gajiBersih)}</small></span>
     <button class="btn" onclick="hrEdit(${i})">Edit</button><button class="btn btn-primary" onclick="hrImage(${i})">Kirim Gambar</button><button class="btn" onclick="hrSend(${i})">Teks</button></div><div id="hrForm${i}"></div>`).join('');
};

window.hrEdit = function (i) {
  const r = _hrRows[i];
  $('hrForm' + i).innerHTML = HR_F.map(([k, l]) =>
    `<label style="display:block;margin-bottom:6px">${l}<input type="number" inputmode="numeric" id="hr_${i}_${k}" value="${Number(r[k]) || 0}" style="width:100%;padding:8px"></label>`).join('') +
    `<button class="btn btn-primary" onclick="hrApply(${i})">Simpan</button> <button class="btn" onclick="hrReset(${i})">Kembalikan Hitungan Asli</button>`;
};
const hrKeyOf = i => { const [s, e] = hrPeriod(); return `${_hrRows[i].nama}|${s}|${e}`; };
window.hrApply = function (i) {
  const st = hrStore();
  st[hrKeyOf(i)] = Object.fromEntries(HR_F.map(([k]) => [k, Number($(`hr_${i}_${k}`).value) || 0]));
  hrSave(st); renderSlipPages(); showToast('Slip diperbarui.');
};
window.hrReset = function (i) { const st = hrStore(); delete st[hrKeyOf(i)]; hrSave(st); renderSlipPages(); };

window.hrSend = function (i) {
  const r = _hrRows[i], [s, e] = hrPeriod(), no = hrWa(hrEmp(r.nama)?.no_wa);
  if (!no) return showToast('Nomor WhatsApp belum diisi di Data Karyawan.');
  const baris = HR_F.filter(([k]) => Number(r[k])).map(([k, l]) => `${l}: Rp ${formatNum(r[k])}`);
  const teks = [`*SLIP GAJI - SARI KEDELE SUBANG*`, `Nama: ${r.nama}`, `Divisi: ${r.departemen || '-'}`, `Periode: ${formatDate(s)} s/d ${formatDate(e)}`, '', ...baris, '', `*Gaji Bersih: Rp ${formatNum(r.gajiBersih)}*`].join('\n');
  window.open(`https://wa.me/${no}?text=${encodeURIComponent(teks)}`, '_blank');
};

function hrRenderCards() {
  const list = (DB.masterSalary || []).filter(e => e.aktif !== false);
  $('content').innerHTML = `<div class="title">Data Karyawan</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">` +
    list.map((e, i) => `<div class="panel"><div style="font-weight:800;font-size:18px">${escapeHtml(e.nama)}</div>
      <div>ID: ${escapeHtml(String(e.no_absen ?? '-'))}</div><div>Divisi: ${escapeHtml(e.departemen || '-')}</div>
      <label>No. WhatsApp<input type="tel" id="hrNo${i}" value="${escapeHtml(e.no_wa || '')}" placeholder="08xxxxxxxxxx" style="width:100%;padding:8px;margin:4px 0 8px"></label>
      <button class="btn btn-primary" onclick="hrSaveNo('${escapeHtml(String(e.id))}',${i})">Simpan Nomor</button></div>`).join('') + '</div>';
}
window.hrSaveNo = async function (id, i) {
  const no = $('hrNo' + i).value.trim();
  const { error } = await db.from('master_salary').update({ no_wa: no }).eq('id', id);
  if (error) return showToast('Gagal: ' + error.message);
  const emp = DB.masterSalary.find(e => String(e.id) === id);
  if (emp) emp.no_wa = no;
  showToast('Nomor tersimpan.');
};

const _hrShow = window.showPage;
window.showPage = function (page) {
  _hrShow(page);
  if (page === 'datakaryawan') setTimeout(() => { hrRenderCards(); $('content').classList.add('active'); }, 90);
};

window.hrImage = async function (i) {
  const card = document.querySelectorAll('#slipPrintContainer .slip-card')[i];
  if (!card) return showToast('Slip tidak ditemukan.');
  const nama = _hrRows[i].nama;
  showToast('Menyiapkan gambar...');
  const canvas = await html2canvas(card, { scale: 2, backgroundColor: '#ffffff' });
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], `Slip_${nama}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: `Slip gaji ${nama}` }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  showToast('Gambar diunduh. Lampirkan lewat WhatsApp.');
};

// Slip gaji yang bisa diedit di bawah tiap kartu karyawan
let _hrS, _hrE, _hrCards = [];
const _hrBase = hrRenderCards;
hrRenderCards = function () {
  _hrBase();
  const t = today().slice(0, 7), [y, m] = t.split('-').map(Number);
  _hrS = _hrS || `${t}-01`;
  _hrE = _hrE || `${t}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const title = $('content').querySelector('.title');
  title.insertAdjacentHTML('afterend', `<div class="panel">Periode slip
    <input type="date" value="${_hrS}" onchange="_hrS=this.value;hrRenderCards()"> s/d
    <input type="date" value="${_hrE}" onchange="_hrE=this.value;hrRenderCards()"></div>`);
  const emps = (DB.masterSalary || []).filter(e => e.aktif !== false);
  const rows = window.getCalculatedPayrollList(_hrS, _hrE, 'ALL');
  const cards = title.parentElement.lastElementChild.children;
  _hrCards = emps.map(e => rows.find(r => cleanText(r.nama) === cleanText(e.nama)));
  _hrCards.forEach((r, i) => {
    if (!r) return;
    cards[i].insertAdjacentHTML('beforeend', `<details id="hrD${i}" style="margin-top:10px"><summary><b>Slip Gaji: Rp ${formatNum(r.gajiBersih)}</b></summary>` +
      HR_F.map(([k, l]) => `<label style="display:block;margin-top:6px">${l}<input type="number" inputmode="numeric" id="hrc_${i}_${k}" value="${Number(r[k]) || 0}" style="width:100%;padding:8px"></label>`).join('') +
      `<button class="btn btn-primary" style="margin-top:8px" onclick="hrCardSave(${i})">Simpan Slip</button> <button class="btn" onclick="hrCardReset(${i})">Hitungan Asli</button></details>`);
  });
};
const hrCardDone = (i, st, msg) => { hrSave(st); hrRenderCards(); $('hrD' + i).open = true; showToast(msg); };
window.hrCardSave = function (i) {
  const st = hrStore();
  st[`${_hrCards[i].nama}|${_hrS}|${_hrE}`] = Object.fromEntries(HR_F.map(([k]) => [k, Number($(`hrc_${i}_${k}`).value) || 0]));
  hrCardDone(i, st, 'Slip disimpan.');
};
window.hrCardReset = function (i) {
  const st = hrStore();
  delete st[`${_hrCards[i].nama}|${_hrS}|${_hrE}`];
  hrCardDone(i, st, 'Kembali ke hitungan asli.');
};

// Tombol kirim di slip pada kartu karyawan (angka yang sedang diketik ikut disimpan)
const hrLines = r => HR_F.filter(([k]) => Number(r[k])).map(([k, l]) => [l, `Rp ${formatNum(r[k])}`]);
const hrCardNow = i => {
  const o = Object.fromEntries(HR_F.map(([k]) => [k, Number($(`hrc_${i}_${k}`).value) || 0]));
  const st = hrStore(), key = `${_hrCards[i].nama}|${_hrS}|${_hrE}`;
  if (HR_F.some(([k]) => o[k] !== Number(_hrCards[i][k] || 0))) { st[key] = o; hrSave(st); }
  return window.getCalculatedPayrollList(_hrS, _hrE, 'ALL').find(r => r.nama === _hrCards[i].nama);
};
window.hrCardText = function (i) {
  const r = hrCardNow(i), no = hrWa($('hrNo' + i).value);
  if (!no) return showToast('Isi nomor WhatsApp dulu.');
  const teks = ['*SLIP GAJI - SARI KEDELE SUBANG*', `Nama: ${r.nama}`, `Divisi: ${r.departemen || '-'}`, `Periode: ${formatDate(_hrS)} s/d ${formatDate(_hrE)}`, '',
    ...hrLines(r).map(x => x.join(': ')), '', `*Gaji Bersih: Rp ${formatNum(r.gajiBersih)}*`].join('\n');
  window.open(`https://wa.me/${no}?text=${encodeURIComponent(teks)}`, '_blank');
};
window.hrCardImage = async function (i) {
  const r = hrCardNow(i);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:-9999px;top:0;width:390px;padding:20px;background:#fff;color:#000;font:14px sans-serif';
  const row = ([l, v]) => `<div style="display:flex;justify-content:space-between;margin:4px 0"><span>${l}</span><span>${v}</span></div>`;
  el.innerHTML = `<div style="text-align:center;font-weight:800">SLIP GAJI<br>SARI KEDELE SUBANG</div><hr>` +
    row(['Nama', escapeHtml(r.nama)]) + row(['Divisi', escapeHtml(r.departemen || '-')]) + row(['Periode', `${formatDate(_hrS)} s/d ${formatDate(_hrE)}`]) +
    '<hr>' + hrLines(r).map(row).join('') + '<hr><b>' + row(['Gaji Bersih', `Rp ${formatNum(r.gajiBersih)}`]) + '</b>';
  document.body.appendChild(el);
  showToast('Menyiapkan gambar...');
  let blob;
  try {
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
    blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
  } finally { el.remove(); }
  const file = new File([blob], `Slip_${r.nama}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  showToast('Gambar diunduh. Lampirkan lewat WhatsApp.');
};
const _hrCardsBase = hrRenderCards;
hrRenderCards = function () {
  _hrCardsBase();
  _hrCards.forEach((r, i) => {
    if (r) $('hrD' + i).insertAdjacentHTML('beforeend', `<div style="margin-top:8px"><button class="btn btn-primary" onclick="hrCardImage(${i})">Kirim Gambar</button> <button class="btn" onclick="hrCardText(${i})">Kirim Teks</button></div>`);
  });
};

// Ekspor rekap gaji ke Excel (termasuk angka hasil edit)
window.hrExport = function (s, e) {
  const rows = window.getCalculatedPayrollList(s, e, 'ALL');
  if (!rows.length) return showToast('Tidak ada data.');
  const head = ['No', 'Nama', 'Divisi', ...HR_F.map(f => f[1]), 'Gaji Bersih'];
  const data = rows.map((r, i) => [i + 1, r.nama, r.departemen || '-', ...HR_F.map(([k]) => Number(r[k]) || 0), Number(r.gajiBersih) || 0]);
  const total = ['', 'TOTAL', ''];
  for (let c = 3; c < head.length; c++) total.push(data.reduce((t, d) => t + d[c], 0));
  const ws = XLSX.utils.aoa_to_sheet([['REKAP GAJI - SARI KEDELE SUBANG'], [`Periode: ${formatDate(s)} s/d ${formatDate(e)}`], [], head, ...data, total]);
  ws['!cols'] = head.map((h, i) => ({ wch: i === 0 ? 5 : i === 1 ? 24 : 16 }));
  Object.keys(ws).forEach(a => { if (a[0] !== '!' && typeof ws[a].v === 'number' && !a.startsWith('A')) ws[a].z = '#,##0'; });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Gaji');
  XLSX.writeFile(wb, `Rekap_Gaji_${s}_${e}.xlsx`);
};
const _hrCardsExp = hrRenderCards;
hrRenderCards = function () {
  _hrCardsExp();
  const box = $('content').querySelector('.panel');
  box.insertAdjacentHTML('beforeend', ' <button class="btn btn-primary" onclick="hrExport(_hrS,_hrE)">Ekspor Excel</button>');
};
const _hrRenderExp = window.renderSlipPages;
window.renderSlipPages = function () {
  _hrRenderExp();
  $('hrSlipPanel')?.querySelector('.panel-title')?.insertAdjacentHTML('afterend',
    '<button class="btn btn-primary" style="margin-bottom:10px" onclick="hrExport(...hrPeriod().slice(0,2))">Ekspor Rekap Excel</button>');
};

// Input kasbon banyak karyawan sekaligus
const _hrKasbon = window.renderKasbonTable;
window.renderKasbonTable = function () {
  _hrKasbon();
  const form = $('kasbonForm');
  if (!form || $('hrBulk')) return;
  const names = (DB.masterSalary || []).filter(e => e.aktif !== false).map(e => e.nama);
  form.closest('.panel').insertAdjacentHTML('beforebegin', `<div class="panel" id="hrBulk">
    <div class="panel-title">Input Kasbon Sekaligus</div>
    <label>Tanggal<input type="date" id="hrBulkTgl" value="${today()}" style="width:100%;padding:8px"></label>
    <label>Keterangan<input type="text" id="hrBulkKet" placeholder="Keperluan..." style="width:100%;padding:8px;margin-bottom:10px"></label>
    ${names.map(n => `<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><span style="flex:1">${escapeHtml(n)}</span>
      <input type="number" inputmode="numeric" class="hrBulkNom" data-nama="${escapeHtml(n)}" placeholder="0" style="width:45%;padding:8px"></div>`).join('')}
    <button class="btn btn-primary" id="hrBulkBtn" onclick="hrBulkSave()">Simpan Semua</button></div>`);
};
window.hrBulkSave = async function () {
  const tanggal = $('hrBulkTgl').value, keterangan = $('hrBulkKet').value.trim() || '-';
  const data = [...document.querySelectorAll('.hrBulkNom')].filter(x => Number(x.value) > 0)
    .map(x => ({ tanggal, nama: x.dataset.nama, nominal: Number(x.value), keterangan }));
  if (!tanggal || !data.length) return showToast('Isi tanggal dan minimal satu nominal.');
  $('hrBulkBtn').disabled = true;
  const { error } = await db.from('advances').insert(data);
  if (error) { $('hrBulkBtn').disabled = false; return showToast('Gagal: ' + error.message); }
  showToast(`${data.length} kasbon tersimpan.`);
  loadData('payroll');
};

// Unggah kasbon dari Excel
let _hrXls = [];
const _hrKasbon2 = window.renderKasbonTable;
window.renderKasbonTable = function () {
  _hrKasbon2();
  const bulk = $('hrBulk');
  if (!bulk || $('hrXlsPanel')) return;
  bulk.insertAdjacentHTML('beforebegin', `<div class="panel" id="hrXlsPanel"><div class="panel-title">Unggah Kasbon dari Excel</div>
    <button class="btn" onclick="hrTemplate()">Unduh Template</button>
    <input type="file" accept=".xlsx,.xls,.csv" onchange="hrReadXls(this)" style="display:block;margin:10px 0"><div id="hrXlsInfo"></div></div>`);
};
window.hrTemplate = function () {
  const names = (DB.masterSalary || []).filter(e => e.aktif !== false).map(e => [today(), e.nama, '', '']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['Tanggal', 'Nama', 'Nominal', 'Keterangan'], ...names]);
  ws['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 14 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Kasbon');
  XLSX.writeFile(wb, 'Template_Kasbon.xlsx');
};
const hrTgl = v => {
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = String(v).trim(), m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s;
  const d = new Date(iso);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !isNaN(d) && d.toISOString().startsWith(iso) ? iso : '';
};
window.hrReadXls = async function (input) {
  const file = input.files[0];
  if (!file) return;
  let rows;
  try {
    const wb = XLSX.read(await file.arrayBuffer());
    rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  } catch (e) { return showToast('File tidak bisa dibaca.'); }
  const kunci = r => [String(r.tanggal).slice(0, 10), cleanText(r.nama), Number(r.nominal), r.keterangan || '-'].join('|');
  const ada = new Set((DB.advances || []).map(kunci)), salah = [];
  let dobel = 0;
  _hrXls = [];
  rows.forEach((r, i) => {
    if (r.Nominal === '') return;
    const emp = hrEmp(r.Nama), tanggal = hrTgl(r.Tanggal), nominal = Number(r.Nominal);
    if (!emp || !tanggal || !(nominal > 0)) return salah.push(`Baris ${i + 2}: ${!emp ? 'nama tidak dikenal' : !tanggal ? 'tanggal salah' : 'nominal salah'}`);
    const data = { tanggal, nama: emp.nama, nominal, keterangan: String(r.Keterangan || '-') };
    if (ada.has(kunci(data))) dobel++; else _hrXls.push(data);
  });
  const total = _hrXls.reduce((t, d) => t + d.nominal, 0);
  $('hrXlsInfo').innerHTML = `<p><b>${_hrXls.length} kasbon, total Rp ${formatNum(total)}</b><br>${dobel} sudah pernah tercatat (dilewati)</p>` +
    _hrXls.map(d => `<div>${d.tanggal} · ${escapeHtml(d.nama)} · Rp ${formatNum(d.nominal)}</div>`).join('') +
    salah.map(x => `<div style="color:#dc2626">${x}</div>`).join('') +
    (_hrXls.length ? '<button class="btn btn-primary" id="hrXlsBtn" style="margin-top:10px" onclick="hrXlsSave()">Masukkan ke Kasbon</button>' : '');
  input.value = '';
};
window.hrXlsSave = async function () {
  $('hrXlsBtn').disabled = true;
  const { error } = await db.from('advances').insert(_hrXls);
  if (error) { $('hrXlsBtn').disabled = false; return showToast('Gagal: ' + error.message); }
  showToast(`${_hrXls.length} kasbon masuk.`);
  loadData('payroll');
};
