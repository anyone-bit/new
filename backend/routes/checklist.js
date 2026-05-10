const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../server');
const db = require('../db');

router.put('/:id', authenticateToken, (req, res) => {
  const item = db.prepare(`
    SELECT ci.*, t.user_id FROM checklist_items ci 
    JOIN trips t ON t.id = ci.trip_id 
    WHERE ci.id = ?
  `).get(req.params.id);
  if (!item || item.user_id !== req.user.id) return res.status(404).json({ error: 'Item not found' });
  const { name, is_checked, category } = req.body;
  db.prepare('UPDATE checklist_items SET name = COALESCE(?, name), is_checked = COALESCE(?, is_checked), category = COALESCE(?, category) WHERE id = ?').run(name || null, is_checked !== undefined ? (is_checked ? 1 : 0) : null, category || null, req.params.id);
  res.json(db.prepare('SELECT * FROM checklist_items WHERE id = ?').get(req.params.id));
});

router.delete('/:id', authenticateToken, (req, res) => {
  const item = db.prepare('SELECT ci.*, t.user_id FROM checklist_items ci JOIN trips t ON t.id = ci.trip_id WHERE ci.id = ?').get(req.params.id);
  if (!item || item.user_id !== req.user.id) return res.status(404).json({ error: 'Item not found' });
  db.prepare('DELETE FROM checklist_items WHERE id = ?').run(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;
