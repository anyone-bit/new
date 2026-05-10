const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticateToken } = require('../server');

router.get('/', authenticateToken, (req, res) => {
  const trips = db.prepare(`
    SELECT t.*, COUNT(s.id) as stop_count
    FROM trips t
    LEFT JOIN stops s ON s.trip_id = t.id
    WHERE t.user_id = ?
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `).all(req.user.id);
  res.json(trips);
});

router.post('/', authenticateToken, (req, res) => {
  const { name, description, start_date, end_date, cover_photo } = req.body;
  if (!name) return res.status(400).json({ error: 'Trip name required' });
  const id = uuidv4();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO trips (id, user_id, name, description, start_date, end_date, cover_photo, is_public, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)').run(id, req.user.id, name, description || null, start_date || null, end_date || null, cover_photo || null, now);
  db.prepare('INSERT INTO budgets (id, trip_id) VALUES (?, ?)').run(uuidv4(), id);
  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(id);
  res.status(201).json(trip);
});

router.get('/:id', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const stops = db.prepare(`
    SELECT s.*, c.name as city_name, c.country, c.region, c.cost_index, c.popularity, c.lat, c.lng
    FROM stops s
    JOIN cities c ON c.id = s.city_id
    WHERE s.trip_id = ?
    ORDER BY s.order_index ASC
  `).all(trip.id);
  for (const stop of stops) {
    stop.activities = db.prepare(`
      SELECT sa.id as stop_activity_id, sa.scheduled_time, sa.notes, a.*
      FROM stop_activities sa
      JOIN activities a ON a.id = sa.activity_id
      WHERE sa.stop_id = ?
      ORDER BY sa.scheduled_time ASC
    `).all(stop.id);
  }
  res.json({ ...trip, stops });
});

router.put('/:id', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const { name, description, start_date, end_date, cover_photo } = req.body;
  db.prepare('UPDATE trips SET name = COALESCE(?, name), description = COALESCE(?, description), start_date = COALESCE(?, start_date), end_date = COALESCE(?, end_date), cover_photo = COALESCE(?, cover_photo) WHERE id = ?').run(name || null, description || null, start_date || null, end_date || null, cover_photo || null, req.params.id);
  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const stops = db.prepare('SELECT id FROM stops WHERE trip_id = ?').all(trip.id);
  for (const stop of stops) {
    db.prepare('DELETE FROM stop_activities WHERE stop_id = ?').run(stop.id);
  }
  db.prepare('DELETE FROM stops WHERE trip_id = ?').run(trip.id);
  db.prepare('DELETE FROM checklist_items WHERE trip_id = ?').run(trip.id);
  db.prepare('DELETE FROM trip_notes WHERE trip_id = ?').run(trip.id);
  db.prepare('DELETE FROM budgets WHERE trip_id = ?').run(trip.id);
  db.prepare('DELETE FROM trips WHERE id = ?').run(trip.id);
  res.json({ message: 'Trip deleted' });
});

router.post('/:id/share', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  if (trip.is_public) {
    db.prepare('UPDATE trips SET is_public = 0, share_token = NULL WHERE id = ?').run(trip.id);
    return res.json({ is_public: false, share_token: null });
  }
  const shareToken = uuidv4();
  db.prepare('UPDATE trips SET is_public = 1, share_token = ? WHERE id = ?').run(shareToken, trip.id);
  res.json({ is_public: true, share_token: shareToken });
});

// Sub-routes for checklist, notes, budget
router.get('/:id/checklist', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const items = db.prepare('SELECT * FROM checklist_items WHERE trip_id = ? ORDER BY category, created_at').all(trip.id);
  res.json(items);
});

router.post('/:id/checklist', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const { name, category } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const id = uuidv4();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO checklist_items (id, trip_id, name, category, is_checked, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(id, trip.id, name, category || 'other', now);
  res.status(201).json(db.prepare('SELECT * FROM checklist_items WHERE id = ?').get(id));
});

router.get('/:id/notes', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const notes = db.prepare('SELECT * FROM trip_notes WHERE trip_id = ? ORDER BY updated_at DESC').all(trip.id);
  res.json(notes);
});

router.post('/:id/notes', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const { content, stop_id } = req.body;
  if (!content) return res.status(400).json({ error: 'Content required' });
  const id = uuidv4();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO trip_notes (id, trip_id, stop_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, trip.id, stop_id || null, content, now, now);
  res.status(201).json(db.prepare('SELECT * FROM trip_notes WHERE id = ?').get(id));
});

router.get('/:id/budget', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  let budget = db.prepare('SELECT * FROM budgets WHERE trip_id = ?').get(trip.id);
  if (!budget) {
    db.prepare('INSERT INTO budgets (id, trip_id) VALUES (?, ?)').run(uuidv4(), trip.id);
    budget = db.prepare('SELECT * FROM budgets WHERE trip_id = ?').get(trip.id);
  }
  const stops = db.prepare('SELECT id FROM stops WHERE trip_id = ?').all(trip.id);
  let actual_activities_cost = 0;
  for (const stop of stops) {
    const acts = db.prepare('SELECT a.cost FROM stop_activities sa JOIN activities a ON a.id = sa.activity_id WHERE sa.stop_id = ?').all(stop.id);
    for (const act of acts) actual_activities_cost += act.cost || 0;
  }
  res.json({ ...budget, actual_activities_cost });
});

router.put('/:id/budget', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const { transport_budget, stay_budget, activities_budget, meals_budget } = req.body;
  db.prepare('UPDATE budgets SET transport_budget = COALESCE(?, transport_budget), stay_budget = COALESCE(?, stay_budget), activities_budget = COALESCE(?, activities_budget), meals_budget = COALESCE(?, meals_budget) WHERE trip_id = ?').run(transport_budget ?? null, stay_budget ?? null, activities_budget ?? null, meals_budget ?? null, trip.id);
  const updated = db.prepare('SELECT * FROM budgets WHERE trip_id = ?').get(trip.id);
  res.json(updated);
});

// Stops sub-routes
router.post('/:tripId/stops', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.tripId, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const { city_id, start_date, end_date, order_index } = req.body;
  if (!city_id) return res.status(400).json({ error: 'city_id required' });
  const city = db.prepare('SELECT id FROM cities WHERE id = ?').get(city_id);
  if (!city) return res.status(404).json({ error: 'City not found' });
  const maxOrder = db.prepare('SELECT MAX(order_index) as m FROM stops WHERE trip_id = ?').get(trip.id);
  const idx = order_index !== undefined ? order_index : (maxOrder.m !== null ? maxOrder.m + 1 : 0);
  const id = uuidv4();
  db.prepare('INSERT INTO stops (id, trip_id, city_id, order_index, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)').run(id, trip.id, city_id, idx, start_date || null, end_date || null);
  const stop = db.prepare('SELECT s.*, c.name as city_name, c.country, c.region FROM stops s JOIN cities c ON c.id = s.city_id WHERE s.id = ?').get(id);
  res.status(201).json(stop);
});

module.exports = router;
