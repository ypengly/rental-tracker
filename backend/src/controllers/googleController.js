const { signToken, verifyToken } = require('../utils/jwt');
const sheetsService = require('../services/googleSheetsService');
require('dotenv').config();

// Note on OAuth + state: Google's redirect (GET /api/google/callback) can't carry
// an Authorization header, so we pass the landlord's identity through the OAuth
// `state` param as a short-lived signed token instead of a raw user id.

async function connect(req, res, next) {
  try {
    const state = signToken({ id: req.user.id, email: req.user.email });
    const url = sheetsService.getAuthUrl(state);
    res.json({ url });
  } catch (err) {
    next(err);
  }
}

async function callback(req, res, next) {
  try {
    const { code, state } = req.query;
    if (!code || !state) {
      return res.redirect(`${process.env.FRONTEND_URL}/settings?google=error`);
    }
    const decoded = verifyToken(state);
    await sheetsService.handleOAuthCallback(decoded.id, code);
    res.redirect(`${process.env.FRONTEND_URL}/settings?google=connected`);
  } catch (err) {
    console.error('Google OAuth callback failed:', err.message);
    res.redirect(`${process.env.FRONTEND_URL}/settings?google=error`);
  }
}

async function status(req, res, next) {
  try {
    const data = await sheetsService.getStatus(req.user.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function sync(req, res, next) {
  try {
    const result = await sheetsService.syncAll(req.user.id, 'manual');
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function disconnect(req, res, next) {
  try {
    await sheetsService.disconnect(req.user.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function logs(req, res, next) {
  try {
    const data = await sheetsService.getLogs(req.user.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { connect, callback, status, sync, disconnect, logs };
