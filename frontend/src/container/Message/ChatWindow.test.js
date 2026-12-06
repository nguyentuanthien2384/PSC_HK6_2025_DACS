import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import socketIOClient from 'socket.io-client';
import { createNewRoom, listRoomOfAdmin, listRoomOfUser, loadMessage, sendMessage } from '../../services/userService';
import MessagePage from './MessagePage';
import AdminMessage from '../System/Message/Message';
import ChatWindow from './ChatWindow';

jest.mock('socket.io-client', () => ({ connect: jest.fn() }));
jest.mock('../../services/userService', () => ({
    createNewRoom: jest.fn(), listRoomOfAdmin: jest.fn(), listRoomOfUser: jest.fn(),
    loadMessage: jest.fn(), sendMessage: jest.fn(),
}));
jest.mock('../../axios', () => ({ API_BASE_URL: 'http://localhost:6969' }));
jest.mock('../../utils/token', () => ({ getToken: () => 'token', getUser: () => ({ id: 4 }) }));

const ok = data => ({ errCode: 0, data });
const sender = { id: 4, firstName: 'An', lastName: 'Nguyễn' };
const message = (id, text) => ({ id, text, createdAt: '2026-10-13T00:00:00Z', userData: sender });
const room = (id, lastMessage = null) => ({
    id, unreadCount: 0, lastMessage, userOneData: sender, userTwoData: { firstName: 'Hỗ trợ', lastName: String(id) },
});
const deferred = () => {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
};
const flush = async () => { await act(async () => {}); };
beforeEach(() => {
    jest.resetAllMocks();
    loadMessage.mockResolvedValue(ok([message(1, 'Tin ban đầu')]));
    sendMessage.mockResolvedValue(ok({}));
});
afterEach(() => jest.useRealTimers());

test('the customer can start a room, send and receive replies on an HTTP-only deployment', async () => {
    jest.useFakeTimers();
    let latest = message(1, 'Tin ban đầu');
    createNewRoom.mockResolvedValue(ok({ id: 1 }));
    listRoomOfUser.mockResolvedValueOnce(ok([])).mockImplementation(async () => ok([room(1, latest)]));
    loadMessage.mockImplementation(async () => ok([latest]));
    sendMessage.mockImplementation(async ({ text }) => {
        latest = message(2, text);
        return ok(latest);
    });

    const { unmount } = render(<MessagePage />);
    await flush();
    expect(createNewRoom).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('Nội dung tin nhắn'), { target: { value: ' Xin chào ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    await flush();
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith({ roomId: 1, text: 'Xin chào' });
    expect(screen.getByLabelText('Nội dung tin nhắn')).toHaveValue('');
    expect(within(document.getElementById('box-chat')).getByText('Xin chào')).toBeInTheDocument();
    latest = message(3, 'Shop đã trả lời');
    await act(async () => jest.advanceTimersByTime(5000));
    expect(within(document.getElementById('box-chat')).getByText('Shop đã trả lời')).toBeInTheDocument();
    expect(socketIOClient.connect).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const calls = listRoomOfUser.mock.calls.length;
    unmount();
    await act(async () => jest.advanceTimersByTime(10000));
    expect(listRoomOfUser).toHaveBeenCalledTimes(calls);
});

test('the admin uses one socket, polls during a disconnect and catches up on reconnect', async () => {
    jest.useFakeTimers();
    const handlers = {};
    const socket = { connected: false, on: (event, fn) => { handlers[event] = fn; }, disconnect: jest.fn() };
    socketIOClient.connect.mockReturnValue(socket);
    const rooms = [room(1, message(1, 'Phòng một')), room(2, message(2, 'Phòng hai'))];
    listRoomOfAdmin.mockImplementation(async () => ({ ...ok([...rooms]), socketAvailable: true }));
    loadMessage.mockImplementation(async id => ok([rooms.find(item => item.id === id).lastMessage]));
    const { unmount } = render(<AdminMessage />);
    await flush();
    fireEvent.click(screen.getByText('Phòng một'));
    await flush();
    socket.connected = true;
    await act(async () => handlers.connect());
    const reads = loadMessage.mock.calls.length;
    rooms[1] = room(2, message(3, 'Tin phòng khác'));
    await act(async () => handlers.sendDataServer({ roomId: 2 }));
    expect(loadMessage).toHaveBeenCalledTimes(reads);
    let calls = listRoomOfAdmin.mock.calls.length;
    await act(async () => jest.advanceTimersByTime(5000));
    expect(listRoomOfAdmin).toHaveBeenCalledTimes(calls);
    socket.connected = false;
    rooms[0] = room(1, message(4, 'Nhận qua HTTP'));
    await act(async () => jest.advanceTimersByTime(5000));
    expect(within(document.getElementById('box-chat')).getByText('Nhận qua HTTP')).toBeInTheDocument();
    socket.connected = true;
    rooms[0] = room(1, message(5, 'Sau kết nối lại'));
    await act(async () => handlers.connect());
    expect(within(document.getElementById('box-chat')).getByText('Sau kết nối lại')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Tin phòng khác'));
    await flush();
    expect(socketIOClient.connect).toHaveBeenCalledTimes(1);
    expect(createNewRoom).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    unmount();
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
});

test('newer history wins when reads overlap or the user switches rooms', async () => {
    const oldRoom = deferred(), staleRead = deferred();
    loadMessage.mockReturnValueOnce(oldRoom.promise).mockReturnValueOnce(staleRead.promise)
        .mockResolvedValueOnce(ok([message(3, 'Tin mới nhất')]));
    const { rerender } = render(<ChatWindow roomId={1} userId={4} />);
    rerender(<ChatWindow roomId={2} userId={4} />);
    rerender(<ChatWindow roomId={2} userId={4} latestMessageId={3} />);
    await screen.findByText('Tin mới nhất');
    await act(async () => { oldRoom.resolve(ok([message(1, 'Phòng cũ')])); staleRead.resolve(ok([message(2, 'Tin cũ')])); });
    expect(screen.getByText('Tin mới nhất')).toBeInTheDocument();
    expect(screen.queryByText('Phòng cũ')).not.toBeInTheDocument();
    expect(screen.queryByText('Tin cũ')).not.toBeInTheDocument();
});

test('failure preserves the draft, and a late send result cannot clear another room', async () => {
    const pending = deferred();
    sendMessage.mockRejectedValueOnce(new Error('Gửi thất bại')).mockReturnValueOnce(pending.promise);
    const { rerender } = render(<ChatWindow roomId={1} userId={4} />);
    await screen.findByText('Tin ban đầu');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Thử gửi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('textbox')).toHaveValue('Thử gửi');
    fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(screen.getByRole('button', { name: 'Đang gửi…' })).toBeDisabled();
    rerender(<ChatWindow roomId={2} userId={4} />);
    await screen.findByText('Tin ban đầu');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Nội dung phòng mới' } });
    const reads = loadMessage.mock.calls.length;
    await act(async () => pending.resolve(ok({})));
    expect(screen.getByRole('textbox')).toHaveValue('Nội dung phòng mới');
    expect(loadMessage).toHaveBeenCalledTimes(reads);
});
