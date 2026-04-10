import { useMemo, useState, useEffect } from 'react';
import ModulesPage from './ModulesPage';
import ClassesPage from './ClassesPage';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar, Pie } from 'react-chartjs-2';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

const positiveWords = ['great', 'good', 'clear', 'helpful', 'strong', 'positive', 'encouraging'];
const negativeWords = ['slow', 'confusing', 'bad', 'unclear', 'hard', 'boring', 'weak'];

const engagementRatings = {
  Active: 90,
  Average: 65,
  Low: 40,
};

const defaultStudents = [];

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [activeSection, setActiveSection] = useState('notes');
  const [showClassesPage, setShowClassesPage] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const [showModulesPage, setShowModulesPage] = useState(false);
  const [selectedModule, setSelectedModule] = useState(null);

  // Per-module state (for demo, using same structure for each module)
  const [modulesData, setModulesData] = useState([
    {}, {}, {}, {}, {}
  ]);

  const [notesText, setNotesText] = useState('');
  const [savedNotes, setSavedNotes] = useState([]);
  const [analysis, setAnalysis] = useState({
    score: 0,
    wordCount: 0,
    readability: 'Easy',
    suggestions: [],
  });
  const [uploadMessage, setUploadMessage] = useState('');

  const [engagementForm, setEngagementForm] = useState({
    student: '',
    attendance: '85',
    quiz: '80',
    feedback: 'Active',
  });
  const [students, setStudents] = useState(defaultStudents);

  const [backendFeedbacks, setBackendFeedbacks] = useState([]);
  const [engagementError, setEngagementError] = useState('');
  const [loginError, setLoginError] = useState('');
  const [feedbackFilterClass, setFeedbackFilterClass] = useState('');
  const [feedbackFilterModule, setFeedbackFilterModule] = useState('');

  const processedFeedbacks = useMemo(() => {
    return backendFeedbacks.map(fb => {
      const raw = fb.feedback;
      const tokens = raw.toLowerCase().split(/\s+/);
      const sentimentScore = Math.min(100, Math.max(20, tokens.reduce((sum, word) => sum + (positiveWords.includes(word) ? 10 : negativeWords.includes(word) ? -10 : 0), 50)));
      const keywords = Array.from(new Set(tokens.filter((word) => positiveWords.includes(word) || negativeWords.includes(word) || ['pace', 'clear', 'confusing', 'fast', 'slow', 'support'].includes(word)))).slice(0, 5);
      const sentiment = sentimentScore > 55 ? 'positive' : sentimentScore < 45 ? 'negative' : 'neutral';
      const importance = 1;
      return { 
        text: raw, 
        sentiment, 
        sentimentScore, 
        keywords, 
        importance,
        class: fb.class,
        module: fb.module,
        username: fb.username,
        timestamp: fb.timestamp
      };
    });
  }, [backendFeedbacks]);

  useEffect(() => {
    fetch('http://localhost:3002/students')
      .then(res => res.json())
      .then(data => {
        const studentArray = Object.entries(data).map(([usn, info]) => ({
          id: usn,
          label: info.name,
          attendance: info.attendance,
          quiz: 80,
          feedback: 'Active'
        }));
        setStudents(studentArray);
      })
      .catch(err => console.error('Error fetching students:', err));

    fetch('http://localhost:3002/feedbacks')
      .then(res => res.json())
      .then(data => setBackendFeedbacks(data))
      .catch(err => console.error('Error fetching feedbacks:', err));
  }, []);

  const eligibleStudents = useMemo(
    () => students.filter((student) => computeEligibility(student.attendance, student.quiz, student.feedback) === 'Eligible'),
    [students]
  );

  const contentScore = useMemo(() => analysis.score, [analysis.score]);
  const engagementScore = useMemo(() => {
    if (!students.length) return 0;
    const total = students.reduce((sum, student) => sum + computeEngagement(student.attendance, student.quiz, student.feedback), 0);
    return Math.round(total / students.length);
  }, [students]);
  const feedbackScore = useMemo(() => {
    const currentFeedbacks = processedFeedbacks.filter(item => {
      const classMatch = !feedbackFilterClass || item.class === feedbackFilterClass;
      const moduleMatch = !feedbackFilterModule || item.module === feedbackFilterModule;
      return classMatch && moduleMatch;
    });
    
    if (!currentFeedbacks.length) return 72;
    const total = currentFeedbacks.reduce((sum, item) => sum + (item.importance * item.sentimentScore), 0);
    return Math.round(Math.min(100, Math.max(40, total / currentFeedbacks.length)));
  }, [processedFeedbacks, feedbackFilterClass, feedbackFilterModule]);

  const overallScore = Math.round((contentScore * 0.35 + engagementScore * 0.35 + feedbackScore * 0.3) || 65);

  const lineChartData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      {
        label: 'Teacher Performance',
        data: [68, 72, 75, 78, 82, overallScore],
        borderColor: '#6d7cff',
        backgroundColor: 'rgba(109, 124, 255, 0.25)',
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const pieChartData = {
    labels: ['Content', 'Engagement', 'Feedback'],
    datasets: [
      {
        data: [contentScore, engagementScore, feedbackScore],
        backgroundColor: ['#6d7cff', '#4bc0c0', '#ff9f40'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function handleLogin(event) {
    event.preventDefault();
    if (!validateEmail(loginEmail)) {
      setLoginError('Enter a valid email address.');
      return;
    }
    if (loginPassword.length < 6) {
      setLoginError('Password must be at least 6 characters.');
      return;
    }
    setLoginError('');
    setLoggedIn(true);
    setShowClassesPage(true);
  }

  async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = async () => {
        const arrayBuffer = reader.result;
        try {
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let text = '';
          for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const content = await page.getTextContent();
            text += content.items.map((item) => item.str).join(' ') + ' ';
          }
          setUploadMessage(`Uploaded PDF: ${file.name}`);
          setNotesText(text.trim());
        } catch (error) {
          setUploadMessage(`Unable to read PDF: ${file.name}`);
          setNotesText('');
        }
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadMessage(`Uploaded file: ${file.name}`);
      setNotesText(reader.result);
    };
    reader.readAsText(file);
  }

  function analyzeNotes() {
    const raw = notesText.trim();
    const words = raw ? raw.split(/\s+/) : [];
    const sentences = raw.split(/[.!?]+/).filter(Boolean);
    const wordCount = words.length;
    const avgSentenceLength = sentences.length ? Math.round(wordCount / sentences.length) : 0;
    const keywordBonus = ['clarity', 'example', 'engagement', 'lesson', 'focus'].reduce(
      (sum, word) => (raw.toLowerCase().includes(word) ? sum + 5 : sum),
      0
    );
    let score = Math.min(100, Math.max(20, 80 + Math.min(15, wordCount / 20) - Math.min(15, avgSentenceLength / 3) + keywordBonus));
    if (wordCount < 20) score = Math.max(25, score - 18);

    const suggestions = [];
    if (avgSentenceLength > 18) suggestions.push('Simplify sentences');
    if (!raw.toLowerCase().includes('example')) suggestions.push('Add more examples');
    if (wordCount < 100) suggestions.push('Improve clarity');
    if (!suggestions.length) suggestions.push('Keep the structure concise and clear');

    let readability = 'Easy';
    if (avgSentenceLength > 16 || wordCount > 260) readability = 'Hard';
    else if (avgSentenceLength > 10 || wordCount > 140) readability = 'Medium';

    setAnalysis({ score, wordCount, readability, suggestions });
  }

  function computeEngagement(attendance, quiz, feedback) {
    const attendanceNum = Number(attendance);
    const quizNum = Number(quiz);
    const feedbackScore = engagementRatings[feedback] || 50;
    return Math.round(attendanceNum * 0.4 + quizNum * 0.3 + feedbackScore * 0.3);
  }

  function computeEligibility(attendance, quiz, feedback) {
    const attendanceNum = Number(attendance);
    return attendanceNum >= 75 ? 'Eligible' : 'Not Eligible';
  }

  function handleAddStudent(event) {
    event.preventDefault();
    if (!engagementForm.student.trim()) {
      setEngagementError('Provide a student name or label.');
      return;
    }
    const newStudent = {
      id: Date.now(),
      label: engagementForm.student.trim(),
      attendance: Number(engagementForm.attendance),
      quiz: Number(engagementForm.quiz),
      feedback: engagementForm.feedback,
    };
    setStudents((prev) => [...prev, newStudent]);
    setEngagementError('');
    setEngagementForm({ student: '', attendance: '85', quiz: '80', feedback: 'Active' });

    // Send to backend
    fetch('http://localhost:3002/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newStudent.label, attendance: newStudent.attendance })
    }).catch(err => console.error('Error adding student to backend:', err));
  }


  function renderNotesSection() {
    return (
      <div className="section-grid">
        <div className="card card-full">
          <h2>Notes analysis</h2>
          <p>Use a PDF or paste lesson content to review how clear and engaging your notes are.</p>
          <div className="input-group">
            <label htmlFor="fileUpload" className="file-upload">
              Upload PDF / Text
              <input id="fileUpload" type="file" accept=".pdf,text/plain" onChange={handleFileUpload} />
            </label>
            <textarea
              rows="8"
              placeholder="Paste your teaching notes or lesson summary here..."
              value={notesText}
              onChange={(event) => setNotesText(event.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="primary-btn" onClick={analyzeNotes}>
              Analyze
            </button>
            <button className="primary-btn" onClick={() => {
              if (notesText.trim()) {
                setSavedNotes([...savedNotes, {
                  id: Date.now(),
                  content: notesText,
                  timestamp: new Date().toLocaleString(),
                  class: selectedClass,
                  module: selectedModule !== null ? selectedModule + 1 : null
                }]);
              }
            }}>
              Save Notes
            </button>
          </div>
          {uploadMessage && <p className="hint-text">{uploadMessage}</p>}
        </div>

        <div className="card stat-card">
          <h3>Saved Notes</h3>
          <div className="metric-value">{savedNotes.length}</div>
          <p className="subtle">Total notes saved for this class.</p>
        </div>
        <div className="card stat-card">
          <h3>Content Score</h3>
          <div className="metric-value">{analysis.score}</div>
          <p className="subtle">A dynamic score based on clarity, length, and sentence structure.</p>
        </div>
        <div className="card stat-card">
          <h3>Readability</h3>
          <div className="metric-value">{analysis.readability}</div>
          <p className="subtle">A fast readability estimate for teachers.</p>
        </div>
        <div className="card suggestions-card">
          <h3>Suggestions</h3>
          <ul>
            {analysis.suggestions.map((suggestion) => (
              <li key={suggestion}>{suggestion}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  function renderEngagementSection() {
    const sortedStudents = [...students].sort((a, b) => {
      const aElig = computeEligibility(a.attendance, a.quiz, a.feedback);
      const bElig = computeEligibility(b.attendance, b.quiz, b.feedback);
      if (aElig === 'Eligible' && bElig !== 'Eligible') return -1;
      if (aElig !== 'Eligible' && bElig === 'Eligible') return 1;
      return 0;
    });

    return (
      <div className="section-grid">
        <div className="card card-full">
          <h2>Engagement metrics</h2>
          <p>Track class participation to determine eligibility based on attendance.</p>
          <form className="form-grid" onSubmit={handleAddStudent}>
            <label>
              Student Name
              <input
                type="text"
                value={engagementForm.student}
                onChange={(event) => setEngagementForm({ ...engagementForm, student: event.target.value })}
                placeholder="e.g. Student Z"
              />
            </label>
            <label>
              Attendance %
              <input
                type="number"
                min="0"
                max="100"
                value={engagementForm.attendance}
                onChange={(event) => setEngagementForm({ ...engagementForm, attendance: event.target.value })}
              />
            </label>
            <label>
              Quiz Score
              <input
                type="number"
                min="0"
                max="100"
                value={engagementForm.quiz}
                onChange={(event) => setEngagementForm({ ...engagementForm, quiz: event.target.value })}
              />
            </label>
            <label>
              Teacher Feedback
              <select
                value={engagementForm.feedback}
                onChange={(event) => setEngagementForm({ ...engagementForm, feedback: event.target.value })}
              >
                <option>Active</option>
                <option>Average</option>
                <option>Low</option>
              </select>
            </label>
            <button className="primary-btn" type="submit">
              Add Student
            </button>
          </form>
          {engagementError && <p className="error-text">{engagementError}</p>}
        </div>

        <div className="card card-full">
          <h3>Student engagement list</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Attendance</th>
                  <th>Teacher Feedback</th>
                  <th>Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedStudents.map((student) => {
                  const score = computeEngagement(student.attendance, student.quiz, student.feedback);
                  const eligibility = computeEligibility(student.attendance, student.quiz, student.feedback);
                  return (
                    <tr key={student.id}>
                      <td>{student.label}</td>
                      <td>{student.attendance}%</td>
                      <td>{student.feedback}</td>
                      <td>{score}</td>
                      <td className={eligibility === 'Eligible' ? 'eligible' : 'not-eligible'}>{eligibility}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  function renderFeedbackSection() {
    // Filter feedbacks by class and module
    const filteredFeedbacks = processedFeedbacks.filter(item => {
      const classMatch = !feedbackFilterClass || item.class === feedbackFilterClass;
      const moduleMatch = !feedbackFilterModule || item.module === feedbackFilterModule;
      return classMatch && moduleMatch;
    });

    // Calculate metrics for filtered feedbacks
    const totalEntries = filteredFeedbacks.length;
    const positiveCount = filteredFeedbacks.filter((item) => item.sentiment === 'positive').length;
    const neutralCount = filteredFeedbacks.filter((item) => item.sentiment === 'neutral').length;
    const negativeCount = filteredFeedbacks.filter((item) => item.sentiment === 'negative').length;

    // Get unique classes and modules from feedbacks
    const availableClasses = [...new Set(processedFeedbacks.map(item => item.class).filter(Boolean))];
    const availableModules = [...new Set(processedFeedbacks.map(item => item.module).filter(Boolean))];

    return (
      <div className="section-grid">
        <div className="card card-full">
          <h2>Student feedback</h2>
          <p>Collect anonymous feedback only from eligible students.</p>
          <div className="hint-text">
            {eligibleStudents.length} eligible student{eligibleStudents.length === 1 ? '' : 's'} are eligible to submit anonymous feedback.
          </div>
        </div>

        <div className="card card-full">
          <h3>Filter by Class & Module</h3>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
            <label>
              Class:
              <select 
                value={feedbackFilterClass} 
                onChange={(e) => setFeedbackFilterClass(e.target.value)}
                style={{ marginLeft: '0.5rem' }}
              >
                <option value="">All Classes</option>
                {availableClasses.map(cls => (
                  <option key={cls} value={cls}>{cls}</option>
                ))}
              </select>
            </label>
            <label>
              Module:
              <select 
                value={feedbackFilterModule} 
                onChange={(e) => setFeedbackFilterModule(e.target.value)}
                style={{ marginLeft: '0.5rem' }}
              >
                <option value="">All Modules</option>
                {availableModules.map(mod => (
                  <option key={mod} value={mod}>{mod}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="card card-full">
          <h3>Feedback summary</h3>
          {totalEntries ? (
            <>
              <div className="summary-metrics">
                <div className="metric-block small">
                  <span className="label">Total entries</span>
                  <span className="value">{totalEntries}</span>
                </div>
                <div className="metric-block small">
                  <span className="label">Positive</span>
                  <span className="value">{positiveCount}</span>
                </div>
                <div className="metric-block small">
                  <span className="label">Neutral</span>
                  <span className="value">{neutralCount}</span>
                </div>
                <div className="metric-block small">
                  <span className="label">Negative</span>
                  <span className="value">{negativeCount}</span>
                </div>
              </div>
              <ul className="feedback-list">
                {filteredFeedbacks.map((item, index) => (
                  <li key={index}>
                    <div className="feedback-text">{item.text}</div>
                    <div className="feedback-meta">
                      <span>{item.sentiment}</span>
                      <span>Class: {item.class || 'N/A'}</span>
                      <span>Module: {item.module || 'N/A'}</span>
                      <span>Keywords: {item.keywords.join(', ') || 'none'}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="subtle">No feedback found for selected filters.</p>
          )}
        </div>
      </div>
    );
  }

  function renderPerformanceSection() {
    const insights = [
      'Teaching is clear and consistent.',
      'Students feel the lesson pace is fast.',
      engagementScore < 75 ? 'Engagement is low for the current group.' : 'Engagement is strong overall.',
    ];

    return (
      <div className="section-grid">
        <div className="card score-overview">
          <h2>Performance overview</h2>
          <div className="performance-metrics">
            <div className="metric-block">
              <span className="label">Overall Score</span>
              <span className="value">{overallScore}</span>
            </div>
            <div className="metric-block">
              <span className="label">Content</span>
              <span className="value">{contentScore}</span>
            </div>
            <div className="metric-block">
              <span className="label">Engagement</span>
              <span className="value">{engagementScore}</span>
            </div>
            <div className="metric-block">
              <span className="label">Feedback</span>
              <span className="value">{feedbackScore}</span>
            </div>
          </div>
        </div>

        <div className="card chart-card">
          <h3>Improvement over time</h3>
          <Line data={lineChartData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
        </div>
        <div className="card chart-card">
          <h3>Performance Overview</h3>
          <Pie data={pieChartData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }} />
        </div>

        <div className="card suggestions-card">
          <h3>Insights</h3>
          <ul>
            {insights.map((insight) => (
              <li key={insight}>{insight}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  }


  if (!loggedIn) {
    return (
      <div className="page login-page">
        <div className="login-card">
          <div className="brand-bar">
            <span>Teacher Performance Evaluation</span>
          </div>
          <h1>Welcome back</h1>
          <p>Sign in to review notes, engagement, feedback, and performance analytics.</p>
          <form onSubmit={handleLogin} className="login-form">
            <label>
              Email
              <input type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="you@school.edu" />
            </label>
            <label>
              Password
              <input
                type="password"
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                placeholder="Enter your password"
              />
            </label>
            {loginError && <p className="error-text">{loginError}</p>}
            <button className="primary-btn" type="submit">
              Login
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Show classes page after login
  if (showClassesPage && selectedClass == null) {
    return <ClassesPage onSelectClass={(cls) => {
      setSelectedClass(cls);
      setShowModulesPage(true);
    }} />;
  }

  // After login, show classes page first
  if (!showClassesPage && selectedClass == null) {
    setShowClassesPage(true);
    return null;
  }

  // Show modules page after class selection
  if (showModulesPage && selectedModule == null) {
    return <ModulesPage onSelectModule={(num) => setSelectedModule(num - 1)} />;
  }

  return (
    <div className="page dashboard-page">
      <aside className="sidebar">
        <div className="sidebar-brand">Teacher Eval</div>
        <nav>
          <button className={activeSection === 'notes' ? 'active' : ''} onClick={() => setActiveSection('notes')}>
            Notes
          </button>
          <button className={activeSection === 'engagement' ? 'active' : ''} onClick={() => setActiveSection('engagement')}>
            Engagement Metrics
          </button>
          <button className={activeSection === 'feedback' ? 'active' : ''} onClick={() => setActiveSection('feedback')}>
            Feedback
          </button>
          <button className={activeSection === 'performance' ? 'active' : ''} onClick={() => setActiveSection('performance')}>
            Performance
          </button>
        </nav>
        <div style={{ margin: '1rem 0' }}>
          <button className="ghost-btn" style={{ width: '100%' }} onClick={() => { setSelectedModule(null); setShowModulesPage(true); }}>
            Back to Modules
          </button>
          <button className="ghost-btn" style={{ width: '100%' }} onClick={() => { setSelectedModule(null); setSelectedClass(null); setShowModulesPage(false); setShowClassesPage(true); }}>
            Back to Classes
          </button>
        </div>
        <div className="sidebar-footer">
          <div>Welcome, Teacher</div>
          <button className="ghost-btn" onClick={() => setLoggedIn(false)}>
            Log out
          </button>
        </div>
      </aside>
      <main className="content-area">
        <header className="page-header">
          <div>
            <p className="eyebrow">Class {selectedClass} - Module {selectedModule !== null ? selectedModule + 1 : ''} Dashboard</p>
            <h1>{activeSection === 'notes' ? 'Notes & Analysis' : activeSection === 'engagement' ? 'Engagement Metrics' : activeSection === 'feedback' ? 'Student Feedback' : 'Performance Summary'}</h1>
          </div>
          <div className="header-chip">Live demo prototype</div>
        </header>

        {activeSection === 'notes' && renderNotesSection()}
        {activeSection === 'engagement' && renderEngagementSection()}
        {activeSection === 'feedback' && renderFeedbackSection()}
        {activeSection === 'performance' && renderPerformanceSection()}
      </main>
    </div>
  );
}

export default App;
