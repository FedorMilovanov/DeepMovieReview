/**
 * Original SVG diagram for the investigation: «Два счёта одного утра».
 * A ledger of the six NONE-tier records, split by what can testify to each:
 * the frame, the subtitle track, or only the repetition across days.
 *
 * The SVG is decorative-by-semantics: the same data is a real table for
 * assistive technology (rendered visually hidden), so the picture can never
 * become the only place a fact lives.
 */
export function LedgerFigure() {
  const rows = [
    { time: "02:43", beat: "Титр «День 10 909»", seen: true, told: false, repeat: false },
    { time: "02:49", beat: "Формула приветствия", seen: true, told: false, repeat: false },
    { time: "02:50", beat: "Мир по расписанию", seen: false, told: false, repeat: true },
    { time: "03:30", beat: "Прибор «Sirius»", seen: true, told: false, repeat: false },
    { time: "03:50", beat: "«Детали самолёта»", seen: false, told: true, repeat: false },
    { time: "04:50", beat: "Kaiser Chicken", seen: true, told: false, repeat: false },
  ] as const;

  const columns = [
    { key: "seen", label: "Кадр", x: 392 },
    { key: "told", label: "Текст", x: 512 },
    { key: "repeat", label: "Повтор", x: 632 },
  ] as const;

  const rowY = (index: number) => 118 + index * 44;

  return (
    <figure className="invLedgerFigure">
      <figcaption className="invFigureKicker">Кинопротокол утра · авторская схема, не кадр</figcaption>
      <svg viewBox="0 0 720 400" aria-hidden="true" focusable="false" className="invLedgerSvg">
        <defs>
          <linearGradient id="invPaper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#141310" />
            <stop offset="1" stopColor="#0b0b0a" />
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="704" height="384" rx="6" fill="url(#invPaper)" stroke="rgba(242,238,230,0.14)" />
        <path d="M352 8v384" stroke="rgba(242,238,230,0.14)" strokeWidth="1" strokeDasharray="2 5" />
        <text x="26" y="44" fill="#cbc5ba" fontFamily="var(--font-meta)" fontSize="12" letterSpacing="2">ЗАПИСЬ УТРА</text>
        {columns.map((column) => (
          <text key={column.key} x={column.x} y="44" fill="#cbc5ba" fontFamily="var(--font-meta)" fontSize="11" letterSpacing="1.5" textAnchor="middle">
            {column.label.toUpperCase()}
          </text>
        ))}
        <path d="M26 60H694" stroke="rgba(242,238,230,0.3)" strokeWidth="1.2" />

        {rows.map((row, index) => {
          const y = rowY(index);
          const decisive = row.repeat;
          return (
            <g key={row.time + row.beat}>
              {decisive ? (
                <rect x="18" y={y - 24} width="684" height="38" rx="4" fill="rgba(185,146,91,0.09)" stroke="#b9925b" strokeOpacity="0.85" strokeWidth="1.2" />
              ) : null}
              <text x="26" y={y} fill="#8f8a81" fontFamily="var(--font-meta)" fontSize="10">{row.time}</text>
              <text x="86" y={y} fill="#f2eee6" fontFamily="var(--font-body)" fontSize="13">{row.beat}</text>
              {columns.map((column) => (
                <circle
                  key={column.key}
                  cx={column.x}
                  cy={y - 4}
                  r={row[column.key] ? 5 : 3.4}
                  fill={row[column.key] ? (decisive ? "#b9925b" : "#f2eee6") : "none"}
                  stroke={row[column.key] ? "none" : "rgba(242,238,230,0.35)"}
                  strokeWidth="1.2"
                />
              ))}
            </g>
          );
        })}

        <path d="M26 348H694" stroke="rgba(242,238,230,0.14)" />
        <text x="26" y="372" fill="#b0aba2" fontFamily="var(--font-body)" fontSize="11.5">Кадр отвечает сам: четыре записи. Одно объяснение прибывает текстом. Одна запись видна только сравнивая дни.</text>
      </svg>
      <table className="visuallyHidden">
        <caption>Сводка: какие записи подтверждает кадр, какие — субтитры, какие — только повторение</caption>
        <thead>
          <tr><th scope="col">Время</th><th scope="col">Запись</th><th scope="col">Кадр</th><th scope="col">Текст</th><th scope="col">Повтор</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.time + row.beat}>
              <td>{row.time}</td>
              <td>{row.beat}</td>
              <td>{row.seen ? "да" : "нет"}</td>
              <td>{row.told ? "да" : "нет"}</td>
              <td>{row.repeat ? "да" : "нет"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
