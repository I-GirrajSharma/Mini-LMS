import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from './db.js';

const app = express();
const port = process.env.PORT || 4000;
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret?.trim()) throw new Error('JWT_SECRET must be set before starting the backend.');
app.use(cors());
app.use(express.json());

const auth = (request, response, next) => {
  const token = request.headers.authorization?.replace('Bearer ', '');
  if (!token) return response.status(401).json({ message: 'Authentication required.' });
  try {
    request.user = jwt.verify(token, jwtSecret);
    next();
  } catch {
    response.status(401).json({ message: 'Session expired. Please log in again.' });
  }
};

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));

app.post('/api/auth/login', (request, response) => {
  const { rollNo, password } = request.body;
  const student = db.prepare('SELECT * FROM students WHERE roll_no = ?').get(rollNo?.trim());
  if (!student || !bcrypt.compareSync(password || '', student.password_hash)) {
    return response.status(401).json({ message: 'Invalid roll number or password.' });
  }
  const token = jwt.sign({ id: student.id, rollNo: student.roll_no }, jwtSecret, { expiresIn: '8h' });
  response.json({ token, student: { id: student.id, rollNo: student.roll_no, fullName: student.full_name, email: student.email, semester: student.semester, branch: student.branch } });
});

app.post('/api/auth/register', (request, response) => {
  const { rollNo, fullName, email, password, semester, branch } = request.body;
  const normalizedRollNo = rollNo?.trim().toUpperCase();
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedRollNo || !fullName?.trim() || !normalizedEmail || !password || password.length < 6) {
    return response.status(400).json({ message: 'Enter all details. Password must be at least 6 characters.' });
  }
  if (db.prepare('SELECT id FROM students WHERE roll_no = ? OR email = ?').get(normalizedRollNo, normalizedEmail)) {
    return response.status(409).json({ message: 'That roll number or email is already registered.' });
  }
  const selectedBranch = ['CS', 'IT', 'AI', 'CYBER', 'DS'].includes(branch) ? branch : 'CS';
  db.prepare('INSERT INTO students (roll_no, full_name, email, password_hash, semester, branch) VALUES (?, ?, ?, ?, ?, ?)').run(normalizedRollNo, fullName.trim(), normalizedEmail, bcrypt.hashSync(password, 10), Number(semester) || 3, selectedBranch);
  const student = db.prepare('SELECT id, roll_no AS rollNo, full_name AS fullName, email, semester, branch FROM students WHERE roll_no = ?').get(normalizedRollNo);
  db.prepare('INSERT INTO enrollments (student_id, subject_id) SELECT ?, id FROM subjects WHERE branch = ?').run(student.id, selectedBranch);
  const token = jwt.sign({ id: student.id, rollNo: student.rollNo }, jwtSecret, { expiresIn: '8h' });
  response.status(201).json({ token, student });
});

app.get('/api/me', auth, (request, response) => {
  const student = db.prepare('SELECT id, roll_no AS rollNo, full_name AS fullName, email, semester, branch FROM students WHERE id = ?').get(request.user.id);
  response.json({ student });
});

app.put('/api/me', auth, (request, response) => {
  const { fullName, email, semester } = request.body;
  const normalizedEmail = email?.trim().toLowerCase();
  if (!fullName?.trim() || !normalizedEmail || !Number(semester)) return response.status(400).json({ message: 'Name, email, and semester are required.' });
  const existing = db.prepare('SELECT id FROM students WHERE email = ? AND id != ?').get(normalizedEmail, request.user.id);
  if (existing) return response.status(409).json({ message: 'That email is already in use.' });
  db.prepare('UPDATE students SET full_name = ?, email = ?, semester = ? WHERE id = ?').run(fullName.trim(), normalizedEmail, Number(semester), request.user.id);
  const student = db.prepare('SELECT id, roll_no AS rollNo, full_name AS fullName, email, semester, branch FROM students WHERE id = ?').get(request.user.id);
  response.json({ student });
});

app.put('/api/me/password', auth, (request, response) => {
  const { currentPassword, newPassword } = request.body;
  const student = db.prepare('SELECT password_hash AS passwordHash FROM students WHERE id = ?').get(request.user.id);
  if (!student || !bcrypt.compareSync(currentPassword || '', student.passwordHash)) return response.status(400).json({ message: 'Current password is incorrect.' });
  if (!newPassword || newPassword.length < 6) return response.status(400).json({ message: 'New password must be at least 6 characters.' });
  db.prepare('UPDATE students SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), request.user.id);
  response.json({ message: 'Password changed successfully.' });
});

app.get('/api/calendar', auth, (request, response) => {
  const events = db.prepare(`SELECT r.id, r.title, r.summary, r.type, r.due_date AS dueDate, r.status,
    s.id AS subjectId, s.code AS subjectCode, s.name AS subjectName, s.color
    FROM resources r JOIN subjects s ON s.id = r.subject_id JOIN enrollments e ON e.subject_id = s.id
    WHERE e.student_id = ? AND r.due_date IS NOT NULL ORDER BY r.due_date, s.code`).all(request.user.id);
  response.json({ events });
});

app.get('/api/saved', auth, (request, response) => {
  const resources = db.prepare(`SELECT r.id, r.type, r.title, r.summary, r.due_date AS dueDate, r.status,
    s.id AS subjectId, s.code AS subjectCode, s.name AS subjectName, s.color
    FROM saved_resources saved JOIN resources r ON r.id = saved.resource_id JOIN subjects s ON s.id = r.subject_id
    WHERE saved.student_id = ? ORDER BY saved.saved_at DESC`).all(request.user.id);
  response.json({ resources });
});

app.post('/api/saved/:resourceId', auth, (request, response) => {
  const resource = db.prepare(`SELECT r.id FROM resources r JOIN subjects s ON s.id = r.subject_id JOIN enrollments e ON e.subject_id = s.id
    WHERE r.id = ? AND e.student_id = ?`).get(request.params.resourceId, request.user.id);
  if (!resource) return response.status(404).json({ message: 'Resource not found.' });
  const saved = db.prepare('SELECT resource_id FROM saved_resources WHERE student_id = ? AND resource_id = ?').get(request.user.id, resource.id);
  if (saved) db.prepare('DELETE FROM saved_resources WHERE student_id = ? AND resource_id = ?').run(request.user.id, resource.id);
  else db.prepare('INSERT INTO saved_resources (student_id, resource_id) VALUES (?, ?)').run(request.user.id, resource.id);
  response.json({ saved: !saved });
});

app.get('/api/subjects', auth, (request, response) => {
  const subjects = db.prepare(`SELECT s.id, s.code, s.name, s.branch, s.instructor, s.description, s.color,
    (SELECT COUNT(*) FROM resources r WHERE r.subject_id = s.id) AS resourceCount
    FROM subjects s JOIN enrollments e ON e.subject_id = s.id
    WHERE e.student_id = ? ORDER BY s.code`).all(request.user.id);
  response.json({ subjects });
});

app.get('/api/subjects/:id', auth, (request, response) => {
  const subject = db.prepare(`SELECT s.id, s.code, s.name, s.branch, s.instructor, s.description, s.color
    FROM subjects s JOIN enrollments e ON e.subject_id = s.id
    WHERE s.id = ? AND e.student_id = ?`).get(request.params.id, request.user.id);
  if (!subject) return response.status(404).json({ message: 'Subject not found.' });
  const resources = db.prepare('SELECT id, type, title, summary, due_date AS dueDate, status FROM resources WHERE subject_id = ? ORDER BY id').all(subject.id);
  response.json({ subject, resources });
});

app.listen(port, () => console.log(`Mini-LMS API running at http://localhost:${port}`));
