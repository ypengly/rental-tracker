const express = require('express');
const {
  listTenants, getTenant, createTenant, updateTenant, deleteTenant,
} = require('../controllers/tenantsController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', listTenants);
router.get('/:id', getTenant);
router.post('/', createTenant);
router.put('/:id', updateTenant);
router.delete('/:id', deleteTenant);

module.exports = router;
