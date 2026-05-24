const db = require('../config/db');

const getMyNotifications = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT * FROM notifications WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 50`,
      [req.user.user_id]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

const markRead = async (req, res, next) => {
  try {
    await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE notification_id = $1 AND user_id = $2',
      [req.params.id, req.user.user_id]
    );
    res.json({ message: 'Marked as read' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyNotifications, markRead };
