import initSqlJs from 'sql.js';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, '..', 'Database', 'schema.sql');
const databasePath = path.join(__dirname, 'mini-lms.sqlite');
const SQL = await initSqlJs({ locateFile: (file) => path.join(__dirname, 'node_modules', 'sql.js', 'dist', file) });
const db = fs.existsSync(databasePath) ? new SQL.Database(fs.readFileSync(databasePath)) : new SQL.Database();
db.run(fs.readFileSync(schemaPath, 'utf8'));

const query = (sql, params = []) => {
  const statement = db.prepare(sql);
  statement.bind(params);
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
};
const get = (sql, params = []) => query(sql, params)[0];
const run = (sql, params = []) => {
  const statement = db.prepare(sql);
  statement.bind(params);
  statement.step();
  statement.free();
  fs.writeFileSync(databasePath, Buffer.from(db.export()));
};
const prepare = (sql) => ({
  get: (...params) => get(sql, params),
  all: (...params) => query(sql, params),
  run: (...params) => { run(sql, params); return { lastInsertRowid: get('SELECT last_insert_rowid() AS id').id }; }
});

const addColumnIfMissing = (table, column, definition) => {
  if (!query(`PRAGMA table_info(${table})`).some((item) => item.name === column)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
};

addColumnIfMissing('students', 'branch', "TEXT NOT NULL DEFAULT 'CS'");
addColumnIfMissing('subjects', 'branch', "TEXT NOT NULL DEFAULT 'CS'");

const subjectCount = get('SELECT COUNT(*) AS count FROM subjects').count;
if (subjectCount === 0) {
  const addStudent = prepare('INSERT INTO students (roll_no, full_name, email, password_hash, semester, branch) VALUES (?, ?, ?, ?, ?, ?)');
  addStudent.run('23CS001', 'Aarav Mehta', 'aarav.mehta@university.edu', bcrypt.hashSync('password123', 10), 3, 'CS');
  const student = { lastInsertRowid: get('SELECT id FROM students WHERE roll_no = ?', ['23CS001']).id };
  const addSubject = prepare('INSERT INTO subjects (code, name, branch, instructor, description, color) VALUES (?, ?, ?, ?, ?, ?)');
  const subjects = [
    ['CS301', 'Database Management Systems', 'CS', 'Dr. Neha Sharma', 'Relational design, SQL, normalization, and database systems.', '#df5b3f'],
    ['CS302', 'Operating Systems', 'CS', 'Prof. Vikram Rao', 'Processes, memory, file systems, and operating system design.', '#286f6c'],
    ['CS303', 'Computer Networks', 'CS', 'Dr. Isha Kapoor', 'Networking models, protocols, routing, and distributed communication.', '#4268a8'],
    ['CS304', 'Software Engineering', 'CS', 'Prof. Rohan Malhotra', 'Practical methods for planning, building, and delivering software.', '#bd7a35'],
    ['IT301', 'Web Application Engineering', 'IT', 'Dr. Meera Joshi', 'Modern web architecture, APIs, and production-ready applications.', '#df5b3f'],
    ['IT302', 'Cloud Computing', 'IT', 'Prof. Karan Shah', 'Cloud platforms, virtualization, containers, and distributed services.', '#286f6c'],
    ['IT303', 'Information Systems', 'IT', 'Dr. Pooja Nair', 'Business processes, enterprise systems, and digital transformation.', '#4268a8'],
    ['IT304', 'Network Administration', 'IT', 'Prof. Arjun Menon', 'Infrastructure planning, monitoring, and reliable network operations.', '#bd7a35'],
    ['AI301', 'Machine Learning', 'AI', 'Dr. Riya Kapoor', 'Supervised learning, model evaluation, and practical prediction systems.', '#df5b3f'],
    ['AI302', 'Deep Learning', 'AI', 'Prof. Aditya Rao', 'Neural networks, representation learning, and computer vision foundations.', '#286f6c'],
    ['AI303', 'Natural Language Processing', 'AI', 'Dr. Sana Khan', 'Text representation, language models, and conversational applications.', '#4268a8'],
    ['AI304', 'Intelligent Agents', 'AI', 'Prof. Nikhil Verma', 'Search, planning, reasoning, and autonomous decision-making.', '#bd7a35'],
    ['CY301', 'Cybersecurity Fundamentals', 'CYBER', 'Dr. Ananya Singh', 'Threats, vulnerabilities, security principles, and risk management.', '#df5b3f'],
    ['CY302', 'Ethical Hacking', 'CYBER', 'Prof. Dev Patel', 'Offensive security methods, penetration testing, and responsible disclosure.', '#286f6c'],
    ['CY303', 'Digital Forensics', 'CYBER', 'Dr. Kavita Rao', 'Evidence collection, incident response, and forensic investigation.', '#4268a8'],
    ['CY304', 'Secure Software Development', 'CYBER', 'Prof. Imran Ali', 'Security-focused design, code review, and application hardening.', '#bd7a35'],
    ['DS301', 'Data Analytics', 'DS', 'Dr. Tara Iyer', 'Exploratory analysis, visualization, and evidence-based decision-making.', '#df5b3f'],
    ['DS302', 'Statistical Computing', 'DS', 'Prof. Manav Gupta', 'Statistical methods and reproducible analysis with computing tools.', '#286f6c'],
    ['DS303', 'Data Visualization', 'DS', 'Dr. Leena Das', 'Visual storytelling, dashboards, and communicating complex data.', '#4268a8'],
    ['DS304', 'Big Data Systems', 'DS', 'Prof. Yash Mehta', 'Distributed storage, processing pipelines, and large-scale data systems.', '#bd7a35']
  ];
  subjects.forEach((subject) => addSubject.run(...subject));
  const subjectRows = prepare('SELECT id FROM subjects ORDER BY id').all();
  const enroll = prepare('INSERT INTO enrollments (student_id, subject_id) VALUES (?, ?)');
  subjectRows.forEach(({ id }) => enroll.run(student.lastInsertRowid, id));
  const addResource = prepare('INSERT INTO resources (subject_id, type, title, summary, due_date, status) VALUES (?, ?, ?, ?, ?, ?)');
  const resourceData = [
    [1, 'notes', 'Relational Model Essentials', 'A concise guide to entities, keys, relationships, and constraints.', null, 'Read'],
    [1, 'modules', 'Module 03: Normalization', 'Functional dependencies and normal forms from 1NF to BCNF.', null, 'Available'],
    [1, 'assignments', 'SQL Query Lab', 'Write and optimize queries across the university schema.', '2026-09-18', 'Due soon'],
    [1, 'projects', 'Mini LMS Data Model', 'Design an ER diagram and relational schema for a learning portal.', '2026-10-02', 'Not started'],
    [2, 'notes', 'Process Scheduling', 'Comparative notes for FCFS, SJF, Round Robin, and priority scheduling.', null, 'Read'],
    [2, 'modules', 'Module 04: Virtual Memory', 'Paging, page replacement, and memory allocation strategies.', null, 'Available'],
    [2, 'assignments', 'Thread Synchronization', 'Solve semaphore and monitor synchronization exercises.', '2026-09-22', 'Available'],
    [2, 'projects', 'Kernel Case Study', 'Compare process management in two modern operating systems.', '2026-10-09', 'Not started'],
    [3, 'notes', 'TCP/IP Reference Sheet', 'The practical layers, protocols, and packet journey.', null, 'Read'],
    [3, 'modules', 'Module 02: Routing', 'Routing tables, distance vector, and link-state protocols.', null, 'Available'],
    [3, 'assignments', 'Socket Programming', 'Build a client-server exchange using TCP sockets.', '2026-09-25', 'Available'],
    [3, 'projects', 'Campus Network Plan', 'Propose a resilient network plan for a university campus.', '2026-10-14', 'Not started'],
    [4, 'notes', 'Agile Delivery Notes', 'User stories, sprints, estimation, and continuous feedback.', null, 'Read'],
    [4, 'modules', 'Module 05: Testing Strategy', 'Unit, integration, system, and acceptance testing in practice.', null, 'Available'],
    [4, 'assignments', 'Requirements Brief', 'Turn a campus problem into testable software requirements.', '2026-09-20', 'Available'],
    [4, 'projects', 'Team Product Sprint', 'Plan and present a complete software product increment.', '2026-10-20', 'Not started']
  ];
  resourceData.forEach((resource) => addResource.run(...resource));
}

const additionalSubjects = [
  ['IT301', 'Web Application Engineering', 'IT'], ['IT302', 'Cloud Computing', 'IT'], ['IT303', 'Information Systems', 'IT'], ['IT304', 'Network Administration', 'IT'],
  ['AI301', 'Machine Learning', 'AI'], ['AI302', 'Deep Learning', 'AI'], ['AI303', 'Natural Language Processing', 'AI'], ['AI304', 'Intelligent Agents', 'AI'],
  ['CY301', 'Cybersecurity Fundamentals', 'CYBER'], ['CY302', 'Ethical Hacking', 'CYBER'], ['CY303', 'Digital Forensics', 'CYBER'], ['CY304', 'Secure Software Development', 'CYBER'],
  ['DS301', 'Data Analytics', 'DS'], ['DS302', 'Statistical Computing', 'DS'], ['DS303', 'Data Visualization', 'DS'], ['DS304', 'Big Data Systems', 'DS']
];
const addLegacySubject = prepare("INSERT OR IGNORE INTO subjects (code, name, branch, instructor, description, color) VALUES (?, ?, ?, 'Faculty team', 'Branch-focused course material and assessments.', '#4268a8')");
additionalSubjects.forEach(([code, name, branch]) => addLegacySubject.run(code, name, branch));
db.run("UPDATE students SET branch = CASE WHEN roll_no LIKE '%CYBER%' OR roll_no LIKE '%CY%' THEN 'CYBER' WHEN roll_no LIKE '%AI%' THEN 'AI' WHEN roll_no LIKE '%IT%' THEN 'IT' WHEN roll_no LIKE '%DS%' THEN 'DS' ELSE branch END");
const addMissingEnrollments = prepare('INSERT OR IGNORE INTO enrollments (student_id, subject_id) SELECT ?, id FROM subjects WHERE branch = ?');
query('SELECT id, branch FROM students').forEach(({ id, branch }) => addMissingEnrollments.run(id, branch));

export default { prepare };
