require('dotenv').config();

const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');

const { connectDB, isDBConnected, closeDB } = require('./config/db');
const authenticateToken = require('./middleware/authMiddleware');
const { getProfile } = require('./controllers/authController');
const authRoutes = require('./routes/authRoutes');
const notesRoutes = require('./routes/notesRoutes');
const adminRoutes = require('./routes/adminRoutes');
const initializeChat = require('./sockets/chatHandler');

if (!process.env.JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET is not defined in environment variables.');
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Parse JSON request bodies
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.get('/api/profile', authenticateToken, getProfile);
app.use('/api/admin', adminRoutes);
app.use('/api/notes', notesRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Secure Connect and Communication Platform API is healthy.',
    database: isDBConnected() ? 'connected' : 'disconnected',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// Handle unknown API routes cleanly
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler for malformed JSON or unexpected errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload in request body.'
    });
  }
  console.error('[SERVER] Unhandled error:', err.message);
  return res.status(500).json({
    success: false,
    message: 'Internal server error.'
  });
});

// Initialize Socket.IO real-time chat
initializeChat(io);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    server.listen(PORT, () => {
      console.log(`[SERVER] Listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('[SERVER] Failed to start due to database error:', error.message);
    process.exit(1);
  }
}

// Graceful shutdown handling
process.on('SIGINT', async () => {
  await closeDB();
  server.close(() => process.exit(0));
});

if (require.main === module) {
  startServer();
}

module.exports = { app, server, io, startServer };
