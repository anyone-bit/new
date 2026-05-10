const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticateToken, JWT_SECRET } = require('../server');

router.post('/signup', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(400).json({ error: 'Email already in use' });
  const hash = bcrypt.hashSync(password, 10);
  const id = uuidv4();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (id, name, email, password_hash, language, is_admin, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, name, email, hash, 'en', 0, now);
  const user = { id, name, email, language: 'en', is_admin: 0, created_at: now };
  const token = jwt.sign({ id, email, is_admin: 0 }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return res.status(400).json({ error: 'Invalid credentials' });
  const match = bcrypt.compareSync(password, user.password_hash);
  if (!match) return res.status(400).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, email: user.email, is_admin: user.is_admin }, JWT_SECRET, { expiresIn: '7d' });
  const { password_hash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

router.get('/me', authenticateToken, (req, res) => {
  const user = db.prepare('SELECT id, name, email, photo_url, language, is_admin, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.put('/profile', authenticateToken, (req, res) => {
  const { name, email, photo_url, language } = req.body;
  if (email) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, req.user.id);
    if (existing) return res.status(400).json({ error: 'Email already in use' });
  }
  db.prepare('UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), photo_url = COALESCE(?, photo_url), language = COALESCE(?, language) WHERE id = ?').run(name || null, email || null, photo_url || null, language || null, req.user.id);
  const user = db.prepare('SELECT id, name, email, photo_url, language, is_admin, created_at FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

router.delete('/account', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const trips = db.prepare('SELECT id FROM trips WHERE user_id = ?').all(userId);
  for (const trip of trips) {
    const stops = db.prepare('SELECT id FROM stops WHERE trip_id = ?').all(trip.id);
    for (const stop of stops) {
      db.prepare('DELETE FROM stop_activities WHERE stop_id = ?').run(stop.id);
    }
    db.prepare('DELETE FROM stops WHERE trip_id = ?').run(trip.id);
    db.prepare('DELETE FROM checklist_items WHERE trip_id = ?').run(trip.id);
    db.prepare('DELETE FROM trip_notes WHERE trip_id = ?').run(trip.id);
    db.prepare('DELETE FROM budgets WHERE trip_id = ?').run(trip.id);
  }
  db.prepare('DELETE FROM trips WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  res.json({ message: 'Account deleted' });
});

module.exports = router;
