import express from 'express';
import {
  getNotRegistered,
  getRegistered,
  lookup,
  addOne,
  removeOne,
  importCsv,
} from '../controllers/studentRegistryController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadCsv } from '../middleware/upload.js';

const router = express.Router();

router.get('/lookup/:idNumber', lookup);

router.get('/not-registered', protect, authorize('admin'), getNotRegistered);
router.get('/registered', protect, authorize('admin'), getRegistered);
router.post('/', protect, authorize('admin'), addOne);
router.post('/import', protect, authorize('admin'), uploadCsv, importCsv);
router.delete('/:id', protect, authorize('admin'), removeOne);

export default router;
