const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  const { q, country, region } = req.query;
  let sql = 'SELECT * FROM cities WHERE 1=1';
  const params = [];
  if (q) { sql += ' AND (name LIKE ? OR country LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  if (country) { sql += ' AND country = ?'; params.push(country); }
  if (region) { sql += ' AND region = ?'; params.push(region); }
  sql += ' ORDER BY popularity DESC, name ASC';
  const cities = db.prepare(sql).all(...params);
  res.json(cities);
});

router.get('/:cityId/activities', (req, res) => {
  const activities = db.prepare('SELECT * FROM activities WHERE city_id = ? ORDER BY type, name').all(req.params.cityId);
  res.json(activities);
});

module.exports = router;
