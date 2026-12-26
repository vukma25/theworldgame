import express from 'express';
import { conversationController } from '../controllers/conversationController.js';
import { groupController } from '../controllers/groupController.js';
import { messageController } from '../controllers/messageController.js';
import auth from '../middleware/auth.js';
import { canChat } from '../middleware/canChat.js';
import { uploadImage } from '../middleware/multer.js';
import { groupMembersSchema, groupNameSchema, groupSchema, personSchema } from '../shared/chatSchema.js';
import { byUser, rateLimit } from '../shared/rateLimit.js';
import { validate } from '../shared/validate.js';

const CREATE_LIMIT = { name: 'group-create', limit: 20, windowSec: 60 * 60, by: byUser };
const CHANGE_LIMIT = { name: 'group-change', limit: 30, windowSec: 10 * 60, by: byUser };

const router = express.Router();
const { openPrivateConversation, getAllConversation } = conversationController;

router.get('/list', auth, getAllConversation);
router.post('/private', auth, validate(personSchema), openPrivateConversation);

router.post('/group', auth, canChat, rateLimit(CREATE_LIMIT), validate(groupSchema), groupController.create);
router.post('/group/:id/name', auth, canChat, rateLimit(CHANGE_LIMIT), validate(groupNameSchema), groupController.rename);
router.post('/group/:id/avatar', auth, canChat, rateLimit(CHANGE_LIMIT), messageController.requireConversation('group'), uploadImage('avatar'), groupController.changeAvatar);
router.post('/group/:id/members', auth, rateLimit(CHANGE_LIMIT), validate(groupMembersSchema), groupController.addMembers);
router.post('/group/:id/remove', auth, rateLimit(CHANGE_LIMIT), validate(personSchema), groupController.removeMember);
router.post('/group/:id/leave', auth, groupController.leave);

export default router;
