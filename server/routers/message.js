import express from 'express';
import { messageController } from '../controllers/messageController.js';
import auth from '../middleware/auth.js';
import { canChat } from '../middleware/canChat.js';
import { uploadMedia } from '../middleware/multer.js';
import { editSchema, messageRefSchema, sendSchema } from '../shared/chatSchema.js';
import { byUser, rateLimit } from '../shared/rateLimit.js';
import { validate } from '../shared/validate.js';

const SEND_LIMIT = { name: 'message-user', limit: 60, windowSec: 60, by: byUser, failOpen: true };
const MEDIA_LIMIT = { name: 'media-user', limit: 15, windowSec: 60, by: byUser };

const router = express.Router();
const {
    sendMessage, sendMedia, requireConversation, readMessage, getMessages,
    editMessage, deleteMessage, pinMessage, unPinMessage
} = messageController;

router.get('/list/:id', auth, getMessages);
router.post('/send', auth, canChat, rateLimit(SEND_LIMIT), validate(sendSchema), sendMessage);
router.post('/media/:id', auth, canChat, rateLimit(MEDIA_LIMIT), requireConversation(), uploadMedia('file'), sendMedia);
router.post('/read', auth, readMessage);
router.post('/edit', auth, canChat, rateLimit(SEND_LIMIT), validate(editSchema), editMessage);
router.post('/delete', auth, validate(messageRefSchema), deleteMessage);
router.post('/pin', auth, validate(messageRefSchema), pinMessage);
router.post('/unpin', auth, validate(messageRefSchema), unPinMessage);

export default router;
