const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/:shareToken', (req, res) => {
  const trip = db.prepare('SELECT t.*, u.name as owner_name FROM trips t JOIN users u ON u.id = t.user_id WHERE t.share_token = ? AND t.is_public = 1').get(req.params.shareToken);
  if (!trip) return res.status(404).json({ error: 'Public trip not found' });
  const stops = db.prepare(`
    SELECT s.*, c.name as city_name, c.country, c.region, c.lat, c.lng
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
  const { share_token, ...publicTrip } = trip;
  res.json({ ...publicTrip, stops });
});

module.exports = router;
