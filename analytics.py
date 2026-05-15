import pandas as pd
import numpy as np
import os
import json
from collections import Counter

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESULTS_CSV = os.path.join(BASE_DIR, 'data', 'analysis_results.csv')
SAMPLE_CSV = os.path.join(BASE_DIR, 'data', 'sample_resumes.csv')


def save_result(result_dict):
    """Append a single analysis result to the results CSV"""
    row = {
        'name': result_dict.get('name', ''),
        'email': result_dict.get('email', ''),
        'skills': ', '.join(result_dict.get('skills', [])),
        'experience_years': result_dict.get('experience_years', 0),
        'education': result_dict.get('education', ''),
        'score': result_dict.get('score', 0),
        'classification': result_dict.get('classification', ''),
        'total_skills': result_dict.get('total_skills_found', 0),
        'analyzed_at': result_dict.get('analyzed_at', ''),
    }
    df_new = pd.DataFrame([row])

    if os.path.exists(RESULTS_CSV):
        df_existing = pd.read_csv(RESULTS_CSV)
        df_combined = pd.concat([df_existing, df_new], ignore_index=True)
    else:
        df_combined = df_new

    df_combined.to_csv(RESULTS_CSV, index=False)


def get_all_results():
    """Load all analysis results"""
    if os.path.exists(RESULTS_CSV):
        return pd.read_csv(RESULTS_CSV)
    return pd.DataFrame()


def get_dashboard_stats():
    """Generate dashboard analytics from all results"""
    df = get_all_results()

    if df.empty:
        # Use sample data for demo
        try:
            df = pd.read_csv(SAMPLE_CSV)
        except:
            return get_empty_stats()

    stats = {}

    # Basic counts
    stats['total_analyzed'] = len(df)
    stats['avg_score'] = round(df['score'].mean(), 1) if 'score' in df.columns else 0

    # Classification distribution
    if 'category' in df.columns:
        class_col = 'category'
    elif 'classification' in df.columns:
        class_col = 'classification'
    else:
        class_col = None

    if class_col:
        class_dist = df[class_col].value_counts().to_dict()
        stats['classification_dist'] = class_dist
        stats['top_candidates'] = int(df[class_col].str.contains('Top', na=False).sum())
    else:
        stats['classification_dist'] = {}
        stats['top_candidates'] = 0

    # Score distribution buckets
    if 'score' in df.columns:
        bins = [0, 40, 60, 75, 90, 100]
        labels = ['0-40', '41-60', '61-75', '76-90', '91-100']
        df['score_bucket'] = pd.cut(df['score'], bins=bins, labels=labels, include_lowest=True)
        score_dist = df['score_bucket'].value_counts().sort_index().to_dict()
        stats['score_distribution'] = {str(k): int(v) for k, v in score_dist.items()}
    else:
        stats['score_distribution'] = {}

    # Experience distribution
    if 'experience_years' in df.columns:
        exp_bins = [0, 1, 3, 5, 10, 100]
        exp_labels = ['Fresher', '1-2 yrs', '3-4 yrs', '5-9 yrs', '10+ yrs']
        df['exp_bucket'] = pd.cut(df['experience_years'], bins=exp_bins, labels=exp_labels, include_lowest=True)
        exp_dist = df['exp_bucket'].value_counts().sort_index().to_dict()
        stats['experience_distribution'] = {str(k): int(v) for k, v in exp_dist.items()}

    # Top skills
    if 'skills' in df.columns:
        all_skills = []
        for s in df['skills'].dropna():
            all_skills.extend([x.strip() for x in str(s).split(',')])
        skill_counts = Counter(all_skills)
        stats['top_skills'] = dict(skill_counts.most_common(12))
    else:
        stats['top_skills'] = {}

    # Education distribution
    if 'education' in df.columns:
        edu_dist = df['education'].value_counts().to_dict()
        stats['education_distribution'] = {str(k): int(v) for k, v in edu_dist.items()}

    return stats


def get_empty_stats():
    return {
        'total_analyzed': 0,
        'avg_score': 0,
        'top_candidates': 0,
        'classification_dist': {},
        'score_distribution': {},
        'experience_distribution': {},
        'top_skills': {},
        'education_distribution': {}
    }


def get_leaderboard(limit=10):
    """Get top candidates by score"""
    df = get_all_results()
    if df.empty:
        try:
            df = pd.read_csv(SAMPLE_CSV)
        except:
            return []

    if 'score' in df.columns:
        df = df.sort_values('score', ascending=False).head(limit)
        return df[['name', 'score', 'classification' if 'classification' in df.columns else 'category',
                    'experience_years' if 'experience_years' in df.columns else 'score']].to_dict(orient='records')
    return []


def export_results_csv():
    """Return path to results CSV for download"""
    df = get_all_results()
    if df.empty:
        df = pd.read_csv(SAMPLE_CSV) if os.path.exists(SAMPLE_CSV) else pd.DataFrame()
    df.to_csv(RESULTS_CSV, index=False)
    return RESULTS_CSV
