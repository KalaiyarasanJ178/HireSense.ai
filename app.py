import os
import json
import uuid
from flask import Flask, request, jsonify, render_template, send_file
from werkzeug.utils import secure_filename
from utils.analyzer import analyze_resume
from utils.analytics import save_result, get_dashboard_stats, get_leaderboard, export_results_csv

app = Flask(__name__)
app.config['SECRET_KEY'] = 'resumeanalyzer_secret_2024'
app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max

ALLOWED_EXTENSIONS = {'pdf', 'docx', 'doc', 'txt'}

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')


@app.route('/api/analyze', methods=['POST'])
def analyze():
    """Analyze a single resume file"""
    if 'resume' not in request.files:
        return jsonify({'error': 'No resume file uploaded'}), 400

    file = request.files['resume']
    job_description = request.form.get('job_description', '')
    prompt_criteria = request.form.get('prompt_criteria', '')
    candidate_name = request.form.get('candidate_name', '')

    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    if not allowed_file(file.filename):
        return jsonify({'error': f'File type not allowed. Use: {", ".join(ALLOWED_EXTENSIONS)}'}), 400

    # Save file temporarily
    filename = f"{uuid.uuid4()}_{secure_filename(file.filename)}"
    file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    file.save(file_path)

    try:
        result = analyze_resume(
            file_path,
            job_description=job_description,
            prompt_criteria=prompt_criteria,
            candidate_name_override=candidate_name if candidate_name else None
        )

        if 'error' not in result:
            save_result(result)

        return jsonify(result)

    except Exception as e:
        return jsonify({'error': str(e)}), 500

    finally:
        # Clean up uploaded file
        if os.path.exists(file_path):
            os.remove(file_path)


@app.route('/api/analyze/batch', methods=['POST'])
def analyze_batch():
    """Analyze multiple resume files"""
    files = request.files.getlist('resumes')
    job_description = request.form.get('job_description', '')
    prompt_criteria = request.form.get('prompt_criteria', '')

    if not files:
        return jsonify({'error': 'No files uploaded'}), 400

    results = []
    errors = []

    for file in files:
        if file.filename == '' or not allowed_file(file.filename):
            errors.append(f"Skipped: {file.filename}")
            continue

        filename = f"{uuid.uuid4()}_{secure_filename(file.filename)}"
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(file_path)

        try:
            result = analyze_resume(file_path, job_description=job_description, prompt_criteria=prompt_criteria)
            result['filename'] = file.filename
            if 'error' not in result:
                save_result(result)
            results.append(result)
        except Exception as e:
            errors.append(f"Error in {file.filename}: {str(e)}")
        finally:
            if os.path.exists(file_path):
                os.remove(file_path)

    # Sort by score descending
    results.sort(key=lambda x: x.get('score', 0), reverse=True)

    return jsonify({
        'results': results,
        'errors': errors,
        'total': len(results),
        'summary': {
            'top_candidates': len([r for r in results if r.get('classification') == 'Top Candidate']),
            'good_fit': len([r for r in results if r.get('classification') == 'Good Fit']),
            'average_fit': len([r for r in results if r.get('classification') == 'Average Fit']),
            'not_suitable': len([r for r in results if r.get('classification') == 'Not Suitable']),
        }
    })


@app.route('/api/dashboard/stats')
def dashboard_stats():
    """Get dashboard analytics data"""
    stats = get_dashboard_stats()
    return jsonify(stats)


@app.route('/api/leaderboard')
def leaderboard():
    """Get top candidates leaderboard"""
    data = get_leaderboard(limit=10)
    return jsonify(data)


@app.route('/api/export/csv')
def export_csv():
    """Export all results as CSV"""
    csv_path = export_results_csv()
    return send_file(csv_path, as_attachment=True, download_name='resume_analysis_results.csv')


if __name__ == '__main__':
    app.run(debug=True, port=5000)
