const express = require('express');
const { uploadResume, getMyResumes, updateMyResumeParsed, deleteMyResume } = require('../controllers/resumeController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.post('/upload', authenticate, authorize('candidate'), upload.single('resume'), uploadResume);
router.get('/my', authenticate, authorize('candidate'), getMyResumes);
router.patch('/:id/parsed', authenticate, authorize('candidate'), updateMyResumeParsed);
router.delete('/:id', authenticate, authorize('candidate'), deleteMyResume);

module.exports = router;
