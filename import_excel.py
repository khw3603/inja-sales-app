"""기존 판매일보 엑셀을 DB로 임포트하는 독립 스크립트"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database import init_db, get_db
import openpyxl
from datetime import datetime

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

def import_file(filepath):
    init_db()
    wb = openpyxl.load_workbook(filepath, data_only=True)
    conn = get_db()
    inserted = 0
    errors = []

    mobile_sheet = None
    mvno_sheet = None
    for sname in wb.sheetnames:
        clean = sname.replace(' ', '')
        if '모바일' in clean:
            mobile_sheet = wb[sname]
        elif '알뜰폰' in clean:
            mvno_sheet = wb[sname]

    if mobile_sheet:
        for i, row in enumerate(mobile_sheet.iter_rows(min_row=2, values_only=True), 2):
            if not any(row):
                continue
            try:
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
                errors.append(f"Row {i}: {e}")

    if mvno_sheet:
        for i, row in enumerate(mvno_sheet.iter_rows(min_row=2, values_only=True), 2):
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

                conn.execute('''
                    INSERT INTO activations
                    (store, employee, activation_date, carrier, customer_name,
                     activation_type, plan, phone_number, is_mvno)
                    VALUES (?,?,?,?,?,?,?,?,1)
                ''', (store, employee, activation_date, carrier, customer_name,
                      activation_type, plan, phone_number))
                inserted += 1
            except Exception as e:
                errors.append(f"알뜰폰 Row {i}: {e}")

    conn.commit()
    conn.close()

    print(f"임포트 완료: {inserted}건")
    if errors:
        print("오류:")
        for e in errors:
            print(f"  {e}")

if __name__ == '__main__':
    path = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\click\Downloads\2026 11월 판매일보 23.xlsx"
    print(f"임포트 중: {path}")
    import_file(path)
