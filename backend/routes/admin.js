const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../server');
const db = require('../db');

function requireAdmin(req, res, next) {
  if (!req.user.is_admin) return res.status(403).json({ error: 'Admin access required' });
  next();
}

router.get('/stats', authenticateToken, requireAdmin, (req, res) => {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  const tripCount = db.prepare('SELECT COUNT(*) as count FROM trips').get();
  const activityCount = db.prepare('SELECT COUNT(*) as count FROM activities').get();
  const topCities = db.prepare(`
    SELECT c.name, c.country, COUNT(s.id) as stop_count
    FROM cities c
    LEFT JOIN stops s ON s.city_id = c.id
    GROUP BY c.id
    ORDER BY stop_count DESC
    LIMIT 10
  `).all();
  res.json({
    users: userCount.count,
    trips: tripCount.count,
    activities: activityCount.count,
    topCities,
  });
});

router.get('/users', authenticateToken, requireAdmin, (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.is_admin, u.created_at,
           COUNT(t.id) as trip_count
    FROM users u
    LEFT JOIN trips t ON t.user_id = u.id
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `).all();
  res.json(users);
});

router.put('/users/:id/admin', authenticateToken, requireAdmin, (req, res) => {
  const { is_admin } = req.body;
  db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(is_admin ? 1 : 0, req.params.id);
  res.json({ message: 'Updated' });
});

module.exports = router;
