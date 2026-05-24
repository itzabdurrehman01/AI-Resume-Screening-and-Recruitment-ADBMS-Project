const express = require('express');
const { updateProfile, getCandidateProfile, getMyProfile } = require('../controllers/candidateController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/me/profile', authenticate, getMyProfile);
router.put('/profile', authenticate, updateProfile);
router.get('/:id', authenticate, getCandidateProfile);

module.exports = router;
