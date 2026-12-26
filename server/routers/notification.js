import express from 'express';
import auth from '../middleware/auth.js'
import { enforceSelf } from '../modules/iam/index.js'
import {notificationController} from '../controllers/notificationController.js';

const router = express.Router();
const { deleteNotification, readNotification, getAllNotification } = notificationController;

router.post("/delete", auth, enforceSelf('id'), deleteNotification);
router.post("/read", auth, enforceSelf('id'), readNotification);
router.post("/all", auth, enforceSelf('id'), getAllNotification);

export default router;