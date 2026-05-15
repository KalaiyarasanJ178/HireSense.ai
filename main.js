// ===========================
// main.js - HireSense.ai
// ===========================

let currentMode = 'single';
let selectedFile = null;
let selectedBatchFiles = [];

// Quick prompt presets
const PROMPTS = {
  ml: {
    jd: "Looking for an ML Engineer with experience in Python, TensorFlow/PyTorch, scikit-learn, and NLP. Should have 2+ years of hands-on experience with machine learning model development and deployment.",
    criteria: "Classify for a mid-level ML Engineer role. Prioritize AI/ML skills, Python expertise, and data science experience."
  },
  frontend: {
    jd: "Seeking a Frontend Developer skilled in React, TypeScript, CSS, and modern web development practices. Experience with state management and REST API integration preferred.",
    criteria: "Classify for a frontend developer position. Prioritize React, JavaScript/TypeScript skills and UI/UX awareness."
  },
  data: {
    jd: "Data Analyst role requiring SQL, Excel, Power BI or Tableau, and statistical analysis skills. Python or R is a bonus.",
    criteria: "Classify for a data analyst role. Focus on data tools, SQL, and visualization skills."
  },
  devops: {
    jd: "DevOps Engineer needed with expertise in AWS/GCP, Docker, Kubernetes, CI/CD pipelines, and Infrastructure as Code (Terraform).",
    criteria: "Classify for a DevOps/Cloud Engineer role. Prioritize cloud platforms, container tech, and automation tools."
  },
  fresher: {
    jd: "Entry-level software developer position open to freshers. Looking for strong fundamentals in any programming language, willingness to learn, and project experience.",
    criteria: "Classify as a fresher/entry-level role. Be lenient on experience years. Focus on skills and project work."
  }
};

function setMode(mode) {
  currentMode = mode;
  document.getElementById('singleMode').classList.toggle('active', mode === 'single');
  document.getElementById('batchMode').classList.toggle('active', mode === 'batch');
  document.getElementById('singleUpload').style.display = mode === 'single' ? 'block' : 'none';
  document.getElementById('batchUpload').style.display = mode === 'batch' ? 'block' : 'none';
  document.getElementById('singleNameGroup').style.display = mode === 'single' ? 'block' : 'none';
  document.getElementById('uploadTitle').textContent = mode === 'single' ? 'Upload Resume' : 'Batch Upload';
  document.getElementById('resultsSection').classList.add('hidden');
}

function setPrompt(type) {
  const p = PROMPTS[type];
  if (!p) return;
  document.getElementById('jobDescription').value = p.jd;
  document.getElementById('promptCriteria').value = p.criteria;
  showToast(`Loaded "${type}" prompt template`, 'success');
}

function handleFileSelect(input) {
  const file = input.files[0];
  if (!file) return;
  selectedFile = file;

  document.getElementById('fileInfo').innerHTML = `
    <span>📄</span>
    <span class="file-name">${file.name}</span>
    <span class="file-size">${formatBytes(file.size)}</span>
  `;
  document.getElementById('fileInfo').classList.remove('hidden');
  document.getElementById('analyzeBtn').disabled = false;

  document.getElementById('dropZone').style.borderColor = 'var(--accent2)';
}

function handleBatchSelect(input) {
  selectedBatchFiles = Array.from(input.files);
  const listEl = document.getElementById('batchFileList');

  if (!selectedBatchFiles.length) return;

  listEl.innerHTML = selectedBatchFiles.map(f => `
    <div class="batch-file-item">
      <span>📄</span>
      <span class="bf-name">${f.name}</span>
      <span class="bf-size">${formatBytes(f.size)}</span>
    </div>
  `).join('');

  listEl.classList.remove('hidden');
  document.getElementById('batchAnalyzeBtn').disabled = false;
  showToast(`${selectedBatchFiles.length} files selected`, 'success');
}

async function analyzeSingle() {
  if (!selectedFile) return showToast('Please select a resume file', 'error');

  const jd = document.getElementById('jobDescription').value;
  const criteria = document.getElementById('promptCriteria').value;
  const name = document.getElementById('candidateName').value;

  setLoading(true);

  const formData = new FormData();
  formData.append('resume', selectedFile);
  formData.append('job_description', jd);
  formData.append('prompt_criteria', criteria);
  if (name) formData.append('candidate_name', name);

  try {
    const res = await fetch('/api/analyze', { method: 'POST', body: formData });
    const data = await res.json();

    if (data.error) {
      showToast(data.error, 'error');
    } else {
      renderSingleResult(data);
      showToast('Analysis complete!', 'success');
    }
  } catch (err) {
    showToast('Server error. Is Flask running?', 'error');
  } finally {
    setLoading(false);
  }
}

async function analyzeBatch() {
  if (!selectedBatchFiles.length) return showToast('Please select resume files', 'error');

  const jd = document.getElementById('jobDescription').value;
  const criteria = document.getElementById('promptCriteria').value;

  setLoading(true, 'Analyzing all resumes...');

  const formData = new FormData();
  selectedBatchFiles.forEach(f => formData.append('resumes', f));
  formData.append('job_description', jd);
  formData.append('prompt_criteria', criteria);

  try {
    const res = await fetch('/api/analyze/batch', { method: 'POST', body: formData });
    const data = await res.json();

    if (data.error) {
      showToast(data.error, 'error');
    } else {
      renderBatchResult(data);
      showToast(`Analyzed ${data.total} resumes!`, 'success');
    }
  } catch (err) {
    showToast('Server error. Is Flask running?', 'error');
  } finally {
    setLoading(false);
  }
}

function renderSingleResult(d) {
  const scoreColor = d.classification_color || '#7c6bff';
  const scorePercent = d.score;

  document.getElementById('singleResult').innerHTML = `
    <div class="result-card">
      <div class="result-header">
        <div>
          <div class="result-name">${d.name}</div>
          <div class="result-contact">📧 ${d.email} &nbsp;|&nbsp; 📞 ${d.phone}</div>
          <div style="margin-top:0.8rem">
            <span class="result-badge" style="color:${scoreColor}; border-color:${scoreColor};">
              ${d.classification}
            </span>
          </div>
        </div>
        <div class="score-circle">
          <div class="score-number" style="color:${scoreColor}">${d.score}</div>
          <div class="score-label">Match Score</div>
          <div class="score-bar-wrap" style="width:100px">
            <div class="score-bar-bg">
              <div class="score-bar-fill" id="scoreBar" style="width:0%"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="result-body">
        <div class="result-section">
          <h4>Candidate Info</h4>
          <div class="info-row"><span class="info-key">Education</span><span class="info-val">${d.education}</span></div>
          <div class="info-row"><span class="info-key">Experience</span><span class="info-val">${d.experience_years} yr${d.experience_years !== 1 ? 's' : ''}</span></div>
          <div class="info-row"><span class="info-key">Skills Found</span><span class="info-val">${d.total_skills_found}</span></div>
          <div class="info-row"><span class="info-key">Analyzed At</span><span class="info-val">${d.analyzed_at}</span></div>
        </div>

        <div class="result-section">
          <h4>Skills Detected (${d.skills.length})</h4>
          <div class="skills-cloud">
            ${d.skill_details.map(s => `<span class="skill-tag ${getDomainClass(s.domain)}">${s.skill}</span>`).join('') || '<span style="color:var(--text-muted)">No known skills detected</span>'}
          </div>
        </div>

        <div class="result-section">
          <h4>Recommendations</h4>
          <ul class="rec-list">
            ${d.recommendations.map(r => `<li class="rec-item">${r}</li>`).join('')}
          </ul>
        </div>

        <div class="result-section">
          <h4>Domain Breakdown</h4>
          ${renderDomainBreakdown(d.domain_breakdown)}
        </div>
      </div>
    </div>
  `;

  document.getElementById('resultsSection').classList.remove('hidden');
  document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });

  setTimeout(() => {
    const bar = document.getElementById('scoreBar');
    if (bar) bar.style.width = scorePercent + '%';
  }, 100);
}

function renderBatchResult(data) {
  const { results, summary, total } = data;

  const summaryHTML = `
    <div class="batch-summary">
      <div class="batch-stat">
        <div class="batch-stat-num" style="color:var(--accent2)">${total}</div>
        <div class="batch-stat-label">Total Analyzed</div>
      </div>
      <div class="batch-stat">
        <div class="batch-stat-num" style="color:#7c6bff">${summary.top_candidates}</div>
        <div class="batch-stat-label">Top Candidates</div>
      </div>
      <div class="batch-stat">
        <div class="batch-stat-num" style="color:#4fc3f7">${summary.good_fit}</div>
        <div class="batch-stat-label">Good Fit</div>
      </div>
      <div class="batch-stat">
        <div class="batch-stat-num" style="color:#ffb74d">${summary.average_fit}</div>
        <div class="batch-stat-label">Average Fit</div>
      </div>
      <div class="batch-stat">
        <div class="batch-stat-num" style="color:#ef5350">${summary.not_suitable}</div>
        <div class="batch-stat-label">Not Suitable</div>
      </div>
    </div>
  `;

  const tableRows = results.map((r, i) => `
    <div class="batch-table-row">
      <span><strong>${r.name}</strong><br><small style="color:var(--text-muted)">${r.filename || ''}</small></span>
      <span>${r.score} / 100</span>
      <span>${r.total_skills_found}</span>
      <span>${r.experience_years} yr${r.experience_years !== 1 ? 's' : ''}</span>
      <span><span class="result-badge" style="color:${r.classification_color}; border-color:${r.classification_color}; font-size:0.72rem; padding:0.25rem 0.6rem">${r.classification}</span></span>
    </div>
  `).join('');

  document.getElementById('batchResult').innerHTML = `
    ${summaryHTML}
    <div class="batch-table">
      <div class="batch-table-header">
        <span>Candidate</span>
        <span>Score</span>
        <span>Skills</span>
        <span>Experience</span>
        <span>Classification</span>
      </div>
      ${tableRows}
    </div>
  `;

  document.getElementById('resultsSection').classList.remove('hidden');
  document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
}

function renderDomainBreakdown(domainBreakdown) {
  if (!domainBreakdown || !Object.keys(domainBreakdown).length) return '<span style="color:var(--text-muted)">—</span>';

  const domainColors = {
    'AI/ML': 'var(--accent)',
    'Web': 'var(--accent2)',
    'Data': 'var(--gold)',
    'DevOps': '#ff6b6b',
    'General': 'var(--text-muted)',
    'Mobile': '#a5f3fc',
    'Systems': '#d4d4d4',
    'Design': '#f9a8d4',
  };

  return Object.entries(domainBreakdown).map(([domain, info]) => `
    <div class="info-row">
      <span class="info-key" style="color:${domainColors[domain] || 'var(--text-muted)'}">${domain}</span>
      <span class="info-val">${info.count} skill${info.count > 1 ? 's' : ''}</span>
    </div>
  `).join('');
}

function getDomainClass(domain) {
  const map = { 'AI/ML': 'ai', 'Web': 'web', 'Data': 'data', 'DevOps': 'devops' };
  return map[domain] || 'other';
}

function setLoading(on, msg = 'Analyzing resume...') {
  const loadingEl = document.getElementById('loadingState');
  const singleEl = document.getElementById('singleUpload');
  const batchEl = document.getElementById('batchUpload');
  document.querySelector('.loading-text').textContent = msg;

  if (on) {
    loadingEl.classList.remove('hidden');
    singleEl.style.display = 'none';
    batchEl.style.display = 'none';
  } else {
    loadingEl.classList.add('hidden');
    if (currentMode === 'single') singleEl.style.display = 'block';
    else batchEl.style.display = 'block';
  }
}

function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3000);
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// Drag & Drop support
['dropZone', 'batchDropZone'].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
  el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drag-over');
    const files = e.dataTransfer.files;
    if (id === 'dropZone' && files.length) {
      document.getElementById('resumeFile').files = files;
      handleFileSelect({ files: files });
    } else if (id === 'batchDropZone' && files.length) {
      document.getElementById('batchFiles').files = files;
      handleBatchSelect({ files: files });
    }
  });
});