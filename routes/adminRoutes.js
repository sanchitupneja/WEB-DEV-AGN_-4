const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { getDB } = require('../config/db');

const router = express.Router();

/**
 * GET /api/admin
 * Protected admin-only endpoint demonstrating Role-Based Access Control (RBAC).
 */
router.get('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const db = getDB();
    const totalUsers = await db.collection('users').countDocuments();
    const totalNotes = await db.collection('notes').countDocuments();
    const users = await db
      .collection('users')
      .find({}, { projection: { password: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      message: 'Welcome to the Admin Control Panel.',
      admin: {
        userId: req.user.userId,
        username: req.user.username,
        role: req.user.role
      },
      stats: {
        totalUsers,
        totalNotes
      },
      users: users.map((u) => ({
        id: u._id.toString(),
        username: u.username,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt
      }))
    });
  } catch (error) {
    console.error('[ADMIN] Dashboard error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve admin overview.'
    });
  }
});

module.exports = router;
