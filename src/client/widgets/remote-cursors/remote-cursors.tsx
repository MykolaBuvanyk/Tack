"use client";

import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";

function RemoteCursor({ userId }: Readonly<{ userId: string }>) {
  const cursor = useRealtimeStore((state) => state.remoteCursors[userId]);
  const member = useRealtimeStore((state) => state.presence[userId]);

  if (!cursor || !member) {
    return null;
  }

  return (
    <div
      className="remote-cursor"
      style={{
        color: member.color,
        transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 2.8v16.7l4.35-4.18 3.08 6.1 3.11-1.56-3.05-6.02 6.18-.76L4 2.8Z" />
      </svg>
      <span style={{ backgroundColor: member.color }}>{member.name}</span>
    </div>
  );
}

export function RemoteCursors() {
  const presence = useRealtimeStore((state) => state.presence);
  const participantIds = Object.keys(presence);

  return participantIds.map((userId) => (
    <RemoteCursor key={userId} userId={userId} />
  ));
}
