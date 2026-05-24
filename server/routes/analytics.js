const express = require('express');
const { getDashboard, getRankings, getAuditLogs } = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', authenticate, authorize('hr', 'admin'), getDashboard);
router.get('/rankings', authenticate, authorize('hr', 'admin'), getRankings);
router.get('/audit-logs', authenticate, authorize('admin'), getAuditLogs);

module.exports = router;
