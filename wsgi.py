import os
from database import init_db
from app import app

# DB 초기화 (Railway 배포 시 자동 실행)
init_db()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port)
