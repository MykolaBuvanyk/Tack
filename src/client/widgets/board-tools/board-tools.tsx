"use client";

import { useRealtimeStore } from "@/client/entities/realtime/model/realtime.store";
import { NOTE_COLORS } from "@/config/constants";

const COLOR_LABELS = {
  yellow: "Жовтий",
  pink: "Рожевий",
  blue: "Синій",
  green: "Зелений",
  purple: "Фіолетовий",
} as const;

export function BoardTools() {
  const selectedTool = useRealtimeStore((state) => state.selectedTool);
  const selectedColor = useRealtimeStore((state) => state.selectedColor);
  const setSelectedTool = useRealtimeStore((state) => state.setSelectedTool);
  const setSelectedColor = useRealtimeStore((state) => state.setSelectedColor);

  return (
    <div className="board-tools" aria-label="Інструменти дошки">
      <div className="board-tools__modes" role="group" aria-label="Інструмент">
        <button
          type="button"
          aria-pressed={selectedTool === "cursor"}
          onClick={() => setSelectedTool("cursor")}
        >
          Курсор
        </button>
        <button
          type="button"
          aria-pressed={selectedTool === "note"}
          onClick={() => setSelectedTool("note")}
        >
          + Стікер
        </button>
      </div>
      <div className="board-tools__colors" role="group" aria-label="Колір стікера">
        {NOTE_COLORS.map((color) => (
          <button
            key={color}
            className={`board-tools__color board-tools__color--${color}`}
            type="button"
            aria-label={COLOR_LABELS[color]}
            aria-pressed={selectedColor === color}
            onClick={() => setSelectedColor(color)}
          />
        ))}
      </div>
    </div>
  );
}
