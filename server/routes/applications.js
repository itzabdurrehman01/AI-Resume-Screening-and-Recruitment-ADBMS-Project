const express = require('express');
const {
  applyToJob, getMyApplications, getJobApplications,
  updateApplicationStatus, recalculateScore,
} = require('../controllers/applicationController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('candidate'), applyToJob);
router.get('/my', authenticate, authorize('candidate'), getMyApplications);
router.get('/job/:jobId', authenticate, authorize('hr', 'admin'), getJobApplications);
router.patch('/:id/status', authenticate, authorize('hr', 'admin'), updateApplicationStatus);
router.post('/:id/recalculate', authenticate, authorize('hr', 'admin'), recalculateScore);

module.exports = router;
