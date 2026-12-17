// 서울 UTC+9 오늘 날짜 (YYYY-MM-DD)
function seoulToday() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const seoul = new Date(utc + 9 * 3600000);
  return seoul.toISOString().slice(0, 10);
}

// 서울 기준 연월 (offsetMonths: 0=이번달, -1=저번달)
function seoulYearMonth(offsetMonths) {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const seoul = new Date(utc + 9 * 3600000);
  seoul.setDate(1);
  seoul.setMonth(seoul.getMonth() + offsetMonths);
  return seoul.toISOString().slice(0, 7);
}

// 연월 → 시작/끝 날짜
function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const last = new Date(y, m, 0).toISOString().slice(0, 10);
  return { from: first, to: last };
}

const fmt = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';

let allData = [];
let dateFrom = '';
let dateTo = '';
let editModal = null;
let selectedIds = new Set();

// 초기화: 이번달로 설정
(function init() {
  const range = monthRange(seoulYearMonth(0));
  dateFrom = range.from;
  dateTo = range.to;
})();

// 날짜 버튼 활성화
function setActiveBtn(id) {
  document.querySelectorAll('.date-btn').forEach(b => b.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

// 날짜 버튼 이벤트
document.getElementById('btn-week').addEventListener('click', () => {
  const today = seoulToday();
  const d = new Date(today);
  d.setDate(d.getDate() - 6);
  dateFrom = d.toISOString().slice(0, 10);
  dateTo = today;
  document.getElementById('custom-date-range').classList.add('d-none');
  setActiveBtn('btn-week');
  loadHistory();
});

document.getElementById('btn-this-month').addEventListener('click', () => {
  const range = monthRange(seoulYearMonth(0));
  dateFrom = range.from;
  dateTo = range.to;
  document.getElementById('custom-date-range').classList.add('d-none');
  setActiveBtn('btn-this-month');
  loadHistory();
});

document.getElementById('btn-last-month').addEventListener('click', () => {
  const range = monthRange(seoulYearMonth(-1));
  dateFrom = range.from;
  dateTo = range.to;
  document.getElementById('custom-date-range').classList.add('d-none');
  setActiveBtn('btn-last-month');
  loadHistory();
});

document.getElementById('btn-custom').addEventListener('click', () => {
  const customDiv = document.getElementById('custom-date-range');
  customDiv.classList.remove('d-none');
  document.getElementById('date-from').value = dateFrom;
  document.getElementById('date-to').value = dateTo;
  setActiveBtn('btn-custom');
});

document.getElementById('btn-search').addEventListener('click', () => {
  const f = document.getElementById('date-from').value;
  const t = document.getElementById('date-to').value;
  if (!f || !t) { alert('날짜를 입력해 주세요.'); return; }
  if (f > t) { alert('시작일이 종료일보다 늦습니다.'); return; }
  dateFrom = f;
  dateTo = t;
  loadHistory();
});

// 데이터 로드
async function loadHistory() {
  const url = `/api/activations?date_from=${dateFrom}&date_to=${dateTo}`;
  try {
    allData = await fetch(url).then(r => r.json());
  } catch (e) {
    allData = [];
  }
  selectedIds.clear();
  updateSelectionUI();
  applyFilters();
}

// 칼럼 필터 적용 (클라이언트 사이드)
function applyFilters() {
  const filters = [];
  document.querySelectorAll('.col-filter').forEach(el => {
    const val = el.value.trim();
    if (val !== '') {
      filters.push({
        col: el.dataset.col,
        val: val,
        exact: el.dataset.exact === 'true'
      });
    }
  });

  const filtered = allData.filter(row => {
    return filters.every(({ col, val, exact }) => {
      const cell = String(row[col] ?? '');
      if (exact) return cell === val;
      return cell.toLowerCase().includes(val.toLowerCase());
    });
  });

  renderTable(filtered);
}

// 선택 UI 업데이트 (버튼 표시/숨김, 전체선택 체크박스 상태)
function updateSelectionUI(visibleIds) {
  const count = selectedIds.size;
  const btn = document.getElementById('delete-selected-btn');
  const countEl = document.getElementById('selected-count');
  const selectAll = document.getElementById('select-all');

  btn.classList.toggle('d-none', count === 0);
  countEl.textContent = count;

  if (selectAll && visibleIds) {
    if (visibleIds.length === 0) {
      selectAll.checked = false;
      selectAll.indeterminate = false;
    } else {
      const checkedCount = visibleIds.filter(id => selectedIds.has(id)).length;
      selectAll.checked = checkedCount === visibleIds.length;
      selectAll.indeterminate = checkedCount > 0 && checkedCount < visibleIds.length;
    }
  }
}

// 테이블 렌더링
function renderTable(rows) {
  const tbody = document.getElementById('history-body');
  const tfoot = document.getElementById('history-foot');
  const visibleIds = rows.map(r => r.id);

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="14" class="text-center py-4 text-muted">내역 없음</td></tr>';
    tfoot.innerHTML = '';
    updateSummary(0, 0, 0);
    updateSelectionUI([]);
    return;
  }

  let totalSett = 0, totalAft = 0;
  tbody.innerHTML = rows.map((r, i) => {
    totalSett += r.settlement || 0;
    totalAft += r.after_tax || 0;
    const checked = selectedIds.has(r.id) ? 'checked' : '';
    return `
    <tr data-id="${r.id}" class="${selectedIds.has(r.id) ? 'table-active' : ''}">
      <td><input type="checkbox" class="form-check-input row-check" data-id="${r.id}" ${checked}></td>
      <td>${i + 1}</td>
      <td>${r.activation_date || ''}</td>
      <td>${r.store || ''}</td>
      <td>${r.employee || ''}</td>
      <td><span class="badge ${r.carrier === 'SK' ? 'bg-danger' : r.carrier === 'KT' ? 'bg-primary' : 'bg-secondary'}">${r.carrier || ''}</span></td>
      <td>${r.customer_name || ''}</td>
      <td><span class="badge bg-light text-dark border">${r.activation_type || ''}</span></td>
      <td class="text-truncate" style="max-width:130px" title="${r.device_model || ''}">${r.device_model || ''}</td>
      <td class="text-truncate" style="max-width:120px">${r.plan || ''}</td>
      <td class="text-end fw-semibold text-success">${Number(r.settlement || 0).toLocaleString('ko-KR')}</td>
      <td class="text-end">${Number(r.after_tax || 0).toLocaleString('ko-KR')}</td>
      <td><span class="badge ${r.is_mvno ? 'bg-warning text-dark' : 'bg-info text-white'}">${r.is_mvno ? '알뜰폰' : '모바일'}</span></td>
      <td><button class="btn btn-xs btn-outline-secondary edit-btn" data-id="${r.id}">수정</button></td>
    </tr>`;
  }).join('');

  tfoot.innerHTML = `
    <tr>
      <td colspan="10" class="text-end">합계 (${rows.length}건)</td>
      <td class="text-end text-success">${totalSett.toLocaleString('ko-KR')}</td>
      <td class="text-end">${totalAft.toLocaleString('ko-KR')}</td>
      <td colspan="2"></td>
    </tr>`;

  updateSummary(rows.length, totalSett, totalAft);
  updateSelectionUI(visibleIds);

  // 행 체크박스 이벤트
  tbody.querySelectorAll('.row-check').forEach(cb => {
    cb.addEventListener('change', () => {
      const id = parseInt(cb.dataset.id);
      if (cb.checked) selectedIds.add(id);
      else selectedIds.delete(id);
      cb.closest('tr').classList.toggle('table-active', cb.checked);
      updateSelectionUI(visibleIds);
    });
  });

  // 수정 버튼
  tbody.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEdit(parseInt(btn.dataset.id));
    });
  });
}

function updateSummary(count, settlement, aftertax) {
  const div = document.getElementById('history-summary');
  div.style.removeProperty('display');
  document.getElementById('sum-count').textContent = count + '건';
  document.getElementById('sum-settlement').textContent = fmt(settlement);
  document.getElementById('sum-aftertax').textContent = fmt(aftertax);
}

// 전체 선택 체크박스
document.getElementById('select-all').addEventListener('change', (e) => {
  const checked = e.target.checked;
  document.querySelectorAll('.row-check').forEach(cb => {
    const id = parseInt(cb.dataset.id);
    cb.checked = checked;
    cb.closest('tr').classList.toggle('table-active', checked);
    if (checked) selectedIds.add(id);
    else selectedIds.delete(id);
  });
  updateSelectionUI(Array.from(document.querySelectorAll('.row-check')).map(cb => parseInt(cb.dataset.id)));
});

// 선택 삭제
document.getElementById('delete-selected-btn').addEventListener('click', async () => {
  const ids = Array.from(selectedIds);
  if (!ids.length) return;
  if (!confirm(`선택한 ${ids.length}건을 삭제하시겠습니까?`)) return;
  await fetch('/api/activations/bulk', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  selectedIds.clear();
  loadHistory();
});

// 칼럼 필터 실시간 반응
document.querySelectorAll('.col-filter').forEach(el => {
  el.addEventListener('input', applyFilters);
  el.addEventListener('change', applyFilters);
});

// 수정 모달 열기
async function loadEditDropdowns() {
  const [employees, stores] = await Promise.all([
    fetch('/api/employees').then(r => r.json()),
    fetch('/api/stores').then(r => r.json())
  ]);
  const empSel = document.getElementById('edit-employee');
  const storeSel = document.getElementById('edit-store');
  const curEmp = empSel.value;
  const curStore = storeSel.value;
  empSel.innerHTML = employees.map(e => `<option value="${e.name}">${e.name}</option>`).join('');
  storeSel.innerHTML = stores.map(s => `<option value="${s.name}">${s.name}</option>`).join('');
  empSel.value = curEmp;
  storeSel.value = curStore;
}

async function openEdit(id) {
  await loadEditDropdowns();
  const r = await fetch(`/api/activations/${id}`).then(res => res.json());
  document.getElementById('edit-id').value = r.id;
  document.getElementById('edit-store').value = r.store || '';
  document.getElementById('edit-employee').value = r.employee || '';
  document.getElementById('edit-activation-date').value = r.activation_date || '';
  document.getElementById('edit-carrier').value = r.carrier || '';
  document.getElementById('edit-customer-name').value = r.customer_name || '';
  document.getElementById('edit-activation-type').value = r.activation_type || '';
  document.getElementById('edit-device-model').value = r.device_model || '';
  document.getElementById('edit-plan').value = r.plan || '';
  document.getElementById('edit-settlement').value = r.settlement || 0;
  document.getElementById('edit-after-tax').value = r.after_tax || 0;
  document.getElementById('edit-payback').value = r.payback || 0;
  document.getElementById('edit-memo').value = r.memo || '';
  if (!editModal) editModal = new bootstrap.Modal(document.getElementById('editModal'));
  editModal.show();
}

document.getElementById('save-edit-btn').addEventListener('click', async () => {
  const id = document.getElementById('edit-id').value;
  const data = {
    store: document.getElementById('edit-store').value,
    employee: document.getElementById('edit-employee').value,
    activation_date: document.getElementById('edit-activation-date').value,
    carrier: document.getElementById('edit-carrier').value,
    customer_name: document.getElementById('edit-customer-name').value,
    activation_type: document.getElementById('edit-activation-type').value,
    device_model: document.getElementById('edit-device-model').value,
    plan: document.getElementById('edit-plan').value,
    settlement: parseInt(document.getElementById('edit-settlement').value) || 0,
    after_tax: parseInt(document.getElementById('edit-after-tax').value) || 0,
    payback: parseInt(document.getElementById('edit-payback').value) || 0,
    memo: document.getElementById('edit-memo').value,
  };
  await fetch(`/api/activations/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  editModal.hide();
  loadHistory();
});

document.getElementById('delete-btn').addEventListener('click', async () => {
  const id = document.getElementById('edit-id').value;
  if (!confirm('이 내역을 삭제하시겠습니까?')) return;
  await fetch(`/api/activations/${id}`, { method: 'DELETE' });
  editModal.hide();
  loadHistory();
});

// 엑셀 임포트
document.getElementById('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/import', { method: 'POST', body: fd }).then(r => r.json());
  const toastBody = document.getElementById('import-toast-body');
  const toast = new bootstrap.Toast(document.getElementById('import-toast'));
  let msg = `${res.inserted}건 임포트 완료`;
  if (res.skipped) msg += ` · 중복 ${res.skipped}건 스킵`;
  if (res.errors?.length) msg += ` · 오류 ${res.errors.length}건`;
  toastBody.textContent = msg;
  toast.show();
  e.target.value = '';
  loadHistory();
});

// 엑셀 출력 (현재 날짜 범위의 연월 기준)
document.getElementById('export-btn').addEventListener('click', () => {
  const ym = dateFrom.slice(0, 7);
  window.location.href = `/api/export/${ym}`;
});

// 최초 로드
loadHistory();
