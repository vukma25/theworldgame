import Conversation from '../models/conversation.js';
import User from '../models/user.js';
import {
    announceConversation, broadcastConversation, createGroup, deleteConversation, listConversations,
    postSystemMessage, requireMember,
} from '../services/chatService.js';
import { areFriends } from '../services/friendService.js';
import mediaService from '../services/mediaService.js';
import Socs from '../services/socketService.js';
import { AppError } from '../shared/errors.js';
import { GROUP_MEMBERS_MAX } from '../shared/userInput.js';

const assertFriends = async (user, ids) => {
    if (!await areFriends(user._id, ids)) throw new AppError(403, 'NOT_FRIENDS', 'Chỉ thêm được bạn bè của bạn vào nhóm');
};

const namesOf = async (ids) => (await User.find({ _id: { $in: ids } }).select('username').lean())
    .map(({ username }) => username).join(', ');

const removeMember = async (group, userId) => {
    const updated = await Conversation.findOneAndUpdate(
        { _id: group._id, members: userId },
        { $pull: { members: userId, unread: { user: userId } } },
        { new: true },
    );
    if (!updated) throw new AppError(404, 'NOT_FOUND', 'Người này không còn trong nhóm');
    Socs.leaveRoom(userId, group._id);
    Socs.emitToUser(String(userId), 'conversation:removed', { conversationId: group._id });
    return updated;
};

/** Mọi thành viên đổi được tên, ảnh và thêm bạn của mình; chỉ chủ nhóm được mời người khác ra. */
export const groupController = {
    create: async (req, res) => {
        const { name, members } = req.body;
        const memberIds = members.filter((id) => !req.user._id.equals(id));
        if (memberIds.length < 2) throw new AppError(400, 'VALIDATION', 'Chọn ít nhất 2 người bạn để tạo nhóm');
        await assertFriends(req.user, memberIds);
        const id = await createGroup({ name, ownerId: req.user._id, memberIds });
        await postSystemMessage(id, req.user._id, 'đã tạo nhóm');
        const [conversation] = await listConversations(req.user._id, { _id: id });
        res.status(201).json({ conversation });
    },

    rename: async (req, res) => {
        const { name } = req.body;
        const group = await requireMember(req.params.id, req.user._id, 'group');
        if (name !== group.name) {
            await Conversation.updateOne({ _id: group._id }, { name });
            await broadcastConversation(group._id);
            await postSystemMessage(group._id, req.user._id, `đã đổi tên nhóm thành “${name}”`);
        }
        res.json({ name });
    },

    /** requireGroup đã kiểm tra thành viên trước khi nhận file. */
    changeAvatar: async (req, res) => {
        if (!req.file) throw new AppError(400, 'VALIDATION', 'Chưa chọn ảnh');
        const group = req.conversation;
        const uploaded = await mediaService.uploadGroupAvatar(req.file, group.avatarPublicId);
        await Conversation.updateOne({ _id: group._id }, uploaded);
        await broadcastConversation(group._id);
        await postSystemMessage(group._id, req.user._id, 'đã đổi ảnh nhóm');
        res.json({ avatar: uploaded.avatar });
    },

    addMembers: async (req, res) => {
        const { members } = req.body;
        const group = await requireMember(req.params.id, req.user._id, 'group');
        await assertFriends(req.user, members);
        const updated = await Conversation.updateOne(
            {
                _id: group._id,
                // Cả hai điều kiện nằm trong lệnh ghi để hai người thêm cùng lúc không vượt giới hạn hay thêm trùng.
                members: { $nin: members },
                [`members.${GROUP_MEMBERS_MAX - members.length}`]: { $exists: false },
            },
            { $push: { members: { $each: members }, unread: { $each: members.map((user) => ({ user, count: 0 })) } } },
        );
        if (!updated.modifiedCount) {
            throw new AppError(409, 'CONFLICT', `Có người đã ở trong nhóm, hoặc nhóm vượt quá ${GROUP_MEMBERS_MAX} người`);
        }
        await announceConversation(group._id, members);
        await broadcastConversation(group._id);
        await postSystemMessage(group._id, req.user._id, `đã thêm ${await namesOf(members)}`);
        res.json({ message: 'Đã thêm thành viên' });
    },

    removeMember: async (req, res) => {
        const { userId } = req.body;
        const group = await requireMember(req.params.id, req.user._id, 'group');
        if (!group.owner?.equals(req.user._id)) throw new AppError(403, 'FORBIDDEN', 'Chỉ chủ nhóm được mời người khác ra');
        if (req.user._id.equals(userId)) throw new AppError(400, 'VALIDATION', 'Hãy dùng chức năng rời nhóm');
        await removeMember(group, userId);
        await broadcastConversation(group._id);
        await postSystemMessage(group._id, req.user._id, `đã mời ${await namesOf([userId])} ra khỏi nhóm`);
        res.json({ message: 'Đã mời ra khỏi nhóm' });
    },

    leave: async (req, res) => {
        const group = await requireMember(req.params.id, req.user._id, 'group');
        const { members } = await removeMember(group, req.user._id);
        if (!members.length) {
            await deleteConversation(group._id);
        } else {
            // Chủ nhóm rời đi thì người vào sớm nhất thay thế.
            await Conversation.updateOne({ _id: group._id, owner: req.user._id }, { owner: members[0] });
            await broadcastConversation(group._id);
            await postSystemMessage(group._id, req.user._id, 'đã rời nhóm');
        }
        res.json({ message: 'Đã rời nhóm' });
    },
};
