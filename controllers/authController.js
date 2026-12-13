const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const appEvents = require('../events/eventHandler');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Strip sensitive fields before returning a user object in API responses.
 */
function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

/**
 * POST /api/auth/signup
 * Register a new standard user (role is always 'user' for public signup).
 */
async function signup(req, res) {
  try {
    const rawUsername = typeof req.body.username === 'string' ? req.body.username.trim() : '';
    const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!rawUsername || rawUsername.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Username is required and must be at least 2 characters long.'
      });
    }

    if (!EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    const db = getDB();
    const usersCollection = db.collection('users');

    const existingUser = await usersCollection.findOne({ email: rawEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date().toISOString();

    // Never trust role from public signup payload; always assign 'user'
    const newUser = {
      username: rawUsername,
      email: rawEmail,
      password: hashedPassword,
      role: 'user',
      createdAt: now,
      updatedAt: now
    };

    const result = await usersCollection.insertOne(newUser);
    const createdUser = { ...newUser, _id: result.insertedId };

    appEvents.emit('user:registered', {
      userId: result.insertedId.toString(),
      username: createdUser.username,
      email: createdUser.email,
      role: createdUser.role
    });

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      user: sanitizeUser(createdUser)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered.'
      });
    }
    console.error('[AUTH] Signup error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during registration.'
    });
  }
}

/**
 * POST /api/auth/login
 * Verify user credentials with bcrypt and issue a signed JWT.
 */
async function login(req, res) {
  try {
    const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!rawEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const db = getDB();
    const user = await db.collection('users').findOne({ email: rawEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
    const payload = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

    appEvents.emit('user:login', payload);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      expiresIn,
      user: sanitizeUser(user)
    });
  } catch (error) {
    console.error('[AUTH] Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during login.'
    });
  }
}

/**
 * GET /api/profile
 * Return the authenticated user's profile without the password hash.
 */
async function getProfile(req, res) {
  try {
    if (!ObjectId.isValid(req.user.userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user identifier in token.'
      });
    }

    const db = getDB();
    const user = await db.collection('users').findOne(
      { _id: new ObjectId(req.user.userId) },
      { projection: { password: 0 } }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Protected profile retrieved successfully.',
      user: sanitizeUser(user)
    });
  } catch (error) {
    console.error('[AUTH] Profile error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching profile.'
    });
  }
}

module.exports = {
  signup,
  login,
  getProfile
};
