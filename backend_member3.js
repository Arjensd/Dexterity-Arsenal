const express = require('express');
const path = require('path');
const fs = require('fs');

let sqlite;
try {
  sqlite = require('node:sqlite');
} catch (err) {
  console.error('ERROR: Node.js v22.5+ is required for built-in SQLite. Current version:', process.version);
  process.exit(1);
}

const app = express();
app.use(express.json());

// Resolve frontend folder reliably on Windows, macOS, and Linux
const candidateFrontendDirs = [
  path.join(__dirname, '..', 'frontend'),
  path.join(__dirname, 'frontend'),
  process.cwd()
];

const frontendDir = candidateFrontendDirs.find((dir) =>
  fs.existsSync(path.join(dir, 'frontend_member3.html'))
) || path.join(__dirname, '..', 'frontend');

const htmlFilePath = path.join(frontendDir, 'frontend_member3.html');

app.use(express.static(frontendDir, { index: 'frontend_member3.html' }));

// Explicit root fallback so "/" never returns "Cannot GET /"
app.get('/', (req, res) => {
  if (fs.existsSync(htmlFilePath)) {
    return res.sendFile(htmlFilePath);
  }
  res.status(404).send('frontend_member3.html not found in: ' + frontendDir);
});

// Initialize SQLite Database inside backend folder
const Database = sqlite.Database || sqlite.DatabaseSync;
const db = new Database(path.join(__dirname, 'dexterity_live.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    session_id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    instructor_name TEXT NOT NULL,
    session_type TEXT NOT NULL,
    scheduled_time TEXT NOT NULL,
    room_name TEXT NOT NULL,
    jitsi_url TEXT NOT NULL,
    status TEXT DEFAULT 'LIVE',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    chat_id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    sender_name TEXT NOT NULL,
    message TEXT NOT NULL,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// 1. Create / Schedule a Live Video Session & Auto-Generate Jitsi Meet Link
app.post('/api/sessions', (req, res) => {
  const { title, instructor_name, session_type, scheduled_time } = req.body;
  if (!title || !instructor_name) {
    return res.status(400).json({ error: 'Session topic and instructor name are required.' });
  }

  const cleanSlug = title.replace(/[^a-zA-Z0-9]/g, '') || 'LiveClass';
  const uniqueCode = Date.now().toString().slice(-4);
  const room_name = `DexterityArsenal-${cleanSlug}-${uniqueCode}`;
  const jitsi_url = `https://meet.jit.si/${room_name}`;

  const stmt = db.prepare(`
    INSERT INTO sessions (title, instructor_name, session_type, scheduled_time, room_name, jitsi_url, status)
    VALUES (?, ?, ?, ?, ?, ?, 'LIVE')
  `);
  const result = stmt.run(
    title,
    instructor_name,
    session_type || '1-on-1 Mentoring',
    scheduled_time || new Date().toISOString(),
    room_name,
    jitsi_url
  );

  const createdSession = db
    .prepare('SELECT * FROM sessions WHERE session_id = ?')
    .get(Number(result.lastInsertRowid));

  res.status(201).json(createdSession);
});

// 2. Get All Scheduled & Live Sessions (with chat message count)
app.get('/api/sessions', (req, res) => {
  const sessions = db.prepare(`
    SELECT s.*, COUNT(c.chat_id) AS message_count
    FROM sessions s
    LEFT JOIN chat_messages c ON s.session_id = c.session_id
    GROUP BY s.session_id
    ORDER BY s.session_id DESC
  `).all();
  res.status(200).json(sessions);
});

// 3. Get Single Session Details + Chat History
app.get('/api/sessions/:id', (req, res) => {
  const session = db.prepare('SELECT * FROM sessions WHERE session_id = ?').get(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const messages = db
    .prepare('SELECT * FROM chat_messages WHERE session_id = ? ORDER BY chat_id ASC')
    .all(req.params.id);

  res.status(200).json({ session, messages });
});

// 4. Send & Save In-Call Chat Message
app.post('/api/sessions/:id/chat', (req, res) => {
  const { sender_name, message } = req.body;
  if (!sender_name || !message) {
    return res.status(400).json({ error: 'Sender name and message are required.' });
  }

  const stmt = db.prepare(
    'INSERT INTO chat_messages (session_id, sender_name, message) VALUES (?, ?, ?)'
  );
  const result = stmt.run(req.params.id, sender_name, message);

  const savedMessage = db
    .prepare('SELECT * FROM chat_messages WHERE chat_id = ?')
    .get(Number(result.lastInsertRowid));

  res.status(201).json(savedMessage);
});

// 5. End Live Session
app.put('/api/sessions/:id/end', (req, res) => {
  db.prepare("UPDATE sessions SET status = 'ENDED' WHERE session_id = ?").run(req.params.id);
  res.status(200).json({
    message: 'Session ended successfully',
    session_id: Number(req.params.id),
    status: 'ENDED'
  });
});

// 6. Delete a Session & Its Chat History
app.delete('/api/sessions/:id', (req, res) => {
  db.prepare('DELETE FROM chat_messages WHERE session_id = ?').run(req.params.id);
  db.prepare('DELETE FROM sessions WHERE session_id = ?').run(req.params.id);
  res.status(200).json({ message: 'Session deleted', session_id: Number(req.params.id) });
});

// Start Server on Port 1894 (accessible via localhost and 127.0.0.1 on any PC)
const PORT = process.env.PORT || 1894;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Serving frontend from: ${htmlFilePath}`);
});
