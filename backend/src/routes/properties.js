const express = require('express');
const {
  listProperties, getProperty, createProperty, updateProperty, deleteProperty,
} = require('../controllers/propertiesController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', listProperties);
router.get('/:id', getProperty);
router.post('/', createProperty);
router.put('/:id', updateProperty);
router.delete('/:id', deleteProperty);

module.exports = router;
