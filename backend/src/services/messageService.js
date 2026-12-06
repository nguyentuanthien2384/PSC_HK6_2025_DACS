import db from '../models';
import { Op } from 'sequelize';

const admin = user => user && ['R1', 'R4'].includes(user.roleId);
const canAccessRoom = (room, user) => Boolean(room && user &&
  (admin(user) || [room.userOne, room.userTwo].some(id => String(id) === String(user.id))));
const missing = () => ({ errCode: 1, errMessage: 'Thiếu thông tin bắt buộc.' });
const denied = () => ({ errCode: 403, errMessage: 'Bạn không có quyền truy cập cuộc trò chuyện này.' });
const userAttributes = ['id', 'firstName', 'lastName', 'image', 'roleId'];
const decodeImage = user => {
  if (user?.image) user.image = Buffer.from(user.image).toString('utf8');
  return user;
};
const safeUser = async id => decodeImage(await db.User.findByPk(id, { attributes: userAttributes, raw: true }));
const getRoomForUser = async (roomId, user) => {
  if (!user || !roomId) return null;
  const room = await db.RoomMessage.findByPk(roomId, { raw: true });
  return canAccessRoom(room, user) ? room : null;
};

const createNewRoom = async (data, user) => {
  if (!user) return denied();
  const userId = admin(user) && data.userId1 ? data.userId1 : user.id;
  return db.sequelize.transaction(async transaction => {
    // Two tabs can open support for the same customer at the same time.
    const customer = await db.User.findByPk(userId, { attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE, raw: true });
    if (!customer) return missing();
    let room = await db.RoomMessage.findOne({ where: { userOne: userId }, order: [['id', 'ASC']], transaction, raw: true });
    if (!room) {
      const support = await db.User.findOne({
        where: { id: { [Op.ne]: userId }, roleId: { [Op.in]: ['R1', 'R4'] }, statusId: 'S1' },
        order: [['id', 'ASC']], attributes: ['id'], transaction, raw: true,
      });
      if (!support) return { errCode: 2, errMessage: 'Chưa có nhân viên hỗ trợ đang hoạt động.' };
      room = await db.RoomMessage.create({ userOne: userId, userTwo: support.id }, { transaction });
    }
    return { errCode: 0, data: room, errMessage: 'ok' };
  });
};

const sendMessage = async (data, user) => {
  const text = typeof data.text === 'string' ? data.text.trim() : '';
  if (!data.roomId || !text || text.length > 5000) return missing();
  const room = await getRoomForUser(data.roomId, user);
  if (!room) return denied();
  const message = await db.Message.create({ text, userId: user.id, roomId: room.id, unRead: true });
  return { errCode: 0, errMessage: 'ok', data: message, room };
};

const loadMessage = async (data, user) => {
  const room = await getRoomForUser(data.roomId, user);
  if (!room) return denied();
  const messages = await db.Message.findAll({ where: { roomId: room.id }, order: [['createdAt', 'ASC'], ['id', 'ASC']], raw: true });
  const unread = messages.filter(message => message.unRead && String(message.userId) !== String(user.id));
  if (unread.length) {
    await db.Message.update({ unRead: false }, { where: { id: unread.map(message => message.id), unRead: true } });
    unread.forEach(message => { message.unRead = false; });
  }
  const users = new Map();
  for (const message of messages) {
    if (!users.has(message.userId)) users.set(message.userId, await safeUser(message.userId));
    message.userData = users.get(message.userId);
  }
  return { errCode: 0, data: messages };
};
const decorateRooms = async rooms => {
  for (const room of rooms) {
    room.messageData = await db.Message.findAll({ where: { roomId: room.id }, order: [['createdAt', 'ASC']], raw: true });
    room.userOneData = await safeUser(room.userOne);
    room.userTwoData = await safeUser(room.userTwo);
  }
  return { errCode: 0, data: rooms };
};
// The inbox only needs a preview of each room, including when it polls over HTTP.
const listRooms = async (where, user, preview) => {
  const options = { where, order: [['updatedAt', 'DESC'], ['id', 'DESC']], raw: true };
  if (!preview) return decorateRooms(await db.RoomMessage.findAll(options));
  const rooms = await db.RoomMessage.findAll({
    ...options,
    attributes: { include: [[db.sequelize.literal(
      '(SELECT m.id FROM Messages AS m WHERE m.roomId = RoomMessage.id ORDER BY m.createdAt DESC, m.id DESC LIMIT 1)'
    ), 'latestMessageId']] },
  });
  if (!rooms.length) return { errCode: 0, data: [] };
  const [members, messages, counts] = await Promise.all([
    db.User.findAll({ where: { id: [...new Set(rooms.flatMap(room => [room.userOne, room.userTwo]))] }, attributes: userAttributes, raw: true }),
    db.Message.findAll({ where: { id: rooms.map(room => room.latestMessageId).filter(Boolean) }, attributes: ['id', 'text', 'createdAt'], raw: true }),
    db.Message.findAll({
      where: { roomId: rooms.map(room => room.id), userId: { [Op.ne]: user.id }, unRead: true },
      attributes: ['roomId', [db.sequelize.fn('COUNT', db.sequelize.col('id')), 'count']], group: ['roomId'], raw: true,
    }),
  ]);
  const usersById = new Map(members.map(member => [member.id, decodeImage(member)]));
  const messagesById = new Map(messages.map(message => [message.id, message]));
  const unreadByRoom = new Map(counts.map(row => [row.roomId, Number(row.count)]));
  return { errCode: 0, data: rooms.map(room => ({
    ...room, userOneData: usersById.get(room.userOne), userTwoData: usersById.get(room.userTwo),
    lastMessage: messagesById.get(room.latestMessageId) || null, unreadCount: unreadByRoom.get(room.id) || 0,
  })) };
};
const listRoomOfUser = async (userId, user, preview) => {
  if (!user) return denied();
  const id = admin(user) && userId ? userId : user.id;
  return listRooms({ [Op.or]: [{ userOne: id }, { userTwo: id }] }, user, preview);
};
const listRoomOfAdmin = async (user, preview) => {
  if (!admin(user)) return denied();
  return listRooms({}, user, preview);
};
module.exports = { createNewRoom, sendMessage, loadMessage, listRoomOfUser, listRoomOfAdmin, getRoomForUser, canAccessRoom };
