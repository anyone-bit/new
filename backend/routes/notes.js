const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../server');
const db = require('../db');

router.put('/:id', authenticateToken, (req, res) => {
  const note = db.prepare('SELECT tn.*, t.user_id FROM trip_notes tn JOIN trips t ON t.id = tn.trip_id WHERE tn.id = ?').get(req.params.id);
  if (!note || note.user_id !== req.user.id) return res.status(404).json({ error: 'Note not found' });
  const { content, stop_id } = req.body;
  const now = new Date().toISOString();
  db.prepare('UPDATE trip_notes SET content = COALESCE(?, content), stop_id = ?, updated_at = ? WHERE id = ?').run(content || null, stop_id !== undefined ? stop_id : note.stop_id, now, req.params.id);
  res.json(db.prepare('SELECT * FROM trip_notes WHERE id = ?').get(req.params.id));
});

router.delete('/:id', authenticateToken, (req, res) => {
  const note = db.prepare('SELECT tn.*, t.user_id FROM trip_notes tn JOIN trips t ON t.id = tn.trip_id WHERE tn.id = ?').get(req.params.id);
  if (!note || note.user_id !== req.user.id) return res.status(404).json({ error: 'Note not found' });
  db.prepare('DELETE FROM trip_notes WHERE id = ?').run(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
