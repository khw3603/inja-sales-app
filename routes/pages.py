from flask import Blueprint, render_template
from auth import login_required

pages_bp = Blueprint('pages', __name__)


@pages_bp.route('/')
@login_required
def dashboard():
    return render_template('dashboard.html')


@pages_bp.route('/entry')
@login_required
def entry():
    return render_template('entry.html')


@pages_bp.route('/history')
@login_required
def history():
    return render_template('history.html')


@pages_bp.route('/reports')
@login_required
def reports():
    return render_template('reports.html')


@pages_bp.route('/settings')
@login_required
def settings():
    return render_template('settings.html')
