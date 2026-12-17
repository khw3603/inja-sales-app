import sqlite3
import os

_default_db = os.path.join(os.path.dirname(__file__), 'sales.db')
DB_PATH = os.environ.get('DB_PATH', _default_db)


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    c = conn.cursor()
    c.executescript('''
        CREATE TABLE IF NOT EXISTS activations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            store TEXT,
            employee TEXT,
            reception_date TEXT,
            activation_date TEXT,
            partner TEXT,
            carrier TEXT,
            customer_name TEXT,
            activation_type TEXT,
            plan TEXT,
            device_model TEXT,
            retail_price INTEGER DEFAULT 0,
            sale_price INTEGER DEFAULT 0,
            support_type TEXT,
            basic_policy INTEGER DEFAULT 0,
            official_subsidy INTEGER DEFAULT 0,
            extra_subsidy INTEGER DEFAULT 0,
            sim_fee INTEGER DEFAULT 0,
            spot_policy INTEGER DEFAULT 0,
            other_policy INTEGER DEFAULT 0,
            settlement INTEGER DEFAULT 0,
            after_tax INTEGER DEFAULT 0,
            accessories INTEGER DEFAULT 0,
            payback INTEGER DEFAULT 0,
            phone_number TEXT,
            memo TEXT,
            is_mvno INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS monthly_targets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            year_month TEXT UNIQUE,
            target_count INTEGER DEFAULT 0,
            target_amount INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS employees (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            sort_order INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS stores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            sort_order INTEGER DEFAULT 0
        );
    ''')
    # 기존 activations 테이블에 sale_price 컬럼이 없으면 추가
    cols = [r[1] for r in c.execute("PRAGMA table_info(activations)").fetchall()]
    if 'sale_price' not in cols:
        c.execute("ALTER TABLE activations ADD COLUMN sale_price INTEGER DEFAULT 0")

    # 중복 방지 unique index (기존 중복 데이터가 있으면 조용히 스킵)
    try:
        c.execute("""
            CREATE UNIQUE INDEX IF NOT EXISTS uq_activation
            ON activations(activation_date, customer_name, carrier, is_mvno)
        """)
    except Exception:
        pass  # 기존 중복 데이터 때문에 실패할 수 있음 — 무시

    conn.commit()
    conn.close()
