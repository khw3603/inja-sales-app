import os
from functools import wraps
from flask import session, redirect, url_for, request
from werkzeug.security import check_password_hash, generate_password_hash

ADMIN_USERNAME = os.environ.get('ADMIN_USERNAME', 'admin')
_raw_pw = os.environ.get('ADMIN_PASSWORD', 'inja2026')
ADMIN_PASSWORD_HASH = generate_password_hash(_raw_pw)


def check_credentials(username, password):
    return username == ADMIN_USERNAME and check_password_hash(ADMIN_PASSWORD_HASH, password)


def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('logged_in'):
            return redirect(url_for('auth_bp.login', next=request.path))
        return f(*args, **kwargs)
    return decorated
