import os
from flask import Flask
from database import init_db
from routes.pages import pages_bp
from routes.api import api_bp
from routes.auth_routes import auth_bp

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'dev-secret-change-in-prod-!@#')

app.register_blueprint(auth_bp)
app.register_blueprint(pages_bp)
app.register_blueprint(api_bp)

if __name__ == '__main__':
    init_db()
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_ENV') != 'production'
    print(f"판매일보 서버 시작: http://localhost:{port}")
    app.run(host='0.0.0.0', port=port, debug=debug)
