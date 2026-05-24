const express = require('express');
const { searchResumes, searchJobs, filterCandidates } = require('../controllers/searchController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/resumes', authenticate, authorize('hr', 'admin'), searchResumes);
router.get('/jobs', searchJobs);
router.get('/candidates', authenticate, authorize('hr', 'admin'), filterCandidates);

module.exports = router;
