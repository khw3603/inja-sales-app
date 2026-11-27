from flask import Blueprint, render_template, request, redirect, url_for, session
from auth import check_credentials

auth_bp = Blueprint('auth_bp', __name__)


@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '')
        if check_credentials(username, password):
            session['logged_in'] = True
            session['username'] = username
            next_url = request.args.get('next') or '/'
            return redirect(next_url)
        error = '아이디 또는 비밀번호가 틀렸습니다.'
    return render_template('login.html', error=error)


@auth_bp.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('auth_bp.login'))
