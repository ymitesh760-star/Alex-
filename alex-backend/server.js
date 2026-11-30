require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT || 8080);
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || !JWT_SECRET.trim()) {
  throw new Error('JWT_SECRET must be configured and non-blank');
}

const UPLOAD_DIR = path.resolve(process.env.SUBMISSIONS_DIR || '/tmp/alex-submissions');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'csv', 'zip',
  'jpg', 'jpeg', 'png', 'py', 'java', 'c', 'cpp', 'js', 'ts', 'ipynb', 'md'
]);

const dbHost = process.env.DB_HOST || 'localhost';
const useSsl = process.env.DB_SSL === 'true' || (dbHost !== 'localhost' && dbHost !== '127.0.0.1');

const pool = mysql.createPool({
  host: dbHost,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USERNAME || process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'alex_db',
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 10
});

async function ensureSchema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    enabled BIT(1) NOT NULL DEFAULT b'1',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS classes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    class_name VARCHAR(150) NOT NULL,
    description VARCHAR(500),
    class_code VARCHAR(20) NOT NULL UNIQUE,
    teacher_id BIGINT NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS enrollments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    class_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    enrolled_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uk_enrollments_class_student (class_id, student_id)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS assignments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    class_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    instructions VARCHAR(2000),
    due_date VARCHAR(40) NOT NULL,
    due_at DATETIME(6),
    publish_at DATETIME(6),
    max_marks INT NOT NULL DEFAULT 100,
    allow_late_submissions BIT(1) NOT NULL DEFAULT b'1',
    status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS submissions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    assignment_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    content VARCHAR(3000) NOT NULL,
    file_name VARCHAR(255),
    storage_name VARCHAR(255),
    file_size BIGINT,
    content_type VARCHAR(120),
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    grade INT,
    feedback VARCHAR(1000),
    graded_by BIGINT,
    graded_at DATETIME(6),
    submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uk_submissions_assignment_student (assignment_id, student_id)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS announcements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    class_id BIGINT NOT NULL,
    author_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    content VARCHAR(2000) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
  )`);
}
ensureSchema().catch((err) => console.error('Schema init error:', err.code || err.message || err));

const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:4200')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.options('*', cors());
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').slice(1).toLowerCase();
      cb(null, `${crypto.randomUUID()}.${ext || 'bin'}`);
    }
  }),
  limits: { fileSize: 25 * 1024 * 1024 }
});

function authMiddleware(roles = []) {
  return async (req, res, next) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required or token invalid', status: 401 });
    }
    const token = header.slice(7);
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const [rows] = await pool.query('SELECT id, full_name, email, role, enabled FROM users WHERE email = ?', [payload.sub]);
      const user = rows[0];
      if (!user || !user.enabled) {
        return res.status(401).json({ error: 'Authentication required or token invalid', status: 401 });
      }
      if (roles.length > 0 && !roles.includes(user.role)) {
        return res.status(403).json({ error: 'Access denied', status: 403 });
      }
      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: 'Authentication required or token invalid', status: 401 });
    }
  };
}

app.get('/', (_req, res) => {
  res.json({ status: 'UP', service: 'ALEX Backend API', docs: '/api/v1/health' });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'UP', service: 'alex-backend-node' });
});

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'UP', service: 'alex-backend-node' });
});

app.post('/api/v1/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email.trim()]);
    const user = rows[0];
    if (!user || !user.enabled || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = jwt.sign({ sub: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, email: user.email, fullName: user.full_name, role: user.role });
  } catch (err) {
    const msg = err.code || err.message || String(err);
    console.error('Login error:', msg);
    res.status(500).json({ error: 'Database connection error: ' + msg });
  }
});

app.post('/api/v1/auth/register', async (req, res) => {
  try {
    const { fullName, email, password, role } = req.body || {};
    if (!fullName || !email || !password) return res.status(400).json({ error: 'All fields are required' });
    const assignedRole = ['STUDENT', 'TEACHER'].includes(String(role || '').toUpperCase())
      ? String(role).toUpperCase()
      : 'STUDENT';
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim()]);
    if (existing.length > 0) return res.status(409).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (full_name, email, password, role, enabled, created_at) VALUES (?, ?, ?, ?, 1, NOW())',
      [fullName.trim(), email.trim(), hash, assignedRole]
    );
    const token = jwt.sign({ sub: email.trim(), role: assignedRole }, JWT_SECRET, { expiresIn: '24h' });
    res.status(201).json({ token, email: email.trim(), fullName: fullName.trim(), role: assignedRole });
  } catch (err) {
    const msg = err.code || err.message || String(err);
    console.error('Register error:', msg);
    res.status(500).json({ error: 'Database connection error: ' + msg });
  }
});

app.get('/api/v1/student/classes', authMiddleware(['STUDENT']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.id, c.class_name AS name, c.class_code AS code, c.description, u.full_name AS teacherName
     FROM enrollments e JOIN classes c ON e.class_id = c.id
     LEFT JOIN users u ON c.teacher_id = u.id
     WHERE e.student_id = ? AND c.active = 1 ORDER BY e.enrolled_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

app.post('/api/v1/student/classes/join', authMiddleware(['STUDENT']), async (req, res) => {
  const code = String(req.body?.code || req.body?.classCode || '').trim().toUpperCase();
  const [classes] = await pool.query('SELECT * FROM classes WHERE class_code = ? AND active = 1', [code]);
  if (classes.length === 0) return res.status(404).json({ error: 'Invalid or inactive class code' });
  const cls = classes[0];
  const [existing] = await pool.query('SELECT id FROM enrollments WHERE class_id = ? AND student_id = ?', [cls.id, req.user.id]);
  if (existing.length > 0) return res.status(409).json({ error: 'Already enrolled in this class' });
  await pool.query('INSERT INTO enrollments (class_id, student_id, enrolled_at) VALUES (?, ?, NOW())', [cls.id, req.user.id]);
  res.status(201).json({ id: cls.id, name: cls.class_name, code: cls.class_code });
});

app.get('/api/v1/student/assignments', authMiddleware(['STUDENT']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT a.*, c.class_name,
            s.status AS sub_status, s.grade, s.feedback, s.file_name, s.file_size
     FROM enrollments e
     JOIN assignments a ON e.class_id = a.class_id
     JOIN classes c ON a.class_id = c.id
     LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = e.student_id
     WHERE e.student_id = ?
       AND (a.status IS NULL OR a.status = '' OR UPPER(a.status) = 'PUBLISHED')
       AND (a.publish_at IS NULL OR a.publish_at <= UTC_TIMESTAMP())
     ORDER BY a.created_at DESC`,
    [req.user.id]
  );
  const now = Date.now();
  res.json(rows.map((r) => ({
    id: r.id,
    title: r.title,
    className: r.class_name,
    dueDate: r.due_date,
    dueAt: r.due_at ? new Date(r.due_at).toISOString() : '',
    overdue: r.due_at ? now > new Date(r.due_at).getTime() : false,
    allowLateSubmissions: Boolean(r.allow_late_submissions),
    maxMarks: r.max_marks,
    instructions: r.instructions || '',
    status: r.sub_status || 'Pending',
    grade: r.grade != null ? String(r.grade) : '',
    feedback: r.feedback || '',
    fileName: r.file_name || '',
    fileSize: r.file_size || 0
  })));
});

app.get('/api/v1/student/announcements', authMiddleware(['STUDENT']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT n.id, n.title, n.content, c.class_name AS className, n.created_at AS createdAt
     FROM enrollments e JOIN announcements n ON e.class_id = n.class_id
     JOIN classes c ON n.class_id = c.id
     WHERE e.student_id = ? ORDER BY n.created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

async function handleFileSubmission(req, res) {
  const assignmentId = Number(req.params.assignmentId);
  const [assignRows] = await pool.query('SELECT * FROM assignments WHERE id = ?', [assignmentId]);
  if (assignRows.length === 0) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(404).json({ error: 'Assignment not found' });
  }
  const assignment = assignRows[0];
  const [enr] = await pool.query('SELECT id FROM enrollments WHERE class_id = ? AND student_id = ?', [assignment.class_id, req.user.id]);
  if (enr.length === 0) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return res.status(403).json({ error: 'You are not enrolled in this class' });
  }
  if (!req.file) return res.status(400).json({ error: 'Please select a file to submit' });
  const ext = path.extname(req.file.originalname || '').slice(1).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: `Unsupported file type: .${ext}` });
  }
  const [existingRows] = await pool.query(
    'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ? ORDER BY submitted_at DESC LIMIT 1',
    [assignmentId, req.user.id]
  );
  const existing = existingRows[0];
  if (existing && String(existing.status).toUpperCase() === 'GRADED') {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: 'Cannot replace file after submission has been graded' });
  }
  const isLate = assignment.due_at && Date.now() > new Date(assignment.due_at).getTime();
  if (isLate && !assignment.allow_late_submissions) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: 'Late submissions are not allowed for this assignment' });
  }
  const status = isLate ? 'LATE' : 'SUBMITTED';
  const cleanName = path.basename(req.file.originalname || 'submission').replace(/\.\./g, '');
  if (existing) {
    await pool.query(
      `UPDATE submissions SET content = ?, file_name = ?, storage_name = ?, file_size = ?, content_type = ?, status = ?, submitted_at = NOW() WHERE id = ?`,
      [`File attachment: ${cleanName}`, cleanName, req.file.filename, req.file.size, req.file.mimetype, status, existing.id]
    );
    if (existing.storage_name && existing.storage_name !== req.file.filename) {
      fs.unlink(path.join(UPLOAD_DIR, existing.storage_name), () => {});
    }
    return res.status(201).json({ id: existing.id, status, fileName: cleanName, fileSize: req.file.size });
  }
  const [ins] = await pool.query(
    `INSERT INTO submissions (assignment_id, student_id, content, file_name, storage_name, file_size, content_type, status, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [assignmentId, req.user.id, `File attachment: ${cleanName}`, cleanName, req.file.filename, req.file.size, req.file.mimetype, status]
  );
  res.status(201).json({ id: ins.insertId, status, fileName: cleanName, fileSize: req.file.size });
}

app.post('/api/v1/student/assignments/:assignmentId/submission', authMiddleware(['STUDENT']), upload.single('file'), handleFileSubmission);
app.post('/api/v1/student/assignments/:assignmentId/submit-file', authMiddleware(['STUDENT']), upload.single('file'), handleFileSubmission);

app.get('/api/v1/student/assignments/:assignmentId/submission/download', authMiddleware(['STUDENT']), async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ? ORDER BY submitted_at DESC LIMIT 1',
    [req.params.assignmentId, req.user.id]
  );
  const sub = rows[0];
  if (!sub || !sub.storage_name) return res.status(404).json({ error: 'Submission file not found' });
  const filePath = path.resolve(UPLOAD_DIR, sub.storage_name);
  if (!filePath.startsWith(UPLOAD_DIR) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Submitted file not found on server' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(filePath, sub.file_name || 'submission');
});

app.get('/api/v1/teacher/classes', authMiddleware(['TEACHER']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.id, c.class_name AS name, c.description, c.class_code AS code, c.teacher_id AS teacherId,
            c.active, c.created_at AS createdAt, c.updated_at AS updatedAt,
            (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) AS studentCount
     FROM classes c WHERE c.teacher_id = ? AND c.active = 1 ORDER BY c.created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

app.post('/api/v1/teacher/classes', authMiddleware(['TEACHER']), async (req, res) => {
  const { name, description } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Class name is required' });
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  const [ins] = await pool.query(
    'INSERT INTO classes (class_name, description, class_code, teacher_id, active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, NOW(), NOW())',
    [String(name).trim(), String(description || '').trim(), code, req.user.id]
  );
  res.status(201).json({ id: ins.insertId, name: String(name).trim(), description: String(description || '').trim(), code, studentCount: 0 });
});

app.get('/api/v1/teacher/classes/:classId/students', authMiddleware(['TEACHER']), async (req, res) => {
  const [cls] = await pool.query('SELECT * FROM classes WHERE id = ? AND active = 1', [req.params.classId]);
  if (cls.length === 0) return res.status(404).json({ error: 'Class not found' });
  if (cls[0].teacher_id !== req.user.id) return res.status(403).json({ error: 'Access denied' });
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name AS fullName, u.email, e.enrolled_at AS enrolledAt
     FROM enrollments e JOIN users u ON e.student_id = u.id WHERE e.class_id = ?`,
    [req.params.classId]
  );
  res.json(rows);
});

app.get('/api/v1/teacher/assignments', authMiddleware(['TEACHER']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT a.*, c.class_name AS className
     FROM assignments a JOIN classes c ON a.class_id = c.id
     WHERE c.teacher_id = ? AND c.active = 1 ORDER BY a.created_at DESC`,
    [req.user.id]
  );
  res.json(rows.map((r) => ({
    id: r.id,
    title: r.title,
    className: r.className,
    dueDate: r.due_date,
    dueAt: r.due_at ? new Date(r.due_at).toISOString() : '',
    maxMarks: r.max_marks,
    status: r.status || 'PUBLISHED'
  })));
});

app.post('/api/v1/teacher/assignments', authMiddleware(['TEACHER']), async (req, res) => {
  const { classId, title, instructions, dueDate, dueTime, maxMarks, allowLateSubmissions, status } = req.body || {};
  const [cls] = await pool.query('SELECT * FROM classes WHERE id = ? AND active = 1', [classId]);
  if (cls.length === 0) return res.status(404).json({ error: 'Class not found' });
  if (cls[0].teacher_id !== req.user.id) return res.status(403).json({ error: 'Access denied' });
  if (!title || !dueDate) return res.status(400).json({ error: 'Title and due date are required' });
  const timeStr = (dueTime && String(dueTime).trim()) || '23:59';
  const dueAt = new Date(`${dueDate}T${timeStr}:00+05:30`);
  if (Number.isNaN(dueAt.getTime())) return res.status(400).json({ error: 'Invalid due date or time' });
  const [ins] = await pool.query(
    `INSERT INTO assignments (class_id, title, instructions, due_date, due_at, max_marks, allow_late_submissions, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [classId, String(title).trim(), String(instructions || ''), dueDate, dueAt, Number(maxMarks || 100), allowLateSubmissions !== false ? 1 : 0, String(status || 'PUBLISHED').toUpperCase()]
  );
  res.status(201).json({ id: ins.insertId, title: String(title).trim(), className: cls[0].class_name, dueDate, dueAt: dueAt.toISOString(), status: String(status || 'PUBLISHED').toUpperCase() });
});

app.get('/api/v1/teacher/assignments/:assignmentId/submissions', authMiddleware(['TEACHER']), async (req, res) => {
  const [aRows] = await pool.query('SELECT * FROM assignments WHERE id = ?', [req.params.assignmentId]);
  if (aRows.length === 0) return res.status(404).json({ error: 'Assignment not found' });
  const a = aRows[0];
  const [cls] = await pool.query('SELECT * FROM classes WHERE id = ? AND active = 1', [a.class_id]);
  if (cls.length === 0 || cls[0].teacher_id !== req.user.id) return res.status(403).json({ error: 'Access denied' });
  const [rows] = await pool.query(
    `SELECT u.id AS studentId, u.full_name AS studentName, u.email AS studentEmail,
            s.id, s.content, s.file_name AS fileName, s.file_size AS fileSize,
            COALESCE(s.status, 'Pending') AS status, s.grade, s.feedback, s.submitted_at AS submittedAt
     FROM enrollments e
     JOIN users u ON e.student_id = u.id
     LEFT JOIN submissions s ON s.assignment_id = ? AND s.student_id = e.student_id
     WHERE e.class_id = ?`,
    [a.id, a.class_id]
  );
  res.json(rows.map((r) => ({ ...r, id: r.id || 0, maxMarks: a.max_marks || 100, grade: r.grade ?? '', feedback: r.feedback || '' })));
});

app.get('/api/v1/teacher/submissions/:id/download', authMiddleware(['TEACHER']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.*, c.teacher_id FROM submissions s
     JOIN assignments a ON s.assignment_id = a.id
     JOIN classes c ON a.class_id = c.id WHERE s.id = ?`,
    [req.params.id]
  );
  const sub = rows[0];
  if (!sub) return res.status(404).json({ error: 'Submission not found' });
  if (sub.teacher_id !== req.user.id) return res.status(403).json({ error: 'Access denied' });
  if (!sub.storage_name) return res.status(404).json({ error: 'No file attached' });
  const filePath = path.resolve(UPLOAD_DIR, sub.storage_name);
  if (!filePath.startsWith(UPLOAD_DIR) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Submitted file not found on server' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(filePath, sub.file_name || 'submission');
});

app.post('/api/v1/teacher/submissions/:id/grade', authMiddleware(['TEACHER']), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.*, a.max_marks, c.teacher_id FROM submissions s
     JOIN assignments a ON s.assignment_id = a.id
     JOIN classes c ON a.class_id = c.id WHERE s.id = ?`,
    [req.params.id]
  );
  const sub = rows[0];
  if (!sub) return res.status(404).json({ error: 'Submission not found' });
  if (sub.teacher_id !== req.user.id) return res.status(403).json({ error: 'Access denied' });
  const grade = Number(req.body?.grade);
  const maxMarks = sub.max_marks || 100;
  if (Number.isNaN(grade) || grade < 0 || grade > maxMarks) {
    return res.status(400).json({ error: `Grade must be between 0 and ${maxMarks}` });
  }
  await pool.query(
    'UPDATE submissions SET grade = ?, feedback = ?, graded_by = ?, graded_at = NOW(), status = "GRADED" WHERE id = ?',
    [grade, String(req.body?.feedback || ''), req.user.id, sub.id]
  );
  res.json({ id: sub.id, status: 'GRADED', grade });
});

app.get('/api/v1/admin/overview', authMiddleware(['ADMIN']), async (_req, res) => {
  const [[students]] = await pool.query('SELECT COUNT(*) AS c FROM users WHERE role = "STUDENT"');
  const [[teachers]] = await pool.query('SELECT COUNT(*) AS c FROM users WHERE role = "TEACHER"');
  const [[classes]] = await pool.query('SELECT COUNT(*) AS c FROM classes WHERE active = 1');
  res.json({ totalStudents: students.c, totalTeachers: teachers.c, activeClasses: classes.c });
});

app.get('/api/v1/admin/users', authMiddleware(['ADMIN']), async (_req, res) => {
  const [rows] = await pool.query('SELECT id, full_name AS fullName, email, role, enabled FROM users');
  res.json(rows.map((u) => ({ ...u, enabled: Boolean(u.enabled) })));
});

app.post('/api/v1/ai/chat', authMiddleware(), async (req, res) => {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  const model = String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim().replace(/^["']|["']$/g, '');
  if (!apiKey) {
    return res.status(503).json({ error: 'ALEX AI is not configured yet. Set GEMINI_API_KEY on the backend.' });
  }
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'Message is required' });
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: message }] }] })
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(503).json({ error: data?.error?.message || `AI provider returned ${r.status}` });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!reply) return res.status(503).json({ error: 'AI provider returned an empty response' });
    res.json({ reply, conversationId: req.body?.conversationId || crypto.randomUUID(), model });
  } catch (err) {
    res.status(503).json({ error: `Unable to reach Gemini AI service (${err.name}).` });
  }
});

app.use((err, _req, res, _next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File is too large (max 25 MB)' });
  }
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`ALEX Node.js backend listening on port ${PORT}`);
});
