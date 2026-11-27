const fmt = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';
const fmtN = (n) => Number(n || 0).toLocaleString('ko-KR');

let chartDaily = null, chartCarrier = null, chartType = null;

function getYearMonth() {
  return document.getElementById('month-picker').value;
}

async function loadDashboard() {
  const ym = getYearMonth();
  const [monthly, daily] = await Promise.all([
    fetch(`/api/stats/monthly?year_month=${ym}`).then(r => r.json()),
    fetch(`/api/stats/daily?year_month=${ym}`).then(r => r.json()),
  ]);

  const s = monthly.summary;
  document.getElementById('kpi-count').textContent = fmtN(s.total_count) + '건';
  document.getElementById('kpi-count-sub').textContent =
    `모바일 ${s.mobile_count}건 / 알뜰폰 ${s.mvno_count}건`;
  document.getElementById('kpi-settlement').textContent = fmt(s.total_settlement);
  document.getElementById('kpi-aftertax').textContent = fmt(s.total_after_tax);

  if (monthly.target) {
    const t = monthly.target;
    const pct = t.target_amount > 0
      ? Math.round((s.total_settlement / t.target_amount) * 100) : 0;
    document.getElementById('kpi-goal').textContent = pct + '%';
    document.getElementById('kpi-goal-sub').innerHTML =
      `<div class="goal-progress"><div class="goal-progress-bar" style="width:${Math.min(pct,100)}%"></div></div>`;
  } else {
    document.getElementById('kpi-goal').textContent = '미설정';
    document.getElementById('kpi-goal-sub').textContent = '목표를 설정하세요';
  }

  // 일별 차트
  const labels = daily.map(d => d.activation_date.slice(5));
  const counts = daily.map(d => d.count);
  const ctx1 = document.getElementById('chart-daily').getContext('2d');
  if (chartDaily) chartDaily.destroy();
  chartDaily = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: '개통 건수',
        data: counts,
        backgroundColor: 'rgba(76,115,212,0.75)',
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } }
      }
    }
  });

  // 통신사 도넛
  const carriers = monthly.by_carrier;
  const ctx2 = document.getElementById('chart-carrier').getContext('2d');
  if (chartCarrier) chartCarrier.destroy();
  chartCarrier = new Chart(ctx2, {
    type: 'doughnut',
    data: {
      labels: carriers.map(c => c.carrier || '미입력'),
      datasets: [{
        data: carriers.map(c => c.count),
        backgroundColor: ['#e74c3c','#3498db','#2ecc71','#9b59b6','#f39c12'],
        borderWidth: 2,
      }]
    },
    options: {
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11 } } }
      }
    }
  });

  // 개통종류 도넛
  const types = monthly.by_type;
  const ctx3 = document.getElementById('chart-type').getContext('2d');
  if (chartType) chartType.destroy();
  chartType = new Chart(ctx3, {
    type: 'doughnut',
    data: {
      labels: types.map(t => t.activation_type || '미입력'),
      datasets: [{
        data: types.map(t => t.count),
        backgroundColor: ['#4c73d4','#2ecc71','#f39c12'],
        borderWidth: 2,
      }]
    },
    options: {
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11 } } }
      }
    }
  });

  // 직원별 실적
  const empDiv = document.getElementById('employee-stats');
  const empData = monthly.by_employee;
  const maxCount = Math.max(...empData.map(e => e.count), 1);
  empDiv.innerHTML = empData.map(e => `
    <div class="emp-stat-row">
      <div>
        <div class="fw-semibold">${e.employee || '미입력'}</div>
        <div class="emp-bar" style="width:${Math.round(e.count/maxCount*100)}%"></div>
      </div>
      <div class="text-end">
        <div class="fw-bold">${fmtN(e.count)}건</div>
        <div class="text-muted small">${fmt(e.total)}</div>
      </div>
    </div>
  `).join('') || '<p class="text-muted text-center py-3">데이터 없음</p>';

  // 최근 개통
  const rows = await fetch(`/api/activations?year_month=${ym}`).then(r => r.json());
  const recent = rows.slice(-5).reverse();
  const tbody = document.getElementById('recent-table');
  tbody.innerHTML = recent.map(r => `
    <tr>
      <td>${r.activation_date || ''}</td>
      <td>${r.store || ''}</td>
      <td>${r.employee || ''}</td>
      <td><span class="badge ${r.carrier==='SK'?'bg-danger':r.carrier==='KT'?'bg-primary':'bg-secondary'}">${r.carrier || ''}</span></td>
      <td>${r.customer_name || ''}</td>
      <td><span class="badge bg-light text-dark">${r.activation_type || ''}</span></td>
      <td class="text-truncate" style="max-width:120px">${r.device_model || ''}</td>
      <td class="text-end fw-semibold text-success">${fmtN(r.settlement)}원</td>
    </tr>
  `).join('') || '<tr><td colspan="8" class="text-center text-muted py-3">내역 없음</td></tr>';
}

// 목표 설정
document.getElementById('set-target-btn').addEventListener('click', async () => {
  const ym = getYearMonth();
  const stats = await fetch(`/api/stats/monthly?year_month=${ym}`).then(r => r.json());
  if (stats.target) {
    document.getElementById('target-count').value = stats.target.target_count;
    document.getElementById('target-amount').value = stats.target.target_amount;
  }
  new bootstrap.Modal(document.getElementById('targetModal')).show();
});

document.getElementById('save-target-btn').addEventListener('click', async () => {
  await fetch('/api/targets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      year_month: getYearMonth(),
      target_count: parseInt(document.getElementById('target-count').value) || 0,
      target_amount: parseInt(document.getElementById('target-amount').value) || 0,
    })
  });
  bootstrap.Modal.getInstance(document.getElementById('targetModal')).hide();
  loadDashboard();
});

// 초기화
const mp = document.getElementById('month-picker');
mp.value = new Date().toISOString().slice(0, 7);
mp.addEventListener('change', loadDashboard);
loadDashboard();
