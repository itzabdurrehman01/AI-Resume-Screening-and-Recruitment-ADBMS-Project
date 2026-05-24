const express = require('express');
const { createJob, getJobs, getJobById, updateJob, deleteJob } = require('../controllers/jobController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', getJobs);
router.get('/:id', getJobById);
router.post('/', authenticate, authorize('hr', 'admin'), createJob);
router.put('/:id', authenticate, authorize('hr', 'admin'), updateJob);
router.delete('/:id', authenticate, authorize('hr', 'admin'), deleteJob);

module.exports = router;
