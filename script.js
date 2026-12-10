'use strict';

const STORAGE_KEY = 'cgpa-calculator-state-v1';
const GRADES = [
  { letter: 'A', points: 4, label: 'Excellent' },
  { letter: 'B', points: 3, label: 'Good' },
  { letter: 'C', points: 2, label: 'Average' },
  { letter: 'D', points: 1, label: 'Pass' },
  { letter: 'F', points: 0, label: 'Fail' }
];
const UNIT_OPTIONS = [1, 2, 3, 4, 5, 6];
const app = document.getElementById('screen-content');
const printReport = document.getElementById('print-report');

const state = {
  activeTab: 'overview',
  semesters: [],
  activeSemesterId: '',
  editingSemesterId: null,
  editingSemesterName: '',
  confirmReset: false
};

function defaultState() {
  return {
    semesters: [{ id: 'sem-1', name: 'First Semester', courses: [] }],
    activeSemesterId: 'sem-1'
  };
}

function loadState() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (_) { saved = null; }
  const source = saved && Array.isArray(saved.semesters) && saved.semesters.length ? saved : defaultState();
  const semesters = source.semesters.slice(0, 2).map((semester, index) => ({
    id: String(semester.id || `sem-${index + 1}`),
    name: semester.name === 'Semester 1' ? 'First Semester' : semester.name === 'Semester 2' ? 'Second Semester' : String(semester.name || (index ? 'Second Semester' : 'First Semester')),
    courses: Array.isArray(semester.courses) ? semester.courses.map((course, courseIndex) => ({
      id: String(course.id || `course-${index}-${courseIndex}`),
      name: String(course.name || 'Untitled course'),
      creditUnits: UNIT_OPTIONS.includes(Number(course.creditUnits)) ? Number(course.creditUnits) : 3,
      grade: GRADES.some(grade => grade.letter === course.grade) ? course.grade : 'D'
    })) : []
  }));
  state.semesters = semesters;
  state.activeSemesterId = semesters.some(s => s.id === source.activeSemesterId) ? source.activeSemesterId : semesters[0].id;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ semesters: state.semesters, activeSemesterId: state.activeSemesterId, scaleId: '4.0-standard' }));
  } catch (_) { /* Storage may be disabled when opened from a restricted file origin. */ }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function activeSemester() {
  return state.semesters.find(semester => semester.id === state.activeSemesterId) || state.semesters[0];
}

function gradePoint(grade) {
  const found = GRADES.find(item => item.letter === grade);
  return found ? found.points : 0;
}

function courseQualityPoints(course) {
  return gradePoint(course.grade) * Number(course.creditUnits || 0);
}

function semesterMetrics(semester) {
  const totalCreditUnits = semester.courses.reduce((total, course) => total + (Number(course.creditUnits) || 0), 0);
  const totalGradePoints = semester.courses.reduce((total, course) => total + courseQualityPoints(course), 0);
  return {
    totalCourses: semester.courses.length,
    totalCreditUnits,
    totalGradePoints,
    gpa: totalCreditUnits ? totalGradePoints / totalCreditUnits : 0
  };
}

function cumulativeMetrics() {
  const allCourses = state.semesters.flatMap(semester => semester.courses);
  const totalCreditUnits = allCourses.reduce((total, course) => total + (Number(course.creditUnits) || 0), 0);
  const totalGradePoints = allCourses.reduce((total, course) => total + courseQualityPoints(course), 0);
  return {
    totalSemesters: state.semesters.length,
    totalCourses: allCourses.length,
    totalCreditUnits,
    totalGradePoints,
    cgpa: totalCreditUnits ? totalGradePoints / totalCreditUnits : 0
  };
}

function fixed(value) { return Number(value).toFixed(2); }
function numberText(value) { return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2))); }

function setTab(tab) {
  state.activeTab = tab;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navMarkup() {
  document.querySelectorAll('[data-tab]').forEach(button => {
    button.classList.toggle('active', button.dataset.tab === state.activeTab);
    button.setAttribute('aria-current', button.dataset.tab === state.activeTab ? 'page' : 'false');
  });
}

function overviewMarkup() {
  const hasCourses = cumulativeMetrics().totalCourses > 0;
  return `
    <div class="hero-grid">
      <section class="hero-copy">
        <h1>Calculate your GPA and CGPA</h1>
        <div class="stack-4">
          <p>A simple tool for calculating your semester GPA and cumulative CGPA.</p>
          <p>Track your courses, credit units, and grades — and get accurate results instantly.</p>
        </div>
        <div class="hero-actions">
          <button class="button button-blue" type="button" data-action="start-courses"><span>${hasCourses ? 'Add Courses' : 'Start Calculating'}</span><span aria-hidden="true">→</span></button>
          ${hasCourses ? '<button class="button button-light" type="button" data-action="view-results">View Results</button>' : ''}
        </div>
      </section>
      <aside class="formula-card">
        <h2>How GPA Works</h2>
        <p>Your GPA is calculated using:</p>
        <p class="formula">GPA = Total Grade Points ÷ Total Credit Units</p>
        <p>You can view the full grade scale on the <button class="text-link" type="button" data-action="view-scale">Grade Scale</button> page.</p>
      </aside>
    </div>`;
}

function semesterChipMarkup(semester) {
  const selected = semester.id === state.activeSemesterId;
  if (state.editingSemesterId === semester.id) {
    return `<div class="semester-edit">
      <input type="text" value="${escapeHTML(state.editingSemesterName)}" aria-label="Semester name" data-semester-input>
      <button type="button" aria-label="Save semester name" data-action="save-semester" data-semester-id="${escapeHTML(semester.id)}">✓</button>
      <button type="button" aria-label="Cancel rename" data-action="cancel-semester">×</button>
    </div>`;
  }
  return `<div class="semester-chip${selected ? ' active' : ''}">
    <button type="button" data-action="select-semester" data-semester-id="${escapeHTML(semester.id)}">${escapeHTML(semester.name)}</button>
    ${selected ? `<button class="chip-action" type="button" aria-label="Rename ${escapeHTML(semester.name)}" data-action="edit-semester" data-semester-id="${escapeHTML(semester.id)}">✎</button>` : ''}
    ${state.semesters.length > 1 ? `<button class="chip-action" type="button" aria-label="Remove ${escapeHTML(semester.name)}" data-action="remove-semester" data-semester-id="${escapeHTML(semester.id)}">×</button>` : ''}
  </div>`;
}

function courseListMarkup(semester) {
  if (!semester.courses.length) return '<div class="empty-state">Your added courses will appear here.</div>';
  return `<ul class="course-items">${semester.courses.map(course => `<li class="course-item">
    <p class="course-item-name">${escapeHTML(course.name)} <span aria-hidden="true">—</span> <span class="course-meta">${course.creditUnits} ${course.creditUnits === 1 ? 'unit' : 'units'}</span> <span aria-hidden="true">—</span> <span class="course-grade">${escapeHTML(course.grade)}</span></p>
    <button class="remove-course" type="button" data-action="remove-course" data-course-id="${escapeHTML(course.id)}">Remove</button>
  </li>`).join('')}</ul>`;
}

function coursesMarkup() {
  const semester = activeSemester();
  const hasAnyCourses = state.semesters.some(item => item.courses.length);
  const gradeOptions = GRADES.map(grade => `<option value="${grade.letter}">${grade.letter}</option>`).join('');
  const unitOptions = UNIT_OPTIONS.map(unit => `<option value="${unit}"${unit === 3 ? ' selected' : ''}>${unit} ${unit === 1 ? 'unit' : 'units'}</option>`).join('');
  return `<div class="stack-8">
    <div class="page-heading">
      <h1>Courses</h1>
      <p>Add your courses for this semester.</p>
      <div class="semester-row">
        ${state.semesters.map(semesterChipMarkup).join('')}
        ${state.semesters.length < 2 ? `<button class="button button-add-semester" type="button" data-action="add-semester">＋ <span>${state.semesters.some(item => item.name === 'First Semester' || item.id === 'sem-1') ? 'Add Second Semester' : 'Add First Semester'}</span></button>` : ''}
      </div>
    </div>
    <div class="course-layout">
      <form id="course-form" class="card form-card">
        <h2 class="display">Add Course</h2>
        <div class="form-field"><label for="course-name">Course Name or Code</label><input id="course-name" name="courseName" type="text" placeholder="e.g., CSC 101" autocomplete="off"></div>
        <div class="form-row">
          <div class="form-field"><label for="credit-units">Credit Units</label><select id="credit-units" name="creditUnits">${unitOptions}</select></div>
          <div class="form-field"><label for="course-grade">Grade</label><select id="course-grade" name="grade">${gradeOptions}</select></div>
        </div>
        <p id="form-error" class="form-error" role="alert" hidden>Please enter a course name or code.</p>
        <button class="button button-blue form-submit" type="submit">＋ <span>Add Course</span></button>
      </form>
      <div>
        <section class="card course-list">
          <div class="card-header"><h2 class="display">Your Courses</h2>
            ${hasAnyCourses ? (state.confirmReset ? '<div class="reset-area"><span>Clear all?</span><button class="confirm" type="button" data-action="confirm-reset">Confirm</button><button class="cancel" type="button" data-action="cancel-reset">Cancel</button></div>' : '<button class="reset-link" type="button" data-action="start-reset">Reset</button>') : ''}
          </div>
          ${courseListMarkup(semester)}
        </section>
        <div class="results-link-row"><button class="button button-dark" type="button" data-action="view-results">View Results <span aria-hidden="true">→</span></button></div>
      </div>
    </div>
  </div>`;
}

function resultsMarkup() {
  const metrics = cumulativeMetrics();
  const semester = activeSemester();
  const activeMetrics = semesterMetrics(semester);
  if (!metrics.totalCourses) {
    return `<div class="stack-6"><div class="page-heading"><h1>Results</h1></div><section class="card no-results"><h2 class="display">No results yet.</h2><p>Add your courses and grades to see your semester GPA and cumulative CGPA.</p><button class="button button-blue" type="button" data-action="start-courses">Go to Courses</button></section></div>`;
  }
  const rows = state.semesters.flatMap(item => item.courses).map(course => `<tr>
    <td>${escapeHTML(course.name)}</td><td class="num mono">${course.creditUnits}</td><td class="center mono">${escapeHTML(course.grade)}</td><td class="num mono">${gradePoint(course.grade)}</td><td class="num mono">${numberText(courseQualityPoints(course))}</td>
  </tr>`).join('');
  return `<div>
    <div class="results-header"><div class="page-heading"><h1>Results</h1><p>Your GPA and CGPA based on the courses you added.</p></div><div class="results-actions"><button class="button button-light" type="button" data-action="start-courses">✎ <span>Edit Courses</span></button><button class="button button-blue" type="button" data-action="print">▣ <span>Save as PDF</span></button></div></div>
    <section class="metric-grid">
      <div class="metric-card primary"><div class="metric-label">Cumulative CGPA</div><p class="metric-value">${fixed(metrics.cgpa)}</p></div>
      <div class="card metric-card"><div class="metric-label">${escapeHTML(semester.name)} GPA</div><p class="metric-value">${fixed(activeMetrics.gpa)}</p></div>
      <div class="card metric-card summary-card"><h2>Summary</h2><div class="summary-line"><span>Total Grade Points:</span><strong>${numberText(metrics.totalGradePoints)}</strong></div><div class="summary-line"><span>Total Credit Units:</span><strong>${metrics.totalCreditUnits}</strong></div></div>
    </section>
    <section class="card table-card"><div class="card-header"><h2 class="display">Courses</h2></div><div class="table-scroll"><table><thead><tr><th>Course</th><th class="num">Units</th><th class="center">Grade</th><th class="num">Grade Points</th><th class="num">Total GP</th></tr></thead><tbody>${rows}</tbody></table></div></section>
  </div>`;
}

function scaleMarkup() {
  return `<div class="scale-wrap"><div class="page-heading"><h1>Grade Scale</h1><p>This calculator uses the standard 4-point grading system.</p></div><section class="card scale-card"><div class="table-scroll"><table><thead><tr><th>Grade</th><th>Meaning</th><th class="num">Grade Points</th></tr></thead><tbody>${GRADES.map(grade => `<tr><td class="mono">${grade.letter}</td><td>${grade.label}</td><td class="num mono">${grade.points.toFixed(1)}</td></tr>`).join('')}</tbody></table></div></section><p class="scale-note">Your GPA is calculated by dividing your total grade points by your total credit units.</p></div>`;
}

function printMarkup() {
  const metrics = cumulativeMetrics();
  return `<div class="print-report"><div class="print-report-header"><div><h1>CGPA Academic Summary Report</h1><p>Scale: 4.0 Scale · Generated ${new Date().toLocaleDateString()}</p></div><div class="print-score"><small>Cumulative CGPA</small><strong>${fixed(metrics.cgpa)} / 4.00</strong></div></div>${state.semesters.map(semester => {
    const semesterSummary = semesterMetrics(semester);
    const rows = semester.courses.length ? `<table><thead><tr><th>Course</th><th class="num">Units</th><th class="center">Grade</th><th class="num">GP</th><th class="num">GP × CU</th></tr></thead><tbody>${semester.courses.map(course => `<tr><td>${escapeHTML(course.name)}</td><td class="num mono">${course.creditUnits}</td><td class="center mono">${course.grade}</td><td class="num mono">${gradePoint(course.grade)}</td><td class="num mono">${numberText(courseQualityPoints(course))}</td></tr>`).join('')}</tbody></table>` : '<p>No courses recorded.</p>';
    return `<div class="print-semester"><div class="print-semester-heading"><strong>${escapeHTML(semester.name)}</strong><span>GPA: ${fixed(semesterSummary.gpa)} · ${semesterSummary.totalCreditUnits} Units · ${numberText(semesterSummary.totalGradePoints)} GP</span></div>${rows}</div>`;
  }).join('')}</div>`;
}

function render() {
  if (state.activeTab === 'overview') app.innerHTML = overviewMarkup();
  if (state.activeTab === 'courses') app.innerHTML = coursesMarkup();
  if (state.activeTab === 'results') app.innerHTML = resultsMarkup();
  if (state.activeTab === 'scale') app.innerHTML = scaleMarkup();
  printReport.innerHTML = printMarkup();
  navMarkup();
  saveState();
  if (state.editingSemesterId) {
    const input = document.querySelector('[data-semester-input]');
    if (input) { input.focus(); input.select(); }
  }
}

function addCourse(form) {
  const name = form.courseName.value.trim();
  const error = document.getElementById('form-error');
  if (!name) { error.hidden = false; form.courseName.focus(); return; }
  error.hidden = true;
  activeSemester().courses.push({ id: `course-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, creditUnits: Number(form.creditUnits.value), grade: form.grade.value });
  render();
  document.getElementById('course-name')?.focus();
}

document.addEventListener('click', event => {
  const tabButton = event.target.closest('[data-tab]');
  if (tabButton) { setTab(tabButton.dataset.tab); return; }
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (action === 'print') { window.print(); return; }
  if (action === 'start-courses' || action === 'view-results' && state.activeTab !== 'results') { setTab(action === 'view-results' ? 'results' : 'courses'); return; }
  if (action === 'view-scale') { setTab('scale'); return; }
  if (action === 'select-semester') { state.activeSemesterId = actionButton.dataset.semesterId; render(); return; }
  if (action === 'add-semester' && state.semesters.length < 2) {
    const hasFirst = state.semesters.some(semester => semester.name === 'First Semester' || semester.id === 'sem-1');
    const id = hasFirst ? 'sem-2' : 'sem-1';
    state.semesters.push({ id, name: hasFirst ? 'Second Semester' : 'First Semester', courses: [] });
    state.activeSemesterId = id;
    render();
    return;
  }
  if (action === 'edit-semester') {
    const semester = state.semesters.find(item => item.id === actionButton.dataset.semesterId);
    state.editingSemesterId = semester.id;
    state.editingSemesterName = semester.name;
    render();
    return;
  }
  if (action === 'save-semester') {
    const semester = state.semesters.find(item => item.id === actionButton.dataset.semesterId);
    const name = state.editingSemesterName.trim();
    if (name) semester.name = name;
    state.editingSemesterId = null;
    state.editingSemesterName = '';
    render();
    return;
  }
  if (action === 'cancel-semester') { state.editingSemesterId = null; state.editingSemesterName = ''; render(); return; }
  if (action === 'remove-semester') {
    if (state.semesters.length <= 1) return;
    const id = actionButton.dataset.semesterId;
    state.semesters = state.semesters.filter(semester => semester.id !== id);
    if (!state.semesters.some(semester => semester.id === state.activeSemesterId)) state.activeSemesterId = state.semesters[0].id;
    render();
    return;
  }
  if (action === 'remove-course') {
    const semester = activeSemester();
    semester.courses = semester.courses.filter(course => course.id !== actionButton.dataset.courseId);
    render();
    return;
  }
  if (action === 'start-reset') { state.confirmReset = true; render(); return; }
  if (action === 'cancel-reset') { state.confirmReset = false; render(); return; }
  if (action === 'confirm-reset') { state.semesters = [{ id: 'sem-1', name: 'First Semester', courses: [] }]; state.activeSemesterId = 'sem-1'; state.confirmReset = false; render(); }
});

document.addEventListener('submit', event => {
  if (event.target.id === 'course-form') { event.preventDefault(); addCourse(event.target); }
});

document.addEventListener('input', event => {
  if (event.target.matches('[data-semester-input]')) state.editingSemesterName = event.target.value;
});

document.addEventListener('keydown', event => {
  if (!event.target.matches('[data-semester-input]')) return;
  if (event.key === 'Enter') document.querySelector('[data-action="save-semester"]')?.click();
  if (event.key === 'Escape') document.querySelector('[data-action="cancel-semester"]')?.click();
});

loadState();
render();
