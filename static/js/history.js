const fmt = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';
const mp = document.getElementById('month-picker');
mp.value = new Date().toISOString().slice(0, 7);

let currentEditId = null;
let editModal = null;

async function loadHistory() {
  const ym = mp.value;
  const mvno = document.getElementById('filter-mvno').value;
  let url = `/api/activations?year_month=${ym}`;
  if (mvno !== '') url += `&is_mvno=${mvno}`;
  const rows = await fetch(url).then(r => r.json());

  const tbody = document.getElementById('history-body');
  const tfoot = document.getElementById('history-foot');

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="13" class="text-center py-4 text-muted">내역 없음</td></tr>';
    tfoot.innerHTML = '';
    updateSummary(0, 0, 0);
    return;
  }

  let totalSett = 0, totalAft = 0;
  tbody.innerHTML = rows.map((r, i) => {
    totalSett += r.settlement || 0;
    totalAft += r.after_tax || 0;
    return `
    <tr class="cursor-pointer" data-id="${r.id}" style="cursor:pointer">
      <td>${i + 1}</td>
      <td>${r.activation_date || ''}</td>
      <td>${r.store || ''}</td>
      <td>${r.employee || ''}</td>
      <td><span class="badge ${r.carrier==='SK'?'bg-danger':r.carrier==='KT'?'bg-primary':'bg-secondary'}">${r.carrier || ''}</span></td>
      <td>${r.customer_name || ''}</td>
      <td><span class="badge bg-light text-dark border">${r.activation_type || ''}</span></td>
      <td class="text-truncate" style="max-width:130px" title="${r.device_model||''}">${r.device_model || ''}</td>
      <td class="text-truncate" style="max-width:120px">${r.plan || ''}</td>
      <td class="text-end fw-semibold text-success">${Number(r.settlement||0).toLocaleString('ko-KR')}</td>
      <td class="text-end">${Number(r.after_tax||0).toLocaleString('ko-KR')}</td>
      <td><span class="badge ${r.is_mvno ? 'bg-warning text-dark' : 'bg-info text-white'}">${r.is_mvno ? '알뜰폰' : '모바일'}</span></td>
      <td><button class="btn btn-xs btn-outline-secondary edit-btn" data-id="${r.id}">수정</button></td>
    </tr>`;
  }).join('');

  tfoot.innerHTML = `
    <tr>
      <td colspan="9" class="text-end">합계 (${rows.length}건)</td>
      <td class="text-end text-success">${totalSett.toLocaleString('ko-KR')}</td>
      <td class="text-end">${totalAft.toLocaleString('ko-KR')}</td>
      <td colspan="2"></td>
    </tr>`;

  updateSummary(rows.length, totalSett, totalAft);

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

async function openEdit(id) {
  currentEditId = id;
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
  toastBody.textContent = `${res.inserted}건 임포트 완료` + (res.errors.length ? ` (오류 ${res.errors.length}건)` : '');
  toast.show();
  e.target.value = '';
  loadHistory();
});

// 엑셀 출력
document.getElementById('export-btn').addEventListener('click', () => {
  const ym = mp.value;
  window.location.href = `/api/export/${ym}`;
});

mp.addEventListener('change', loadHistory);
document.getElementById('filter-mvno').addEventListener('change', loadHistory);
loadHistory();
