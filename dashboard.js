// ===========================
// ResumeIQ — Dashboard JS
// ===========================

const CHART_DEFAULTS = {
  color: '#e8e8f0',
  gridColor: 'rgba(255,255,255,0.05)',
  font: 'DM Sans',
};

Chart.defaults.color = CHART_DEFAULTS.color;
Chart.defaults.font.family = CHART_DEFAULTS.font;

async function loadDashboard() {
  try {
    const [statsRes, lbRes] = await Promise.all([
      fetch('/api/dashboard/stats'),
      fetch('/api/leaderboard')
    ]);
    const stats = await statsRes.json();
    const leaderboard = await lbRes.json();

    updateStatCards(stats);
    renderScoreChart(stats.score_distribution);
    renderClassChart(stats.classification_dist);
    renderSkillsChart(stats.top_skills);
    renderExpChart(stats.experience_distribution);
    renderLeaderboard(leaderboard);
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

function updateStatCards(stats) {
  animateNumber('totalAnalyzed', stats.total_analyzed || 0);
  animateNumber('avgScore', stats.avg_score || 0, true);
  animateNumber('topCandidates', stats.top_candidates || 0);
}

function animateNumber(id, target, isFloat = false) {
  const el = document.getElementById(id);
  if (!el) return;
  let start = 0;
  const step = target / 40;
  const timer = setInterval(() => {
    start += step;
    if (start >= target) { start = target; clearInterval(timer); }
    el.textContent = isFloat ? start.toFixed(1) : Math.floor(start);
  }, 30);
}

function renderScoreChart(data) {
  if (!data || !Object.keys(data).length) return;
  const ctx = document.getElementById('scoreChart').getContext('2d');
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: Object.keys(data),
      datasets: [{
        label: 'Candidates',
        data: Object.values(data),
        backgroundColor: [
          'rgba(239,83,80,0.7)',
          'rgba(255,183,77,0.7)',
          'rgba(79,195,247,0.7)',
          'rgba(124,107,255,0.7)',
          'rgba(0,229,176,0.7)',
        ],
        borderColor: [
          '#ef5350', '#ffb74d', '#4fc3f7', '#7c6bff', '#00e5b0'
        ],
        borderWidth: 1,
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor } },
        y: { grid: { color: CHART_DEFAULTS.gridColor }, beginAtZero: true }
      }
    }
  });
}

function renderClassChart(data) {
  if (!data || !Object.keys(data).length) return;
  const ctx = document.getElementById('classChart').getContext('2d');
  const colorMap = {
    'Top Candidate': '#00e5b0',
    'Good Fit': '#4fc3f7',
    'Average Fit': '#ffb74d',
    'Not Suitable': '#ef5350',
  };

  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(data),
      datasets: [{
        data: Object.values(data),
        backgroundColor: Object.keys(data).map(k => colorMap[k] || '#7c6bff'),
        borderColor: '#13131e',
        borderWidth: 3,
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { padding: 12, usePointStyle: true, pointStyle: 'circle' }
        }
      }
    }
  });
}

function renderSkillsChart(data) {
  if (!data || !Object.keys(data).length) return;
  const sorted = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const ctx = document.getElementById('skillsChart').getContext('2d');

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sorted.map(([k]) => k),
      datasets: [{
        label: 'Frequency',
        data: sorted.map(([, v]) => v),
        backgroundColor: 'rgba(124,107,255,0.5)',
        borderColor: '#7c6bff',
        borderWidth: 1,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor }, beginAtZero: true },
        y: { grid: { color: CHART_DEFAULTS.gridColor } }
      }
    }
  });
}

function renderExpChart(data) {
  if (!data || !Object.keys(data).length) return;
  const ctx = document.getElementById('expChart').getContext('2d');

  new Chart(ctx, {
    type: 'pie',
    data: {
      labels: Object.keys(data),
      datasets: [{
        data: Object.values(data),
        backgroundColor: [
          'rgba(0,229,176,0.7)',
          'rgba(124,107,255,0.7)',
          'rgba(79,195,247,0.7)',
          'rgba(255,183,77,0.7)',
          'rgba(255,107,107,0.7)',
        ],
        borderColor: '#13131e',
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { padding: 10, usePointStyle: true }
        }
      }
    }
  });
}

function renderLeaderboard(data) {
  const el = document.getElementById('leaderboard');
  if (!data || !data.length) {
    el.innerHTML = '<div class="loading-placeholder">No data yet. Analyze some resumes first!</div>';
    return;
  }

  const rankColors = ['gold', 'silver', 'bronze'];
  const rankEmojis = ['🥇', '🥈', '🥉'];

  el.innerHTML = data.map((c, i) => {
    const rankClass = rankColors[i] || '';
    const rankLabel = i < 3 ? rankEmojis[i] : `#${i + 1}`;
    const classification = c.classification || c.category || '—';
    const exp = c.experience_years !== undefined ? `${c.experience_years} yr exp` : '';
    return `
      <div class="lb-row">
        <div class="lb-rank ${rankClass}">${rankLabel}</div>
        <div class="lb-name">${c.name || 'Unknown'}</div>
        <div class="lb-class">${classification} ${exp ? '· ' + exp : ''}</div>
        <div class="lb-score">${c.score}</div>
      </div>
    `;
  }).join('');
}

// Init
loadDashboard();
