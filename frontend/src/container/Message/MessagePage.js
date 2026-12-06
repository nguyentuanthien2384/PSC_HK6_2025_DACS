import React, { useEffect, useState } from 'react';
import { getUser } from '../../utils/token';
import ChatWindow from './ChatWindow';
import MessageDisscution from './MessageDisscution';
import useChatRooms from './useChatRooms';
import './MessagePage.scss';

function Inbox({ userId, isAdmin }) {
    const { rooms, error, refreshRooms, markRoomRead } = useChatRooms(userId, isAdmin);
    const [selectedId, selectRoom] = useState(null);
    const selected = rooms.find(room => room.id === selectedId) || (!isAdmin && rooms.length === 1 ? rooms[0] : null);
    const roomId = selected?.id;
    useEffect(() => {
        if (roomId != null) selectRoom(roomId);
    }, [roomId]);

    return (
        <div className="container">
            <div className="ks-page-content">
                {error && <div role="alert">{error} <button type="button" onClick={refreshRooms}>Thử lại</button></div>}
                <div className="ks-page-content-body">
                    <div className="ks-messenger">
                        <MessageDisscution isAdmin={isAdmin} userId={userId} handleClickRoom={selectRoom} data={rooms} selectedId={roomId} />
                        {selected ? (
                            <ChatWindow userId={userId} roomId={selected.id} latestMessageId={selected.lastMessage?.id}
                                member={isAdmin || String(selected.userTwo) === String(userId) ? selected.userOneData : selected.userTwoData}
                                onSent={refreshRooms} onRead={markRoomRead} />
                        ) : (
                            <span className="title">Chưa chọn phòng</span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function MessagePage({ isAdmin = false }) {
    const userId = getUser()?.id;
    return <Inbox key={`${userId}-${isAdmin}`} userId={userId} isAdmin={isAdmin} />;
}
