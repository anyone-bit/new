const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  const { q, type, maxCost } = req.query;
  let sql = 'SELECT a.*, c.name as city_name, c.country FROM activities a JOIN cities c ON c.id = a.city_id WHERE 1=1';
  const params = [];
  if (q) { sql += ' AND (a.name LIKE ? OR a.description LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  if (type) { sql += ' AND a.type = ?'; params.push(type); }
  if (maxCost !== undefined && maxCost !== '') { sql += ' AND a.cost <= ?'; params.push(Number(maxCost)); }
  sql += ' ORDER BY a.type, a.name';
  const activities = db.prepare(sql).all(...params);
  res.json(activities);
});

module.exports = router;
