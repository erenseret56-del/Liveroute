import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';

import { aiCorrection, aiExtract, health, mapsPlaces, mapsReverse, mapsRoute, speechTranscribe, translateText } from '../controllers/core.js';
import { addCorrection, deleteAddress, listAddresses, listDeliveries, updateDeliveryStatus, upsertAddress } from '../controllers/data.js';
import { requireUser, type AuthedRequest } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, /^audio\/|^video\/(mp4|webm)|application\/octet-stream/.test(file.mimetype)),
});

// Paid upstream APIs: keep request volume sane per client.
const aiLimiter = rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many requests. Please wait a moment.' } });
const mapsLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many map requests. Please wait a moment.' } });

const authed = (fn: (req: AuthedRequest, res: Parameters<RequestHandler>[1]) => Promise<void>) => asyncHandler((req, res) => fn(req as AuthedRequest, res));

export const router = Router();

router.get('/health', health);

router.post('/speech/transcribe', aiLimiter, upload.single('file'), asyncHandler(speechTranscribe));
router.post('/ai/extract', aiLimiter, asyncHandler(aiExtract));
router.post('/ai/correction', aiLimiter, asyncHandler(aiCorrection));
router.post('/translate', aiLimiter, asyncHandler(translateText));

router.post('/maps/route', mapsLimiter, asyncHandler(mapsRoute));
router.post('/maps/places', mapsLimiter, asyncHandler(mapsPlaces));
router.post('/maps/reverse', mapsLimiter, asyncHandler(mapsReverse));

router.get('/addresses', requireUser, authed(listAddresses));
router.post('/addresses', requireUser, authed(upsertAddress));
router.delete('/addresses/:id', requireUser, authed(deleteAddress));
router.post('/addresses/:id/corrections', requireUser, authed(addCorrection));
router.get('/deliveries', requireUser, authed(listDeliveries));
router.patch('/deliveries/:id/status', requireUser, authed(updateDeliveryStatus));
