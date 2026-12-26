import express from 'express'
import auth from '../middleware/auth.js'
import { enforceSelf } from '../modules/iam/index.js'
import { uploadImage } from '../middleware/multer.js';
import { updateProfileSchema } from '../shared/profileSchema.js'
import { personSchema } from '../shared/chatSchema.js'
import { byUser, rateLimit } from '../shared/rateLimit.js'
import { validate } from '../shared/validate.js'
import userController from '../controllers/userController.js'

const BLOCK_LIMIT = { name: 'block', limit: 60, windowSec: 10 * 60, by: byUser };

const router = express.Router();
const {
    fetchMe, fetchMeDetail, fetchAnotherUser, getAllUser,
    sendFriendRequest, handleFriendRequest, uploadAvatar,
    updateProfile, withdrawFriendRequest, unfriend,
    block, unblock, fetchBlocked
} = userController;

router.get('/fetchMe', auth, fetchMe);
router.get('/fetchMe/detail', auth, fetchMeDetail);
router.get('/fetchUser/:id', auth, fetchAnotherUser);
router.post('/upload/avatar', auth, uploadImage('avatar'), enforceSelf('userId'), uploadAvatar);
router.post('/update/profile', auth, enforceSelf('id'), validate(updateProfileSchema), updateProfile);
router.get('/blocked', auth, fetchBlocked);
router.post('/block', auth, rateLimit(BLOCK_LIMIT), validate(personSchema), block);
router.post('/unblock', auth, rateLimit(BLOCK_LIMIT), validate(personSchema), unblock);
router.post('/unfriend', auth, enforceSelf('me'), unfriend);
router.post('/friendRequest/withdraw', auth, enforceSelf('me'), withdrawFriendRequest);
router.post('/friendRequest/:userId', auth, enforceSelf('id'), sendFriendRequest);
router.post('/friendRequest', auth, enforceSelf('userId'), handleFriendRequest);

export default router;
