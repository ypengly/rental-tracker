const express = require('express');
const {
  connect, callback, status, sync, disconnect, logs,
} = require('../controllers/googleController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// callback is hit directly by Google's redirect - no Authorization header available.
router.get('/callback', callback);

router.use(requireAuth);
router.get('/connect', connect);
router.get('/status', status);
router.post('/sync', sync);
router.post('/disconnect', disconnect);
router.get('/logs', logs);

module.exports = router;
