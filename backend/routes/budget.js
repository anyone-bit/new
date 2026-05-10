const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../server');
const db = require('../db');

// These routes are duplicated in trips.js for /api/trips/:id/budget
// This file handles them when mounted at /api
router.get('/trips/:tripId/budget', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.tripId, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  let budget = db.prepare('SELECT * FROM budgets WHERE trip_id = ?').get(trip.id);
  if (!budget) {
    const { v4: uuidv4 } = require('uuid');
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

router.put('/trips/:tripId/budget', authenticateToken, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(req.params.tripId, req.user.id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });
  const { transport_budget, stay_budget, activities_budget, meals_budget } = req.body;
  db.prepare('UPDATE budgets SET transport_budget = COALESCE(?, transport_budget), stay_budget = COALESCE(?, stay_budget), activities_budget = COALESCE(?, activities_budget), meals_budget = COALESCE(?, meals_budget) WHERE trip_id = ?').run(transport_budget ?? null, stay_budget ?? null, activities_budget ?? null, meals_budget ?? null, trip.id);
  const updated = db.prepare('SELECT * FROM budgets WHERE trip_id = ?').get(trip.id);
  res.json(updated);
});

module.exports = router;
