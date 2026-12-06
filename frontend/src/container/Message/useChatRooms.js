import { useCallback, useEffect, useRef, useState } from 'react';
import socketIOClient from 'socket.io-client';
import { API_BASE_URL } from '../../axios';
import { getToken } from '../../utils/token';
import { createNewRoom, listRoomOfAdmin, listRoomOfUser } from '../../services/userService';

export default function useChatRooms(userId, isAdmin) {
    const [rooms, setRooms] = useState([]);
    const [error, setError] = useState('');
    const refreshRef = useRef(null);
    const refreshRooms = useCallback(() => refreshRef.current?.(), []);

    useEffect(() => {
        if (!userId) return;
        const controller = new AbortController();
        const { signal } = controller;
        let socket, loading = false, queued = false;
        const list = () => isAdmin ? listRoomOfAdmin(signal) : listRoomOfUser(userId, signal);

        async function refresh() {
            if (signal.aborted) return;
            if (loading) { queued = true; return; }
            loading = true;
            try {
                let result = await list();
                if (signal.aborted) return;
                if (!isAdmin && result?.errCode === 0 && !result.data.length) {
                    const created = await createNewRoom({ userId1: userId });
                    if (signal.aborted) return;
                    if (created?.errCode !== 0) throw new Error(created?.errMessage || 'Không thể mở phòng hỗ trợ.');
                    result = await list();
                }
                if (signal.aborted) return;
                if (result?.errCode !== 0) throw new Error(result?.errMessage || 'Không thể tải danh sách trò chuyện.');
                setRooms(result.data);
                setError('');
                if (result.socketAvailable && !socket) {
                    socket = socketIOClient.connect(API_BASE_URL, { auth: { token: getToken() } });
                    socket.on('connect', refresh);
                    socket.on('sendDataServer', refresh);
                }
            } catch (failure) {
                if (!signal.aborted) setError(failure.message || 'Không thể tải danh sách trò chuyện.');
            } finally {
                loading = false;
                if (queued && !signal.aborted) { queued = false; refresh(); }
            }
        }

        refreshRef.current = refresh;
        refresh();
        const whenVisible = () => { if (!document.hidden) refresh(); };
        const interval = setInterval(() => {
            if (!socket?.connected && !loading) whenVisible();
        }, 5000);
        document.addEventListener('visibilitychange', whenVisible);
        return () => {
            controller.abort();
            clearInterval(interval);
            document.removeEventListener('visibilitychange', whenVisible);
            socket?.disconnect();
            refreshRef.current = null;
        };
    }, [userId, isAdmin]);

    const markRoomRead = useCallback((roomId, latestId) => {
        setRooms(current => current.map(room => room.id === roomId && room.lastMessage?.id === latestId && room.unreadCount
            ? { ...room, unreadCount: 0 } : room));
    }, []);
    return { rooms, error, refreshRooms, markRoomRead };
}
