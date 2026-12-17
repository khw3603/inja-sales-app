import io
import os
from datetime import datetime
from flask import Blueprint, request, jsonify, send_file, session
from database import get_db
from auth import login_required
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

api_bp = Blueprint('api', __name__, url_prefix='/api')


@api_bp.before_request
def require_login():
    if not session.get('logged_in'):
        return jsonify({'error': '로그인이 필요합니다'}), 401


@api_bp.route('/activations', methods=['GET'])
def list_activations():
    from datetime import timezone, timedelta
    date_from = request.args.get('date_from')
    date_to = request.args.get('date_to')
    year_month = request.args.get('year_month')
    is_mvno = request.args.get('is_mvno', None)

    conn = get_db()
    if date_from and date_to:
        q = "SELECT * FROM activations WHERE activation_date BETWEEN ? AND ?"
        params = [date_from, date_to]
    else:
        if not year_month:
            seoul = timezone(timedelta(hours=9))
            year_month = datetime.now(seoul).strftime('%Y-%m')
        q = "SELECT * FROM activations WHERE strftime('%Y-%m', activation_date) = ?"
        params = [year_month]

    if is_mvno is not None:
        q += " AND is_mvno = ?"
        params.append(int(is_mvno))
    q += " ORDER BY activation_date, id"
    rows = conn.execute(q, params).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@api_bp.route('/activations', methods=['POST'])
def create_activation():
    data = request.get_json()
    conn = get_db()
    conn.execute('''
        INSERT INTO activations
        (store, employee, reception_date, activation_date, partner, carrier,
         customer_name, activation_type, plan, device_model, retail_price, sale_price,
         support_type, basic_policy, official_subsidy, extra_subsidy, sim_fee,
         spot_policy, other_policy, settlement, after_tax, accessories, payback,
         phone_number, memo, is_mvno)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ''', (
        data.get('store'), data.get('employee'),
        data.get('reception_date'), data.get('activation_date'),
        data.get('partner'), data.get('carrier'),
        data.get('customer_name'), data.get('activation_type'),
        data.get('plan'), data.get('device_model'),
        data.get('retail_price', 0), data.get('sale_price', 0),
        data.get('support_type'),
        data.get('basic_policy', 0), data.get('official_subsidy', 0),
        data.get('extra_subsidy', 0), data.get('sim_fee', 0),
        data.get('spot_policy', 0), data.get('other_policy', 0),
        data.get('settlement', 0), data.get('after_tax', 0),
        data.get('accessories', 0), data.get('payback', 0),
        data.get('phone_number'), data.get('memo'),
        data.get('is_mvno', 0)
    ))
    conn.commit()
    new_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
    conn.close()
    return jsonify({'id': new_id}), 201


@api_bp.route('/activations/<int:act_id>', methods=['GET'])
def get_activation(act_id):
    conn = get_db()
    row = conn.execute('SELECT * FROM activations WHERE id = ?', (act_id,)).fetchone()
    conn.close()
    if row is None:
        return jsonify({'error': 'not found'}), 404
    return jsonify(dict(row))


@api_bp.route('/activations/<int:act_id>', methods=['PUT'])
def update_activation(act_id):
    data = request.get_json()
    conn = get_db()
    conn.execute('''
        UPDATE activations SET
        store=?, employee=?, reception_date=?, activation_date=?, partner=?,
        carrier=?, customer_name=?, activation_type=?, plan=?, device_model=?,
        retail_price=?, sale_price=?, support_type=?, basic_policy=?, official_subsidy=?,
        extra_subsidy=?, sim_fee=?, spot_policy=?, other_policy=?,
        settlement=?, after_tax=?, accessories=?, payback=?,
        phone_number=?, memo=?, is_mvno=?
        WHERE id=?
    ''', (
        data.get('store'), data.get('employee'),
        data.get('reception_date'), data.get('activation_date'),
        data.get('partner'), data.get('carrier'),
        data.get('customer_name'), data.get('activation_type'),
        data.get('plan'), data.get('device_model'),
        data.get('retail_price', 0), data.get('sale_price', 0),
        data.get('support_type'),
        data.get('basic_policy', 0), data.get('official_subsidy', 0),
        data.get('extra_subsidy', 0), data.get('sim_fee', 0),
        data.get('spot_policy', 0), data.get('other_policy', 0),
        data.get('settlement', 0), data.get('after_tax', 0),
        data.get('accessories', 0), data.get('payback', 0),
        data.get('phone_number'), data.get('memo'),
        data.get('is_mvno', 0), act_id
    ))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/activations/<int:act_id>', methods=['DELETE'])
def delete_activation(act_id):
    conn = get_db()
    conn.execute('DELETE FROM activations WHERE id = ?', (act_id,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/activations/bulk', methods=['DELETE'])
def bulk_delete_activations():
    data = request.get_json()
    ids = data.get('ids', [])
    if not ids:
        return jsonify({'error': '삭제할 항목이 없습니다'}), 400
    placeholders = ','.join('?' * len(ids))
    conn = get_db()
    conn.execute(f'DELETE FROM activations WHERE id IN ({placeholders})', ids)
    conn.commit()
    conn.close()
    return jsonify({'deleted': len(ids)})


@api_bp.route('/stats/daily', methods=['GET'])
def stats_daily():
    year_month = request.args.get('year_month', datetime.now().strftime('%Y-%m'))
    conn = get_db()
    rows = conn.execute('''
        SELECT activation_date,
               COUNT(*) as count,
               SUM(settlement) as total_settlement,
               SUM(CASE WHEN is_mvno=0 THEN 1 ELSE 0 END) as mobile_count,
               SUM(CASE WHEN is_mvno=1 THEN 1 ELSE 0 END) as mvno_count
        FROM activations
        WHERE strftime('%Y-%m', activation_date) = ?
        GROUP BY activation_date
        ORDER BY activation_date
    ''', (year_month,)).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@api_bp.route('/stats/monthly', methods=['GET'])
def stats_monthly():
    year_month = request.args.get('year_month', datetime.now().strftime('%Y-%m'))
    conn = get_db()
    summary = conn.execute('''
        SELECT
            COUNT(*) as total_count,
            SUM(CASE WHEN is_mvno=0 THEN 1 ELSE 0 END) as mobile_count,
            SUM(CASE WHEN is_mvno=1 THEN 1 ELSE 0 END) as mvno_count,
            SUM(settlement) as total_settlement,
            SUM(after_tax) as total_after_tax,
            SUM(accessories) as total_accessories,
            SUM(payback) as total_payback
        FROM activations
        WHERE strftime('%Y-%m', activation_date) = ?
    ''', (year_month,)).fetchone()

    by_carrier = conn.execute('''
        SELECT carrier, COUNT(*) as count, SUM(settlement) as total
        FROM activations
        WHERE strftime('%Y-%m', activation_date) = ?
        GROUP BY carrier ORDER BY count DESC
    ''', (year_month,)).fetchall()

    by_type = conn.execute('''
        SELECT activation_type, COUNT(*) as count
        FROM activations
        WHERE strftime('%Y-%m', activation_date) = ?
        GROUP BY activation_type ORDER BY count DESC
    ''', (year_month,)).fetchall()

    by_employee = conn.execute('''
        SELECT employee, COUNT(*) as count, SUM(settlement) as total
        FROM activations
        WHERE strftime('%Y-%m', activation_date) = ?
        GROUP BY employee ORDER BY count DESC
    ''', (year_month,)).fetchall()

    by_store = conn.execute('''
        SELECT store, COUNT(*) as count, SUM(settlement) as total
        FROM activations
        WHERE strftime('%Y-%m', activation_date) = ?
        GROUP BY store ORDER BY count DESC
    ''', (year_month,)).fetchall()

    target = conn.execute(
        'SELECT * FROM monthly_targets WHERE year_month = ?', (year_month,)
    ).fetchone()

    conn.close()
    return jsonify({
        'summary': dict(summary),
        'by_carrier': [dict(r) for r in by_carrier],
        'by_type': [dict(r) for r in by_type],
        'by_employee': [dict(r) for r in by_employee],
        'by_store': [dict(r) for r in by_store],
        'target': dict(target) if target else None,
    })


@api_bp.route('/employees', methods=['GET'])
def list_employees():
    conn = get_db()
    rows = conn.execute('SELECT * FROM employees ORDER BY sort_order, id').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@api_bp.route('/employees', methods=['POST'])
def create_employee():
    data = request.get_json()
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': '이름을 입력하세요'}), 400
    conn = get_db()
    try:
        conn.execute('INSERT INTO employees (name, sort_order) VALUES (?, ?)',
                     (name, data.get('sort_order', 0)))
        conn.commit()
    except Exception:
        conn.close()
        return jsonify({'error': '이미 등록된 이름입니다'}), 409
    conn.close()
    return jsonify({'ok': True}), 201


@api_bp.route('/employees/<int:eid>', methods=['PUT'])
def update_employee(eid):
    data = request.get_json()
    conn = get_db()
    conn.execute('UPDATE employees SET name=?, sort_order=? WHERE id=?',
                 (data.get('name'), data.get('sort_order', 0), eid))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/employees/<int:eid>', methods=['DELETE'])
def delete_employee(eid):
    conn = get_db()
    conn.execute('DELETE FROM employees WHERE id=?', (eid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/stores', methods=['GET'])
def list_stores():
    conn = get_db()
    rows = conn.execute('SELECT * FROM stores ORDER BY sort_order, id').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@api_bp.route('/stores', methods=['POST'])
def create_store():
    data = request.get_json()
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': '매장명을 입력하세요'}), 400
    conn = get_db()
    try:
        conn.execute('INSERT INTO stores (name, sort_order) VALUES (?, ?)',
                     (name, data.get('sort_order', 0)))
        conn.commit()
    except Exception:
        conn.close()
        return jsonify({'error': '이미 등록된 매장입니다'}), 409
    conn.close()
    return jsonify({'ok': True}), 201


@api_bp.route('/stores/<int:sid>', methods=['PUT'])
def update_store(sid):
    data = request.get_json()
    conn = get_db()
    conn.execute('UPDATE stores SET name=?, sort_order=? WHERE id=?',
                 (data.get('name'), data.get('sort_order', 0), sid))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/stores/<int:sid>', methods=['DELETE'])
def delete_store(sid):
    conn = get_db()
    conn.execute('DELETE FROM stores WHERE id=?', (sid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/targets', methods=['POST'])
def set_target():
    data = request.get_json()
    conn = get_db()
    conn.execute('''
        INSERT INTO monthly_targets (year_month, target_count, target_amount)
        VALUES (?, ?, ?)
        ON CONFLICT(year_month) DO UPDATE SET
            target_count=excluded.target_count,
            target_amount=excluded.target_amount
    ''', (data['year_month'], data.get('target_count', 0), data.get('target_amount', 0)))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@api_bp.route('/import', methods=['POST'])
def import_excel():
    if 'file' not in request.files:
        return jsonify({'error': '파일이 없습니다'}), 400
    f = request.files['file']
    wb = openpyxl.load_workbook(f, data_only=True)

    inserted = 0
    skipped = 0
    errors = []
    conn = get_db()

    # 모바일 시트
    mobile_sheet = None
    mvno_sheet = None
    for sname in wb.sheetnames:
        clean = sname.replace(' ', '')
        if '모바일' in clean:
            mobile_sheet = wb[sname]
        elif '알뜰폰' in clean:
            mvno_sheet = wb[sname]

    def parse_date(val):
        if val is None:
            return None
        if isinstance(val, datetime):
            return val.strftime('%Y-%m-%d')
        s = str(val).strip()
        for fmt in ('%Y-%m-%d', '%Y/%m/%d', '%m/%d/%Y'):
            try:
                return datetime.strptime(s, fmt).strftime('%Y-%m-%d')
            except Exception:
                pass
        return s

    def safe_int(val):
        try:
            if val is None:
                return 0
            return int(float(str(val).replace(',', '')))
        except Exception:
            return 0

    if mobile_sheet:
        for row in mobile_sheet.iter_rows(min_row=2, values_only=True):
            if not any(row):
                continue
            try:
                # Map columns: A=store, B=employee, C=reception_date, D=activation_date,
                # E=partner, F=carrier, G=customer_name, H=DOB (skip), I=phone,
                # J=activation_type, K=prev_carrier(skip), L=installment(skip),
                # O=plan, V=device_model, X=retail_price, Y=support_type,
                # Z=official_subsidy, AA=extra_subsidy, AF=basic_policy,
                # AK=sim_fee, AN=spot_policy, BA=settlement, BB=after_tax
                # Columns are 0-indexed: A=0, B=1 ... Z=25, AA=26, AF=31, AK=36, AN=39, BA=52, BB=53
                cols = list(row) + [None] * 70
                store = cols[0]
                employee = cols[1]
                reception_date = parse_date(cols[2])
                activation_date = parse_date(cols[3])
                partner = cols[4]
                carrier = cols[5]
                customer_name = cols[6]
                phone_number = str(cols[8]) if cols[8] else None
                activation_type = cols[9]
                plan = cols[14]
                device_model = cols[21]
                retail_price = safe_int(cols[23])
                support_type = cols[24]
                official_subsidy = safe_int(cols[25])
                extra_subsidy = safe_int(cols[26])
                basic_policy = safe_int(cols[31])
                sim_fee = safe_int(cols[36])
                spot_policy = safe_int(cols[39])
                settlement = safe_int(cols[52])
                after_tax = safe_int(cols[53])
                accessories = safe_int(cols[55]) if len(cols) > 55 else 0
                payback = safe_int(cols[57]) if len(cols) > 57 else 0
                memo = cols[61] if len(cols) > 61 else None

                if not customer_name and not activation_date:
                    continue

                # 중복 체크: 개통일 + 고객명 + 통신사
                dup = conn.execute(
                    "SELECT id FROM activations WHERE activation_date=? AND customer_name=? AND carrier=? AND is_mvno=0",
                    (activation_date, customer_name, carrier)
                ).fetchone()
                if dup:
                    skipped += 1
                    continue

                other_policy = settlement - basic_policy - official_subsidy - extra_subsidy - sim_fee - spot_policy

                conn.execute('''
                    INSERT INTO activations
                    (store, employee, reception_date, activation_date, partner, carrier,
                     customer_name, activation_type, plan, device_model, retail_price,
                     support_type, basic_policy, official_subsidy, extra_subsidy, sim_fee,
                     spot_policy, other_policy, settlement, after_tax, accessories, payback,
                     phone_number, memo, is_mvno)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)
                ''', (store, employee, reception_date, activation_date, partner, carrier,
                      customer_name, activation_type, plan, device_model, retail_price,
                      support_type, basic_policy, official_subsidy, extra_subsidy, sim_fee,
                      spot_policy, other_policy, settlement, after_tax, accessories, payback,
                      phone_number, str(memo) if memo else None))
                inserted += 1
            except Exception as e:
                errors.append(str(e))

    if mvno_sheet:
        for row in mvno_sheet.iter_rows(min_row=2, values_only=True):
            if not any(row):
                continue
            try:
                cols = list(row) + [None] * 15
                store = cols[0]
                employee = cols[1]
                activation_date = parse_date(cols[2])
                customer_name = cols[3]
                carrier = cols[5]
                phone_number = str(cols[6]) if cols[6] else None
                activation_type = cols[7]
                plan = cols[9]

                if not customer_name and not activation_date:
                    continue

                # 중복 체크: 개통일 + 고객명 + 통신사
                dup = conn.execute(
                    "SELECT id FROM activations WHERE activation_date=? AND customer_name=? AND carrier=? AND is_mvno=1",
                    (activation_date, customer_name, carrier)
                ).fetchone()
                if dup:
                    skipped += 1
                    continue

                conn.execute('''
                    INSERT INTO activations
                    (store, employee, activation_date, carrier, customer_name,
                     activation_type, plan, phone_number, is_mvno)
                    VALUES (?,?,?,?,?,?,?,?,1)
                ''', (store, employee, activation_date, carrier, customer_name,
                      activation_type, plan, phone_number))
                inserted += 1
            except Exception as e:
                errors.append(str(e))

    conn.commit()
    conn.close()
    return jsonify({'inserted': inserted, 'skipped': skipped, 'errors': errors})


@api_bp.route('/export/<year_month>', methods=['GET'])
def export_excel(year_month):
    conn = get_db()
    mobile_rows = conn.execute('''
        SELECT * FROM activations
        WHERE strftime('%Y-%m', activation_date) = ? AND is_mvno = 0
        ORDER BY activation_date, id
    ''', (year_month,)).fetchall()
    mvno_rows = conn.execute('''
        SELECT * FROM activations
        WHERE strftime('%Y-%m', activation_date) = ? AND is_mvno = 1
        ORDER BY activation_date, id
    ''', (year_month,)).fetchall()
    conn.close()

    wb = openpyxl.Workbook()

    # --- 모바일 시트 ---
    ws = wb.active
    ws.title = '모바일'
    header_fill = PatternFill(fill_type='solid', fgColor='4472C4')
    header_font = Font(bold=True, color='FFFFFF', name='Arial')
    total_fill = PatternFill(fill_type='solid', fgColor='D9E1F2')
    total_font = Font(bold=True, name='Arial')
    cell_font = Font(name='Arial', size=10)
    thin = Side(style='thin', color='BFBFBF')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    center = Alignment(horizontal='center', vertical='center')

    mobile_headers = [
        'No', '접수처', '직원', '개통일', '거래처', '통신사', '고객명',
        '개통종류', '단말기모델', '출고가', '지원유형', '요금제',
        '기본정책', '공시지원금', '추가지원금', '유심비', '스팟정책', '기타정책',
        '정산금액', '세후', '액세서리', '페이백', '메모'
    ]
    ws.append(mobile_headers)
    for col_idx, _ in enumerate(mobile_headers, 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = center
        cell.border = border

    total_settlement = 0
    total_after_tax = 0
    for idx, r in enumerate(mobile_rows, 1):
        row_data = [
            idx, r['store'], r['employee'], r['activation_date'],
            r['partner'], r['carrier'], r['customer_name'],
            r['activation_type'], r['device_model'], r['retail_price'],
            r['support_type'], r['plan'],
            r['basic_policy'], r['official_subsidy'], r['extra_subsidy'],
            r['sim_fee'], r['spot_policy'], r['other_policy'],
            r['settlement'], r['after_tax'], r['accessories'], r['payback'],
            r['memo']
        ]
        ws.append(row_data)
        row_num = idx + 1
        for col_idx, val in enumerate(row_data, 1):
            cell = ws.cell(row=row_num, column=col_idx)
            cell.font = cell_font
            cell.border = border
            if col_idx in (10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22):
                cell.number_format = '#,##0'
                cell.alignment = Alignment(horizontal='right', vertical='center')
            elif col_idx in (1,):
                cell.alignment = center
            else:
                cell.alignment = Alignment(horizontal='left', vertical='center')
        total_settlement += r['settlement'] or 0
        total_after_tax += r['after_tax'] or 0

    # 합계 행
    total_row = len(mobile_rows) + 2
    ws.cell(row=total_row, column=1, value='합계').font = total_font
    ws.cell(row=total_row, column=19, value=total_settlement).font = total_font
    ws.cell(row=total_row, column=20, value=total_after_tax).font = total_font
    for col_idx in range(1, len(mobile_headers) + 1):
        c = ws.cell(row=total_row, column=col_idx)
        c.fill = total_fill
        c.border = border
        if col_idx in (19, 20):
            c.number_format = '#,##0'
            c.alignment = Alignment(horizontal='right', vertical='center')
        else:
            c.alignment = center

    # 열 너비
    col_widths = [5, 10, 8, 12, 8, 6, 10, 8, 16, 10, 10, 20, 10, 10, 10, 8, 8, 8, 10, 10, 8, 8, 20]
    for i, w in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[1].height = 20

    # --- 알뜰폰 시트 ---
    ws2 = wb.create_sheet('알뜰폰')
    mvno_headers = ['No', '접수처', '직원', '개통일', '통신사', '고객명', '개통번호', '개통종류', '요금제']
    ws2.append(mvno_headers)
    for col_idx, _ in enumerate(mvno_headers, 1):
        cell = ws2.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = center
        cell.border = border
    for idx, r in enumerate(mvno_rows, 1):
        row_data = [
            idx, r['store'], r['employee'], r['activation_date'],
            r['carrier'], r['customer_name'], r['phone_number'],
            r['activation_type'], r['plan']
        ]
        ws2.append(row_data)
        row_num = idx + 1
        for col_idx, _ in enumerate(row_data, 1):
            cell = ws2.cell(row=row_num, column=col_idx)
            cell.font = cell_font
            cell.border = border
            cell.alignment = Alignment(horizontal='left', vertical='center')
    for i, w in enumerate([5, 10, 8, 12, 12, 10, 16, 8, 24], 1):
        ws2.column_dimensions[get_column_letter(i)].width = w

    # 파일로 저장 후 전송
    out = io.BytesIO()
    wb.save(out)
    out.seek(0)
    fname = f"판매일보_{year_month}.xlsx"
    return send_file(out, as_attachment=True,
                     download_name=fname,
                     mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
