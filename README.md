# AI Resume Analyzer — ResumeIQ

A full-stack AI-powered resume analyzer with NLP-based classification, TF-IDF scoring, and data science analytics.

## 🚀 Quick Start

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Run the Flask App
```bash
python app.py
```

### 3. Open in Browser
```
http://localhost:5000
```

---

## 📁 Project Structure
```
ai_resume_analyzer/
├── app.py                    # Flask backend (main entry)
├── requirements.txt
├── utils/
│   ├── analyzer.py           # Core NLP analysis engine
│   └── analytics.py          # Data science + CSV analytics
├── data/
│   ├── sample_resumes.csv    # Sample dataset (15 profiles)
│   ├── skills_taxonomy.csv   # 40+ skills with weights/domains
│   └── analysis_results.csv  # Auto-generated on analysis
├── templates/
│   ├── index.html            # Main analyzer UI
│   └── dashboard.html        # Analytics dashboard
├── static/
│   ├── css/style.css         # Dark brutalist theme
│   └── js/
│       ├── main.js           # Analyzer logic + fetch calls
│       └── dashboard.js      # Chart.js dashboard logic
└── uploads/                  # Temp folder (auto-cleaned)
```

---

## ⚙️ Features

| Feature | Details |
|---|---|
| Resume Parsing | PDF, DOCX, TXT support |
| NLP Analysis | TF-IDF + Cosine Similarity |
| Skill Extraction | 40+ skills taxonomy with domain weights |
| Scoring | 0–100 match score vs job description |
| Classification | Top Candidate / Good Fit / Average Fit / Not Suitable |
| Batch Mode | Analyze multiple resumes at once |
| Dashboard | Chart.js charts — score dist, classification, top skills |
| CSV Export | Download all results as CSV |
| Prompt-driven | Custom classification criteria per analysis |

---

## 🎯 How Classification Works

1. Resume text extracted from file
2. Skills matched against 40-skill taxonomy with domain weights
3. TF-IDF vectorization of resume vs job description
4. Cosine similarity score computed (0–100)
5. Skill weight bonus added (up to +30 pts)
6. Prompt criteria adjusts classification thresholds:
   - Senior role: Top Candidate ≥ 80
   - Fresher role: Top Candidate ≥ 70
   - Default: Top Candidate ≥ 75

---

## 📊 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Main analyzer UI |
| GET | `/dashboard` | Analytics dashboard |
| POST | `/api/analyze` | Analyze single resume |
| POST | `/api/analyze/batch` | Analyze multiple resumes |
| GET | `/api/dashboard/stats` | Get analytics stats (JSON) |
| GET | `/api/leaderboard` | Top 10 candidates |
| GET | `/api/export/csv` | Download results CSV |

---

## 🧪 Test with Sample Resumes

Create a `.txt` file with content like:
```
Arun Kumar
arun@email.com | +91 9876543210

Skills: Python, Machine Learning, TensorFlow, NLP, SQL, Pandas, scikit-learn
Education: B.Tech CSE, Anna University, 2022
Experience: 2 years of experience in ML model development
```

Then upload it with the "ML Engineer" quick prompt.
