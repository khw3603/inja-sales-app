let editEmployeeModal, editStoreModal;

// ── 직원 ──
async function loadEmployees() {
  const rows = await fetch('/api/employees').then(r => r.json());
  const tbody = document.getElementById('employee-body');
  tbody.innerHTML = rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td class="fw-semibold">${r.name}</td>
      <td><span class="text-muted small">${r.sort_order}</span></td>
      <td>
        <button class="btn btn-xs btn-outline-secondary edit-emp-btn"
          data-id="${r.id}" data-name="${r.name}" data-order="${r.sort_order}">수정</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="4" class="text-center text-muted py-3">등록된 직원 없음</td></tr>';

  tbody.querySelectorAll('.edit-emp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('edit-employee-id').value = btn.dataset.id;
      document.getElementById('edit-employee-name').value = btn.dataset.name;
      document.getElementById('edit-employee-order').value = btn.dataset.order;
      if (!editEmployeeModal) editEmployeeModal = new bootstrap.Modal(document.getElementById('editEmployeeModal'));
      editEmployeeModal.show();
    });
  });
}

document.getElementById('save-employee-btn').addEventListener('click', async () => {
  const name = document.getElementById('new-employee-name').value.trim();
  const order = parseInt(document.getElementById('new-employee-order').value) || 0;
  const errEl = document.getElementById('employee-add-error');
  if (!name) { errEl.textContent = '이름을 입력하세요'; errEl.classList.remove('d-none'); return; }
  const res = await fetch('/api/employees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, sort_order: order })
  });
  if (res.ok) {
    bootstrap.Modal.getInstance(document.getElementById('addEmployeeModal')).hide();
    document.getElementById('new-employee-name').value = '';
    errEl.classList.add('d-none');
    loadEmployees();
  } else {
    const data = await res.json();
    errEl.textContent = data.error || '오류가 발생했습니다';
    errEl.classList.remove('d-none');
  }
});

document.getElementById('update-employee-btn').addEventListener('click', async () => {
  const id = document.getElementById('edit-employee-id').value;
  await fetch(`/api/employees/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('edit-employee-name').value,
      sort_order: parseInt(document.getElementById('edit-employee-order').value) || 0,
    })
  });
  editEmployeeModal.hide();
  loadEmployees();
});

document.getElementById('delete-employee-btn').addEventListener('click', async () => {
  if (!confirm('이 직원을 삭제하시겠습니까?')) return;
  const id = document.getElementById('edit-employee-id').value;
  await fetch(`/api/employees/${id}`, { method: 'DELETE' });
  editEmployeeModal.hide();
  loadEmployees();
});

// ── 접수처 ──
async function loadStores() {
  const rows = await fetch('/api/stores').then(r => r.json());
  const tbody = document.getElementById('store-body');
  tbody.innerHTML = rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td class="fw-semibold">${r.name}</td>
      <td><span class="text-muted small">${r.sort_order}</span></td>
      <td>
        <button class="btn btn-xs btn-outline-secondary edit-store-btn"
          data-id="${r.id}" data-name="${r.name}" data-order="${r.sort_order}">수정</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="4" class="text-center text-muted py-3">등록된 접수처 없음</td></tr>';

  tbody.querySelectorAll('.edit-store-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('edit-store-id').value = btn.dataset.id;
      document.getElementById('edit-store-name').value = btn.dataset.name;
      document.getElementById('edit-store-order').value = btn.dataset.order;
      if (!editStoreModal) editStoreModal = new bootstrap.Modal(document.getElementById('editStoreModal'));
      editStoreModal.show();
    });
  });
}

document.getElementById('save-store-btn').addEventListener('click', async () => {
  const name = document.getElementById('new-store-name').value.trim();
  const order = parseInt(document.getElementById('new-store-order').value) || 0;
  const errEl = document.getElementById('store-add-error');
  if (!name) { errEl.textContent = '매장명을 입력하세요'; errEl.classList.remove('d-none'); return; }
  const res = await fetch('/api/stores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, sort_order: order })
  });
  if (res.ok) {
    bootstrap.Modal.getInstance(document.getElementById('addStoreModal')).hide();
    document.getElementById('new-store-name').value = '';
    errEl.classList.add('d-none');
    loadStores();
  } else {
    const data = await res.json();
    errEl.textContent = data.error || '오류가 발생했습니다';
    errEl.classList.remove('d-none');
  }
});

document.getElementById('update-store-btn').addEventListener('click', async () => {
  const id = document.getElementById('edit-store-id').value;
  await fetch(`/api/stores/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('edit-store-name').value,
      sort_order: parseInt(document.getElementById('edit-store-order').value) || 0,
    })
  });
  editStoreModal.hide();
  loadStores();
});

document.getElementById('delete-store-btn').addEventListener('click', async () => {
  if (!confirm('이 접수처를 삭제하시겠습니까?')) return;
  const id = document.getElementById('edit-store-id').value;
  await fetch(`/api/stores/${id}`, { method: 'DELETE' });
  editStoreModal.hide();
  loadStores();
});

loadEmployees();
loadStores();
