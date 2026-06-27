const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fetch = require('node-fetch');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

// پوشه آپلود
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
app.use('/uploads', express.static(uploadsDir));

// تنظیمات Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|ogg|mpeg|mp3|wav|m4a/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype.split('/')[1]);
    if (ext || mime) cb(null, true);
    else cb(new Error('فرمت فایل پشتیبانی نمی‌شود'));
  }
});

let db;
const DB_PATH = path.join(__dirname, 'chat.db');
const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'];

// ========== توابع کمکی دیتابیس ==========
function dbGet(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

function dbAll(sql, params = []) {
  const results = [];
  const stmt = db.prepare(sql);
  stmt.bind(params);
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function dbRun(sql, params = []) {
  db.run(sql, params);
}

// ========== ذخیره دیتابیس در فایل ==========
function saveDB() {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
    console.log('💾 Database saved to file');
  } catch (err) {
    console.error('❌ Error saving database:', err.message);
  }
}

// ========== API Routes ==========

// Signup
app.post('/api/signup', (req, res) => {
  const { username, password, displayName } = req.body;
  if (!username || !password || !displayName) {
    return res.status(400).json({ error: 'تمام فیلدها الزامی است' });
  }
  const existing = dbGet('SELECT id FROM users WHERE username = ?', [username]);
  if (existing) return res.status(400).json({ error: 'این نام کاربری قبلاً ثبت شده' });

  const id = uuidv4();
  const hash = bcrypt.hashSync(password, 10);
  const color = colors[Math.floor(Math.random() * colors.length)];
  dbRun('INSERT INTO users (id, username, password, display_name, avatar_color) VALUES (?, ?, ?, ?, ?)',
    [id, username, hash, displayName, color]);
  
  saveDB(); // ذخیره بعد از تغییر
  
  res.json({
    success: true,
    user: { id, username, displayName, avatarColor: color }
  });
});

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = dbGet('SELECT * FROM users WHERE username = ?', [username]);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است' });
  }
  res.json({
    success: true,
    user: {
      id: user.id, username: user.username,
      displayName: user.display_name, avatarColor: user.avatar_color
    }
  });
});

// Push Token
app.post('/api/push-token', (req, res) => {
  const { userId, token } = req.body;
  dbRun('UPDATE users SET push_token = ? WHERE id = ?', [token, userId]);
  saveDB();
  res.json({ success: true });
});

// لیست کاربران
app.get('/api/users', (req, res) => {
  const users = dbAll('SELECT id, username, display_name, avatar_color FROM users');
  res.json(users.map(u => ({
    id: u.id, username: u.username,
    displayName: u.display_name, avatarColor: u.avatar_color
  })));
});

// پیام‌های خصوصی
app.get('/api/messages/:user1/:user2', (req, res) => {
  const { user1, user2 } = req.params;
  const messages = dbAll(`
    SELECT m.*, u.display_name, u.avatar_color
    FROM messages m JOIN users u ON m.sender_id = u.id
    WHERE m.group_id IS NULL AND (
      (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
    )
    ORDER BY created_at ASC
  `, [user1, user2, user2, user1]);
  res.json(messages);
});

// ========== گروه‌ها ==========

app.post('/api/groups', (req, res) => {
  const { name, createdBy, memberIds } = req.body;
  const id = uuidv4();
  const color = colors[Math.floor(Math.random() * colors.length)];
  dbRun('INSERT INTO groups (id, name, avatar_color, created_by) VALUES (?, ?, ?, ?)',
    [id, name, color, createdBy]);
  dbRun('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)', [id, createdBy]);
  memberIds.forEach(mid => {
    dbRun('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)', [id, mid]);
  });
  saveDB();
  res.json({ success: true, group: { id, name, avatarColor: color, createdBy } });
});

app.get('/api/groups/:userId', (req, res) => {
  const groups = dbAll(`
    SELECT g.*, u.display_name as creator_name
    FROM groups g
    JOIN group_members gm ON g.id = gm.group_id
    JOIN users u ON g.created_by = u.id
    WHERE gm.user_id = ?
  `, [req.params.userId]);
  res.json(groups.map(g => ({
    id: g.id, name: g.name, avatarColor: g.avatar_color,
    createdBy: g.created_by, creatorName: g.creator_name
  })));
});

app.get('/api/groups/:groupId/members', (req, res) => {
  const members = dbAll(`
    SELECT u.id, u.username, u.display_name, u.avatar_color
    FROM group_members gm JOIN users u ON gm.user_id = u.id
    WHERE gm.group_id = ?
  `, [req.params.groupId]);
  res.json(members.map(m => ({
    id: m.id, username: m.username,
    displayName: m.display_name, avatarColor: m.avatar_color
  })));
});

app.get('/api/groups/:groupId/messages', (req, res) => {
  const messages = dbAll(`
    SELECT m.*, u.display_name, u.avatar_color
    FROM messages m JOIN users u ON m.sender_id = u.id
    WHERE m.group_id = ?
    ORDER BY created_at ASC
  `, [req.params.groupId]);
  res.json(messages);
});

// ========== آپلود فایل ==========
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'فایلی آپلود نشد' });
  const url = `/uploads/${req.file.filename}`;
  res.json({ success: true, url, filename: req.file.filename });
});

// ========== نوتیفیکیشن ==========
async function sendPushNotification(pushToken, title, body, data = {}) {
  if (!pushToken) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: pushToken, title, body, data,
        sound: 'default', priority: 'high',
      })
    });
  } catch (e) {
    console.log('Push error:', e.message);
  }
}

// ========== Socket.io ==========
const onlineUsers = new Map();

io.on('connection', (socket) => {
  socket.on('user-online', (userId) => {
    onlineUsers.set(userId, socket.id);
    io.emit('online-status', Array.from(onlineUsers.keys()));
  });

  socket.on('join-group', (groupId) => {
    socket.join(`group-${groupId}`);
  });

  socket.on('leave-group', (groupId) => {
    socket.leave(`group-${groupId}`);
  });

  socket.on('send-message', async (data) => {
    const { senderId, receiverId, content, type = 'text', fileUrl, duration } = data;
    const id = uuidv4();
    dbRun(`INSERT INTO messages (id, sender_id, receiver_id, content, type, file_url, duration)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, senderId, receiverId, content, type, fileUrl || null, duration || null]);
    saveDB();

    const message = {
      id, sender_id: senderId, receiver_id: receiverId,
      content, type, file_url: fileUrl, duration,
      created_at: new Date().toISOString()
    };

    const receiverSocket = onlineUsers.get(receiverId);
    if (receiverSocket) {
      io.to(receiverSocket).emit('new-message', message);
    } else {
      const receiver = dbGet('SELECT push_token, display_name FROM users WHERE id = ?', [receiverId]);
      const sender = dbGet('SELECT display_name FROM users WHERE id = ?', [senderId]);
      if (receiver?.push_token) {
        const body = type === 'image' ? '📷 یک عکس ارسال کرد' :
                     type === 'audio' ? '🎤 یک پیام صوتی ارسال کرد' : content;
        await sendPushNotification(receiver.push_token, sender.display_name, body);
      }
    }
    socket.emit('new-message', message);
  });

  socket.on('send-group-message', async (data) => {
    const { senderId, groupId, content, type = 'text', fileUrl, duration } = data;
    const id = uuidv4();
    dbRun(`INSERT INTO messages (id, sender_id, group_id, content, type, file_url, duration)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, senderId, groupId, content, type, fileUrl || null, duration || null]);
    saveDB();

    const sender = dbGet('SELECT display_name FROM users WHERE id = ?', [senderId]);
    const message = {
      id, sender_id: senderId, group_id: groupId,
      content, type, file_url: fileUrl, duration,
      sender_name: sender.display_name,
      created_at: new Date().toISOString()
    };

    io.to(`group-${groupId}`).emit('new-group-message', message);

    const members = dbAll('SELECT user_id FROM group_members WHERE group_id = ? AND user_id != ?',
      [groupId, senderId]);
    const group = dbGet('SELECT name FROM groups WHERE id = ?', [groupId]);
    for (const m of members) {
      if (!onlineUsers.has(m.user_id)) {
        const user = dbGet('SELECT push_token FROM users WHERE id = ?', [m.user_id]);
        if (user?.push_token) {
          const body = type === 'image' ? '📷 عکس' : type === 'audio' ? '🎤 صدا' : content;
          await sendPushNotification(user.push_token, `${group.name}: ${sender.display_name}`, body);
        }
      }
    }
  });

  socket.on('typing', ({ senderId, receiverId }) => {
    const receiverSocket = onlineUsers.get(receiverId);
    if (receiverSocket) io.to(receiverSocket).emit('typing', { senderId });
  });

  socket.on('disconnect', () => {
    for (const [userId, socketId] of onlineUsers.entries()) {
      if (socketId === socket.id) { onlineUsers.delete(userId); break; }
    }
    io.emit('online-status', Array.from(onlineUsers.keys()));
  });
});

// ========== راه‌اندازی سرور ==========
const PORT = process.env.PORT || 3000;

async function initDB() {
  const SQL = await initSqlJs();
  
  // بارگذاری از فایل (اگر وجود دارد)
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('📂 Database loaded from file');
  } else {
    db = new SQL.Database();
    console.log('🆕 New database created');
  }
  
  // ایجاد جداول
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      display_name TEXT NOT NULL,
      avatar_color TEXT NOT NULL,
      push_token TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      receiver_id TEXT,
      group_id TEXT,
      content TEXT,
      type TEXT DEFAULT 'text',
      file_url TEXT,
      duration INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar_color TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(group_id, user_id)
    )
  `);
  
  console.log('✅ Database tables initialized');
}

// ذخیره خودکار هر 30 ثانیه
setInterval(saveDB, 30000);

// ذخیره قبل از خروج
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  saveDB();
  process.exit(0);
});

process.on('SIGTERM', () => {
  saveDB();
  process.exit(0);
});

initDB().then(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`💾 Database file: ${DB_PATH}`);
  });
}).catch(err => {
  console.error('❌ Failed to initialize database:', err);
  process.exit(1);
});