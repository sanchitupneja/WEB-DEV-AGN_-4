require('dotenv').config();
const bcrypt = require('bcrypt');
const { connectDB, getDB, closeDB } = require('../config/db');

const SALT_ROUNDS = 10;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--') && argv[i + 1]) {
      args[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

/**
 * Local-only CLI script to create or promote an Admin user in MongoDB.
 * Public signup intentionally blocks role assignment; this script demonstrates
 * controlled administrative provisioning.
 */
async function createAdmin() {
  const cli = parseArgs(process.argv.slice(2));
  const username = (cli.username || process.env.ADMIN_USERNAME || 'SystemAdmin').trim();
  const email = (cli.email || process.env.ADMIN_EMAIL || 'admin@secureconnect.local')
    .trim()
    .toLowerCase();
  const password = cli.password || process.env.ADMIN_PASSWORD || 'Admin@123456';

  if (password.length < 6) {
    console.error('[ADMIN SCRIPT] Password must be at least 6 characters long.');
    process.exit(1);
  }

  try {
    await connectDB();
    const db = getDB();
    const users = db.collection('users');
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date().toISOString();

    const existing = await users.findOne({ email });
    if (existing) {
      await users.updateOne(
        { _id: existing._id },
        {
          $set: {
            username,
            password: hashedPassword,
            role: 'admin',
            updatedAt: now
          }
        }
      );
      console.log(`[ADMIN SCRIPT] Updated existing user "${email}" with role "admin".`);
    } else {
      const result = await users.insertOne({
        username,
        email,
        password: hashedPassword,
        role: 'admin',
        createdAt: now,
        updatedAt: now
      });
      console.log(
        `[ADMIN SCRIPT] Created admin account successfully. id=${result.insertedId.toString()}, email=${email}, role=admin`
      );
    }
  } catch (error) {
    console.error('[ADMIN SCRIPT] Error creating admin:', error.message);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}

createAdmin();
