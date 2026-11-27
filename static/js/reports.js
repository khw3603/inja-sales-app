const fmt = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';
const mp = document.getElementById('month-picker');
mp.value = new Date().toISOString().slice(0, 7);

async function loadReport() {
  const ym = mp.value;
  const [monthly, rows] = await Promise.all([
    fetch(`/api/stats/monthly?year_month=${ym}`).then(r => r.json()),
    fetch(`/api/activations?year_month=${ym}&is_mvno=0`).then(r => r.json()),
  ]);

  const s = monthly.summary;
  document.getElementById('rpt-count').textContent = (s.total_count || 0) + '건';
  document.getElementById('rpt-mobile').textContent = s.mobile_count || 0;
  document.getElementById('rpt-mvno').textContent = s.mvno_count || 0;
  document.getElementById('rpt-settlement').textContent = fmt(s.total_settlement);
  document.getElementById('rpt-aftertax').textContent = fmt(s.total_after_tax);
  document.getElementById('rpt-accessories').textContent = fmt(s.total_accessories);

  function renderTable(tbodyId, data, cols) {
    const tbody = document.getElementById(tbodyId);
    tbody.innerHTML = data.map(d => `
      <tr>${cols.map(c => {
        if (c === 'total') return `<td class="text-end">${fmt(d[c])}</td>`;
        if (c === 'count') return `<td class="text-end">${Number(d[c]||0).toLocaleString('ko-KR')}건</td>`;
        return `<td>${d[c] || '-'}</td>`;
      }).join('')}</tr>
    `).join('') || '<tr><td colspan="3" class="text-center text-muted">데이터 없음</td></tr>';
  }

  renderTable('rpt-employee', monthly.by_employee, ['employee','count','total']);
  renderTable('rpt-carrier', monthly.by_carrier, ['carrier','count','total']);
  renderTable('rpt-store', monthly.by_store, ['store','count','total']);

  const rptType = document.getElementById('rpt-type');
  rptType.innerHTML = monthly.by_type.map(t =>
    `<tr><td>${t.activation_type || '-'}</td><td class="text-end">${Number(t.count||0).toLocaleString('ko-KR')}건</td></tr>`
  ).join('') || '<tr><td colspan="2" class="text-center text-muted">데이터 없음</td></tr>';

  // 상세 내역
  let totalSett = 0, totalAft = 0;
  const detail = document.getElementById('rpt-detail');
  detail.innerHTML = rows.map((r, i) => {
    totalSett += r.settlement || 0;
    totalAft += r.after_tax || 0;
    return `
      <tr>
        <td>${i+1}</td>
        <td>${r.activation_date || ''}</td>
        <td>${r.store || ''}</td>
        <td>${r.employee || ''}</td>
        <td>${r.carrier || ''}</td>
        <td>${r.customer_name || ''}</td>
        <td>${r.activation_type || ''}</td>
        <td class="text-truncate" style="max-width:120px">${r.device_model || ''}</td>
        <td class="text-end">${Number(r.settlement||0).toLocaleString('ko-KR')}</td>
        <td class="text-end">${Number(r.after_tax||0).toLocaleString('ko-KR')}</td>
      </tr>`;
  }).join('') || '<tr><td colspan="10" class="text-center text-muted py-3">내역 없음</td></tr>';

  document.getElementById('rpt-detail-foot').innerHTML = `
    <tr>
      <td colspan="8" class="text-end">합계</td>
      <td class="text-end text-success">${totalSett.toLocaleString('ko-KR')}</td>
      <td class="text-end">${totalAft.toLocaleString('ko-KR')}</td>
    </tr>`;
}

document.getElementById('export-btn').addEventListener('click', () => {
  window.location.href = `/api/export/${mp.value}`;
});

mp.addEventListener('change', loadReport);
loadReport();
