const express = require('express');
const {
  listPayments, createPayment, updatePayment, deletePayment, retrySync,
} = require('../controllers/paymentsController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', listPayments);
router.post('/', createPayment);
router.put('/:id', updatePayment);
router.delete('/:id', deletePayment);
router.post('/:id/retry-sync', retrySync);

module.exports = router;
