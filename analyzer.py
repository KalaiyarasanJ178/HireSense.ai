import re
import os
import json
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import PyPDF2
import docx
from datetime import datetime

# Load skills taxonomy
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKILLS_CSV = os.path.join(BASE_DIR, 'data', 'skills_taxonomy.csv')

try:
    skills_df = pd.read_csv(SKILLS_CSV)
    ALL_SKILLS = skills_df['skill'].str.lower().tolist()
    SKILL_WEIGHTS = dict(zip(skills_df['skill'].str.lower(), skills_df['weight']))
    SKILL_DOMAINS = dict(zip(skills_df['skill'].str.lower(), skills_df['domain']))
except:
    ALL_SKILLS = []
    SKILL_WEIGHTS = {}
    SKILL_DOMAINS = {}


def extract_text_from_pdf(file_path):
    """Extract text content from PDF file"""
    text = ""
    try:
        with open(file_path, 'rb') as f:
            reader = PyPDF2.PdfReader(f)
            for page in reader.pages:
                text += page.extract_text() + "\n"
    except Exception as e:
        text = f"Error reading PDF: {str(e)}"
    return text


def extract_text_from_docx(file_path):
    """Extract text content from DOCX file"""
    text = ""
    try:
        doc = docx.Document(file_path)
        for para in doc.paragraphs:
            text += para.text + "\n"
    except Exception as e:
        text = f"Error reading DOCX: {str(e)}"
    return text


def extract_text_from_txt(file_path):
    """Extract text from TXT file"""
    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
        return f.read()


def extract_resume_text(file_path):
    """Auto-detect file type and extract text"""
    ext = os.path.splitext(file_path)[1].lower()
    if ext == '.pdf':
        return extract_text_from_pdf(file_path)
    elif ext in ['.docx', '.doc']:
        return extract_text_from_docx(file_path)
    elif ext == '.txt':
        return extract_text_from_txt(file_path)
    else:
        return ""


def extract_email(text):
    """Extract email from resume text"""
    pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    match = re.search(pattern, text)
    return match.group() if match else "Not Found"


def extract_phone(text):
    """Extract phone number from resume text"""
    pattern = r'(\+?[\d\s\-\(\)]{10,15})'
    match = re.search(pattern, text)
    return match.group().strip() if match else "Not Found"


def extract_name(text):
    """Heuristic: first non-empty line is usually the name"""
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    if lines:
        first = lines[0]
        if len(first.split()) <= 5 and len(first) < 50:
            return first
    return "Unknown"


def extract_skills(text):
    """Extract skills from resume text based on skills taxonomy"""
    text_lower = text.lower()
    found_skills = []
    skill_details = []

    for skill in ALL_SKILLS:
        # Use word boundary matching
        pattern = r'\b' + re.escape(skill) + r'\b'
        if re.search(pattern, text_lower):
            found_skills.append(skill.title())
            skill_details.append({
                'skill': skill.title(),
                'weight': SKILL_WEIGHTS.get(skill, 5),
                'domain': SKILL_DOMAINS.get(skill, 'General')
            })

    return found_skills, skill_details


def extract_experience_years(text):
    """Extract years of experience from resume"""
    patterns = [
        r'(\d+)\+?\s*years?\s*of\s*experience',
        r'experience\s*:?\s*(\d+)\+?\s*years?',
        r'(\d+)\s*years?\s*work\s*experience',
        r'(\d+)\s*yrs?\s*experience',
    ]
    for pattern in patterns:
        match = re.search(pattern, text.lower())
        if match:
            return int(match.group(1))
    return 0


def extract_education(text):
    """Extract education level from resume"""
    edu_keywords = {
        'PhD': ['phd', 'doctorate', 'ph.d'],
        'M.Tech/M.E': ['m.tech', 'm.e', 'master of technology', 'master of engineering'],
        'M.Sc/MCA': ['m.sc', 'mca', 'master of science', 'master of computer'],
        'MBA': ['mba', 'master of business'],
        'B.Tech/B.E': ['b.tech', 'b.e', 'bachelor of technology', 'bachelor of engineering'],
        'BCA/B.Sc': ['bca', 'b.sc', 'bachelor of computer', 'bachelor of science'],
        'Diploma': ['diploma', 'polytechnic'],
        '12th/HSC': ['12th', 'hsc', 'higher secondary', '10+2'],
    }
    text_lower = text.lower()
    for level, keywords in edu_keywords.items():
        for kw in keywords:
            if kw in text_lower:
                return level
    return "Not Specified"


def calculate_match_score(resume_text, job_description, skill_details):
    """Calculate match score between resume and job description"""
    if not job_description.strip():
        # Score based on skill weights alone
        if not skill_details:
            return 0
        total_weight = sum(s['weight'] for s in skill_details)
        max_possible = len(skill_details) * 10
        return min(int((total_weight / max(max_possible, 1)) * 100), 100)

    # TF-IDF cosine similarity
    vectorizer = TfidfVectorizer(stop_words='english', ngram_range=(1, 2))
    try:
        tfidf_matrix = vectorizer.fit_transform([resume_text, job_description])
        similarity = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
        base_score = int(similarity * 100)
    except:
        base_score = 0

    # Boost by matched skill weights
    jd_lower = job_description.lower()
    matched_weight = 0
    for s in skill_details:
        if s['skill'].lower() in jd_lower:
            matched_weight += s['weight']

    weight_bonus = min(int(matched_weight / 2), 30)
    final_score = min(base_score + weight_bonus, 100)
    return max(final_score, base_score)


def classify_candidate(score, prompt_criteria=None):
    """Classify candidate based on score and optional prompt criteria"""
    if prompt_criteria:
        # Prompt-based classification
        criteria_lower = prompt_criteria.lower()
        if any(k in criteria_lower for k in ['senior', 'expert', 'lead', '5+ years']):
            thresholds = {'Top Candidate': 80, 'Good Fit': 65, 'Average Fit': 50}
        elif any(k in criteria_lower for k in ['junior', 'fresher', 'entry', 'intern']):
            thresholds = {'Top Candidate': 70, 'Good Fit': 55, 'Average Fit': 40}
        else:
            thresholds = {'Top Candidate': 75, 'Good Fit': 60, 'Average Fit': 45}
    else:
        thresholds = {'Top Candidate': 75, 'Good Fit': 60, 'Average Fit': 45}

    if score >= thresholds['Top Candidate']:
        return 'Top Candidate', '#00d4aa'
    elif score >= thresholds['Good Fit']:
        return 'Good Fit', '#4fc3f7'
    elif score >= thresholds['Average Fit']:
        return 'Average Fit', '#ffb74d'
    else:
        return 'Not Suitable', '#ef5350'


def get_skill_domain_breakdown(skill_details):
    """Get domain-wise skill breakdown for analytics"""
    domain_map = {}
    for s in skill_details:
        domain = s['domain']
        if domain not in domain_map:
            domain_map[domain] = {'count': 0, 'skills': []}
        domain_map[domain]['count'] += 1
        domain_map[domain]['skills'].append(s['skill'])
    return domain_map


def generate_recommendations(score, skill_details, job_description, education, experience):
    """Generate improvement recommendations"""
    recommendations = []

    if score < 50:
        recommendations.append("Consider adding more relevant technical skills to your resume.")
        recommendations.append("Tailor your resume more closely to the job description keywords.")

    if experience == 0:
        recommendations.append("Add internship/project experience with clear duration and outcomes.")

    if education == "Not Specified":
        recommendations.append("Clearly mention your educational qualifications and institution.")

    domains = set(s['domain'] for s in skill_details)
    if 'AI/ML' not in domains and job_description and 'machine learning' in job_description.lower():
        recommendations.append("Consider adding ML/AI skills like Python, Scikit-learn, or TensorFlow.")

    if len(skill_details) < 5:
        recommendations.append("Expand your skills section — aim for 8-12 relevant technical skills.")

    if not recommendations:
        recommendations.append("Strong profile! Focus on showcasing project impact with metrics.")
        recommendations.append("Consider adding certifications to strengthen domain expertise.")

    return recommendations


def analyze_resume(file_path, job_description="", prompt_criteria="", candidate_name_override=None):
    """Main analysis function - returns full analysis dict"""
    text = extract_resume_text(file_path)

    if not text.strip():
        return {'error': 'Could not extract text from resume file.'}

    name = candidate_name_override or extract_name(text)
    email = extract_email(text)
    phone = extract_phone(text)
    skills, skill_details = extract_skills(text)
    experience = extract_experience_years(text)
    education = extract_education(text)
    score = calculate_match_score(text, job_description, skill_details)
    classification, color = classify_candidate(score, prompt_criteria)
    domain_breakdown = get_skill_domain_breakdown(skill_details)
    recommendations = generate_recommendations(score, skill_details, job_description, education, experience)

    return {
        'name': name,
        'email': email,
        'phone': phone,
        'skills': skills,
        'skill_details': skill_details,
        'experience_years': experience,
        'education': education,
        'score': score,
        'classification': classification,
        'classification_color': color,
        'domain_breakdown': domain_breakdown,
        'recommendations': recommendations,
        'text_preview': text[:500],
        'total_skills_found': len(skills),
        'analyzed_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    }
