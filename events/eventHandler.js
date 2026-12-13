const EventEmitter = require('events');

/**
 * Custom EventEmitter for application-wide event-driven logging.
 * Never logs sensitive credentials such as passwords or JWT tokens.
 */
class AppEventEmitter extends EventEmitter {}

const appEvents = new AppEventEmitter();

function formatTimestamp() {
  return new Date().toISOString();
}

appEvents.on('user:registered', ({ userId, username, email, role }) => {
  console.log(
    `[EVENT][${formatTimestamp()}] user:registered -> id=${userId}, username=${username}, email=${email}, role=${role}`
  );
});

appEvents.on('user:login', ({ userId, username, email, role }) => {
  console.log(
    `[EVENT][${formatTimestamp()}] user:login -> id=${userId}, username=${username}, email=${email}, role=${role}`
  );
});

appEvents.on('note:created', ({ noteId, title, ownerId }) => {
  console.log(
    `[EVENT][${formatTimestamp()}] note:created -> noteId=${noteId}, title="${title}", ownerId=${ownerId}`
  );
});

appEvents.on('chat:message', ({ room, sender, message }) => {
  console.log(
    `[EVENT][${formatTimestamp()}] chat:message -> room="${room}", sender=${sender}, length=${message.length}`
  );
});

appEvents.on('user:connected', ({ socketId, username, userId }) => {
  console.log(
    `[EVENT][${formatTimestamp()}] user:connected -> socketId=${socketId}, username=${username}, userId=${userId}`
  );
});

appEvents.on('user:disconnected', ({ socketId, username, userId }) => {
  console.log(
    `[EVENT][${formatTimestamp()}] user:disconnected -> socketId=${socketId}, username=${username}, userId=${userId}`
  );
});

module.exports = appEvents;
