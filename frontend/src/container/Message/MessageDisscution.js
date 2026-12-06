import React, { useState } from 'react';
import moment from 'moment';

export default function MessageDisscution({ data, selectedId, isAdmin, userId, handleClickRoom }) {
    const [search, setSearch] = useState('');
    const rooms = data.map(room => {
        const member = isAdmin || String(room.userTwo) === String(userId) ? room.userOneData : room.userTwoData;
        const name = [member?.firstName, member?.lastName].filter(Boolean).join(' ') || 'Cuộc trò chuyện';
        return { room, member, name };
    }).filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()))
        .sort((a, b) => b.room.unreadCount - a.room.unreadCount ||
            (b.room.lastMessage?.createdAt || '').localeCompare(a.room.lastMessage?.createdAt || ''));

    return <div className="ks-discussions">
        <div className="ks-search">
            <div className="input-icon icon-right icon icon-lg icon-color-primary">
                <input onChange={e => setSearch(e.target.value)} value={search} type="search" className="form-control" aria-label="Tìm kiếm theo tên" placeholder="Tìm kiếm theo tên" />
            </div>
        </div>
        <div className="ks-body ks-scrollable">
            <ul className="ks-items">
                {rooms.map(({ room, member, name }) => (
                    <li key={room.id} className={room.id === selectedId ? 'ks-item ks-active' : 'ks-item'}>
                        <a href="#box-chat" onClick={event => { event.preventDefault(); handleClickRoom(room.id); }}>
                            <span className="ks-avatar">
                                {member?.image && <img src={member.image} alt="" onError={event => {
                                    event.currentTarget.style.display = 'none';
                                    event.currentTarget.nextElementSibling.style.display = 'inline';
                                }} />}
                                <span style={{ display: member?.image ? 'none' : 'inline' }}>
                                    {name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}
                                </span>
                                {room.unreadCount > 0 && <span className="badge badge-pill badge-danger ks-badge ks-notify">{room.unreadCount}</span>}
                            </span>
                            <div className="ks-body">
                                <div className="ks-name">{name}
                                    <span className="ks-datetime">{room.lastMessage && moment(room.lastMessage.createdAt).fromNow()}</span>
                                </div>
                                <div className="ks-message">{room.lastMessage?.text || 'Chưa có tin nhắn'}</div>
                            </div>
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    </div>;
}
