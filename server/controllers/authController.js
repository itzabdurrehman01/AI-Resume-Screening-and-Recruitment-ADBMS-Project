const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { logAudit } = require('../utils/audit');

const register = async (req, res, next) => {
  try {
    const { email, password, fullName, role = 'candidate', phone, location } = req.body;

    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Email, password, and full name are required' });
    }

    const roleResult = await db.query('SELECT role_id FROM roles WHERE role_name = $1', [role]);
    if (!roleResult.rows[0]) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const existing = await db.query('SELECT user_id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows[0]) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      const userResult = await client.query(
        `INSERT INTO users (email, password_hash, full_name, role_id)
         VALUES ($1, $2, $3, $4) RETURNING user_id, email, full_name`,
        [email.toLowerCase(), passwordHash, fullName, roleResult.rows[0].role_id]
      );
      const user = userResult.rows[0];

      if (role === 'candidate') {
        await client.query(
          `INSERT INTO candidates (user_id, phone, location) VALUES ($1, $2, $3)`,
          [user.user_id, phone || null, location || null]
        );
      }

      await client.query('COMMIT');

      const token = jwt.sign({ userId: user.user_id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      });

      await logAudit(user.user_id, 'USER_REGISTERED', 'user', user.user_id, { role }, req.ip);

      res.status(201).json({
        message: 'Registration successful',
        token,
        user: {
          userId: user.user_id,
          email: user.email,
          fullName: user.full_name,
          role,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await db.query(
      `SELECT u.user_id, u.email, u.password_hash, u.full_name, u.is_active, r.role_name
       FROM users u JOIN roles r ON r.role_id = u.role_id
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      await logAudit(null, 'LOGIN_FAILED', 'user', null, { email }, req.ip);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      await logAudit(user.user_id, 'LOGIN_FAILED', 'user', user.user_id, {}, req.ip);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await db.query('UPDATE users SET last_login = NOW() WHERE user_id = $1', [user.user_id]);
    await logAudit(user.user_id, 'LOGIN_SUCCESS', 'user', user.user_id, {}, req.ip);

    const token = jwt.sign({ userId: user.user_id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });

    res.json({
      token,
      user: {
        userId: user.user_id,
        email: user.email,
        fullName: user.full_name,
        role: user.role_name,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getProfile = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT u.user_id, u.email, u.full_name, u.last_login, r.role_name,
              c.candidate_id, c.phone, c.location, c.summary
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN candidates c ON c.user_id = u.user_id
       WHERE u.user_id = $1`,
      [req.user.user_id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getProfile };
