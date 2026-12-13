const jwt = require('jsonwebtoken');
const appEvents = require('../events/eventHandler');

/**
 * Extract JWT token from Socket.IO handshake auth or Authorization header.
 */
function extractSocketToken(socket) {
  const authToken = socket.handshake.auth && socket.handshake.auth.token;
  if (authToken && typeof authToken === 'string') {
    return authToken.startsWith('Bearer ') ? authToken.split(' ')[1] : authToken;
  }

  const headerAuth = socket.handshake.headers && socket.handshake.headers.authorization;
  if (headerAuth && headerAuth.startsWith('Bearer ')) {
    return headerAuth.split(' ')[1];
  }

  return null;
}

/**
 * Register Socket.IO authentication middleware and real-time chat event handlers.
 */
function initializeChat(io) {
  // Verify JWT before accepting any socket connection
  io.use((socket, next) => {
    const token = extractSocketToken(socket);

    if (!token) {
      return next(new Error('Authentication error: No JWT token provided.'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        userId: decoded.userId,
        username: decoded.username,
        email: decoded.email,
        role: decoded.role
      };
      return next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return next(new Error('Authentication error: Token has expired.'));
      }
      return next(new Error('Authentication error: Invalid JWT token.'));
    }
  });

  io.on('connection', (socket) => {
    const { username, userId, role } = socket.user;
    let activeRoom = null;

    console.log(`[SOCKET] User connected: ${socket.id} (${username})`);
    appEvents.emit('user:connected', { socketId: socket.id, username, userId });

    socket.on('joinRoom', (roomName) => {
      const targetRoom =
        typeof roomName === 'string' && roomName.trim() ? roomName.trim() : 'general';

      if (activeRoom && activeRoom !== targetRoom) {
        socket.leave(activeRoom);
      }

      activeRoom = targetRoom;
      socket.join(targetRoom);
      console.log(`[SOCKET] ${username} (${socket.id}) joined room ${targetRoom}`);

      socket.emit('systemMessage', {
        room: targetRoom,
        message: `You joined room "${targetRoom}" as ${username}.`,
        timestamp: new Date().toISOString()
      });

      socket.to(targetRoom).emit('systemMessage', {
        room: targetRoom,
        message: `${username} joined the room.`,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('chatMessage', (payload) => {
      const room =
        payload && typeof payload.room === 'string' && payload.room.trim()
          ? payload.room.trim()
          : activeRoom || 'general';
      const text = payload && typeof payload.message === 'string' ? payload.message.trim() : '';

      if (!text) {
        return;
      }

      if (!socket.rooms.has(room)) {
        socket.join(room);
        activeRoom = room;
      }

      const messageData = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        room,
        sender: username,
        userId,
        role,
        message: text,
        timestamp: new Date().toISOString()
      };

      console.log(`[${room}] ${username}: ${text}`);
      appEvents.emit('chat:message', { room, sender: username, message: text });

      io.to(room).emit('receiveMessage', messageData);
    });

    socket.on('disconnect', (reason) => {
      console.log(`[SOCKET] User disconnected: ${socket.id} (${username}) - ${reason}`);
      appEvents.emit('user:disconnected', { socketId: socket.id, username, userId });

      if (activeRoom) {
        socket.to(activeRoom).emit('systemMessage', {
          room: activeRoom,
          message: `${username} left the room.`,
          timestamp: new Date().toISOString()
        });
      }
    });
  });
}

module.exports = initializeChat;
