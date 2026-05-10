const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'traveloop-secret';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    res.status(403).json({ error: 'Invalid token' });
  }
}

module.exports.authenticateToken = authenticateToken;
module.exports.JWT_SECRET = JWT_SECRET;

const authRoutes = require('./routes/auth');
const tripRoutes = require('./routes/trips');
const stopRoutes = require('./routes/stops');
const activityRoutes = require('./routes/activities');
const cityRoutes = require('./routes/cities');
const checklistRoutes = require('./routes/checklist');
const noteRoutes = require('./routes/notes');
const budgetRoutes = require('./routes/budget');
const adminRoutes = require('./routes/admin');
const publicRoutes = require('./routes/public');

app.use('/api/auth', authRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/stops', stopRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/cities', cityRoutes);
app.use('/api/checklist', checklistRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api', budgetRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', publicRoutes);

app.listen(3001, () => console.log('Traveloop server running on port 3001'));
