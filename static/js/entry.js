let currentTab = 'mobile';

// ── 드롭다운 동적 로딩 ──
async function loadDropdowns() {
  const [employees, stores] = await Promise.all([
    fetch('/api/employees').then(r => r.json()),
    fetch('/api/stores').then(r => r.json()),
  ]);

  const empOpts = employees.length
    ? employees.map(e => `<option>${e.name}</option>`).join('')
    : '';
  const storeOpts = stores.length
    ? stores.map(s => `<option>${s.name}</option>`).join('')
    : '';

  ['mobile-store', 'mvno-store'].forEach(id => {
    const sel = document.getElementById(id);
    sel.innerHTML = `<option value="">선택</option>${storeOpts}`;
  });
  ['mobile-employee', 'mvno-employee'].forEach(id => {
    const sel = document.getElementById(id);
    sel.innerHTML = `<option value="">선택</option>${empOpts}`;
  });

  // 등록된 직원/접수처가 없으면 안내
  if (!employees.length || !stores.length) {
    const msg = document.createElement('div');
    msg.className = 'alert alert-warning alert-sm py-2 mb-3';
    msg.innerHTML = `직원 또는 접수처가 등록되지 않았습니다. <a href="/settings">설정</a>에서 먼저 등록해주세요.`;
    document.querySelector('.card-body').prepend(msg);
  }
}

// ── 탭 전환 ──
document.querySelectorAll('#entry-tabs .nav-link').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#entry-tabs .nav-link').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTab = btn.dataset.tab;
    document.getElementById('form-mobile').classList.toggle('d-none', currentTab !== 'mobile');
    document.getElementById('form-mvno').classList.toggle('d-none', currentTab !== 'mvno');
  });
});

// ── 판매가격 & 정산금액 자동계산 ──
function calcSalePrice() {
  const retail = parseInt(document.getElementById('retail-price').value) || 0;
  const officialSub = parseInt(document.querySelector('#form-mobile [name="official_subsidy"]').value) || 0;
  const extraSub = parseInt(document.querySelector('#form-mobile [name="extra_subsidy"]').value) || 0;
  const supportType = document.getElementById('support-type').value;

  let salePrice = 0;
  if (supportType === '공시지원') {
    // 공시지원: 출고가 - 공시지원금 - 추가지원금
    salePrice = Math.max(0, retail - officialSub - extraSub);
  } else if (supportType === '선택약정') {
    // 선택약정: 출고가 그대로 (할인은 요금제에서)
    salePrice = retail;
  } else {
    salePrice = retail;
  }
  document.getElementById('sale-price').value = salePrice;
}

function calcSettlement() {
  const names = ['basic_policy','official_subsidy','extra_subsidy','sim_fee','spot_policy','other_policy'];
  let total = 0;
  names.forEach(n => {
    const el = document.querySelector(`#form-mobile [name="${n}"]`);
    total += parseInt(el?.value || 0) || 0;
  });
  document.getElementById('settlement-total').value = total;
}

// 출고가, 지원유형, 공시지원금, 추가지원금 변경 시 판매가격 재계산
['retail-price', 'support-type'].forEach(id => {
  document.getElementById(id)?.addEventListener('change', calcSalePrice);
  document.getElementById(id)?.addEventListener('input', calcSalePrice);
});
document.querySelectorAll('#form-mobile [name="official_subsidy"], #form-mobile [name="extra_subsidy"]').forEach(el => {
  el.addEventListener('input', () => { calcSalePrice(); calcSettlement(); });
});
document.querySelectorAll('#form-mobile [name="basic_policy"], #form-mobile [name="sim_fee"], #form-mobile [name="spot_policy"], #form-mobile [name="other_policy"]').forEach(el => {
  el.addEventListener('input', calcSettlement);
});
document.getElementById('retail-price')?.addEventListener('input', calcSalePrice);

// ── 오늘 날짜 기본값 ──
const today = new Date().toISOString().slice(0, 10);
document.querySelectorAll('input[type="date"]').forEach(el => { el.value = today; });

// ── 오늘 입력 내역 ──
async function loadTodayList() {
  const ym = today.slice(0, 7);
  const rows = await fetch(`/api/activations?year_month=${ym}`).then(r => r.json());
  const todayRows = rows.filter(r => r.activation_date === today).reverse();
  const list = document.getElementById('today-list');
  document.getElementById('today-count').textContent = todayRows.length + '건';
  list.innerHTML = todayRows.map(r => `
    <div class="today-item">
      <div class="d-flex justify-content-between align-items-start">
        <div>
          <span class="fw-semibold">${r.customer_name || ''}</span>
          <span class="today-badge ms-1 ${r.is_mvno ? 'bg-warning text-dark' : 'bg-primary text-white'}">${r.is_mvno ? '알뜰폰' : '모바일'}</span>
        </div>
        <span class="text-success fw-bold small">${Number(r.settlement||0).toLocaleString('ko-KR')}원</span>
      </div>
      <div class="text-muted small mt-1">
        ${r.store || ''} · ${r.employee || ''} · ${r.carrier || ''} · ${r.activation_type || ''}
        ${r.device_model ? `· ${r.device_model}` : ''}
        ${r.sale_price ? `<span class="ms-1 text-primary">판매가 ${Number(r.sale_price).toLocaleString('ko-KR')}원</span>` : ''}
      </div>
    </div>
  `).join('') || '<p class="text-center text-muted py-3">오늘 입력 내역 없음</p>';
}

// ── 폼 제출 ──
function collectForm(form, isMvno) {
  const data = { is_mvno: isMvno ? 1 : 0 };
  new FormData(form).forEach((v, k) => { data[k] = v; });
  if (!isMvno) {
    ['retail_price','sale_price','basic_policy','official_subsidy','extra_subsidy',
     'sim_fee','spot_policy','other_policy','settlement','after_tax','payback'].forEach(k => {
      data[k] = parseInt(data[k] || 0) || 0;
    });
  }
  return data;
}

async function submitForm(formId, isMvno) {
  const form = document.getElementById(formId);
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const data = collectForm(form, isMvno);
  const res = await fetch('/api/activations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (res.ok) {
    const toast = new bootstrap.Toast(document.getElementById('save-toast'));
    toast.show();
    form.reset();
    document.querySelectorAll('input[type="date"]').forEach(el => { el.value = today; });
    if (!isMvno) {
      document.getElementById('settlement-total').value = 0;
      document.getElementById('sale-price').value = 0;
      document.getElementById('retail-price').value = 0;
    }
    loadTodayList();
  }
}

document.getElementById('form-mobile').addEventListener('submit', async (e) => {
  e.preventDefault();
  await submitForm('form-mobile', false);
});
document.getElementById('form-mvno').addEventListener('submit', async (e) => {
  e.preventDefault();
  await submitForm('form-mvno', true);
});

// ── 초기화 ──
loadDropdowns();
loadTodayList();
