const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticateToken } = require('../server');

function verifyStopOwnership(stopId, userId) {
  const stop = db.prepare('SELECT s.*, t.user_id FROM stops s JOIN trips t ON t.id = s.trip_id WHERE s.id = ?').get(stopId);
  if (!stop) return null;
  if (stop.user_id !== userId) return null;
  return stop;
}

router.put('/:id', authenticateToken, (req, res) => {
  const stop = verifyStopOwnership(req.params.id, req.user.id);
  if (!stop) return res.status(404).json({ error: 'Stop not found' });
  const { start_date, end_date, order_index } = req.body;
  db.prepare('UPDATE stops SET start_date = COALESCE(?, start_date), end_date = COALESCE(?, end_date), order_index = COALESCE(?, order_index) WHERE id = ?').run(start_date || null, end_date || null, order_index !== undefined ? order_index : null, req.params.id);
  const updated = db.prepare('SELECT s.*, c.name as city_name, c.country, c.region FROM stops s JOIN cities c ON c.id = s.city_id WHERE s.id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', authenticateToken, (req, res) => {
  const stop = verifyStopOwnership(req.params.id, req.user.id);
  if (!stop) return res.status(404).json({ error: 'Stop not found' });
  db.prepare('DELETE FROM stop_activities WHERE stop_id = ?').run(req.params.id);
  db.prepare('DELETE FROM stops WHERE id = ?').run(req.params.id);
  res.json({ message: 'Stop deleted' });
});

router.post('/:id/activities', authenticateToken, (req, res) => {
  const stop = verifyStopOwnership(req.params.id, req.user.id);
  if (!stop) return res.status(404).json({ error: 'Stop not found' });
  const { activity_id, scheduled_time, notes } = req.body;
  if (!activity_id) return res.status(400).json({ error: 'activity_id required' });
  const activity = db.prepare('SELECT id FROM activities WHERE id = ?').get(activity_id);
  if (!activity) return res.status(404).json({ error: 'Activity not found' });
  const id = uuidv4();
  db.prepare('INSERT INTO stop_activities (id, stop_id, activity_id, scheduled_time, notes) VALUES (?, ?, ?, ?, ?)').run(id, req.params.id, activity_id, scheduled_time || null, notes || null);
  const sa = db.prepare('SELECT sa.id as stop_activity_id, sa.scheduled_time, sa.notes, a.* FROM stop_activities sa JOIN activities a ON a.id = sa.activity_id WHERE sa.id = ?').get(id);
  res.status(201).json(sa);
});

router.delete('/:stopId/activities/:activityId', authenticateToken, (req, res) => {
  const stop = verifyStopOwnership(req.params.stopId, req.user.id);
  if (!stop) return res.status(404).json({ error: 'Stop not found' });
  const sa = db.prepare('SELECT id FROM stop_activities WHERE stop_id = ? AND id = ?').get(req.params.stopId, req.params.activityId);
  if (!sa) return res.status(404).json({ error: 'Activity not found on stop' });
  db.prepare('DELETE FROM stop_activities WHERE id = ?').run(sa.id);
  res.json({ message: 'Activity removed from stop' });
});

module.exports = router;
