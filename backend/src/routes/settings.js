const express = require('express');
const { updateSettings } = require('../controllers/settingsController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.put('/', requireAuth, updateSettings);

module.exports = router;
