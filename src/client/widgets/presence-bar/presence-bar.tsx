"use client";

import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";

export function PresenceBar() {
  const presence = useRealtimeStore((state) => state.presence);
  const members = Object.values(presence);

  return (
    <div className="presence-bar" aria-label="Учасники онлайн">
      <div className="presence-bar__avatars">
        {members.map((member) => (
          <span
            key={member.userId}
            className="presence-avatar"
            style={{ backgroundColor: member.color }}
            title={member.name}
          >
            {member.name.slice(0, 1).toUpperCase()}
          </span>
        ))}
      </div>
      <span className="presence-bar__count">
        Онлайн: {members.length}
      </span>
    </div>
  );
}
