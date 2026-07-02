import React, { useState } from "react";
import { Pause, Play, Square, TimerReset } from "lucide-react";
import { formatDuration, parseMoney } from "../lib/formatters";

export const emptyTimerDraft = {
  conceptId: "",
  notes: "",
  billable: true,
  rateOverride: "",
};

function TimerCard({
  project,
  concepts,
  activeTimer,
  elapsedSeconds,
  onStart,
  onPause,
  onResume,
  onFinish,
  onDiscard,
  onUpdateTimer,
}) {
  const [draft, setDraft] = useState(emptyTimerDraft);

  const isLive = Boolean(activeTimer);
  const current = isLive
    ? {
        conceptId: activeTimer.conceptId || "",
        notes: activeTimer.notes || "",
        billable: activeTimer.billable !== false,
        rateOverride: activeTimer.rateOverride || "",
      }
    : draft;

  const selectedConcept = concepts.find((concept) => concept.id === current.conceptId);
  const selectedActivityName = selectedConcept?.name || "General del asunto";

  function setField(field, value) {
    if (isLive) {
      onUpdateTimer(activeTimer.id, field, field === "rateOverride" ? parseMoney(value) : value);
    } else {
      setDraft((prev) => ({ ...prev, [field]: value }));
    }
  }

  function handleStart() {
    onStart(draft);
  }

  function handleFinish() {
    onFinish(activeTimer.id);
    setDraft(emptyTimerDraft);
  }

  return (
    <div className="timer-card">
      <div className="timer-card-head">
        <span>Cronómetro</span>
        <strong className={activeTimer?.running ? "live" : ""}>
          {activeTimer ? (activeTimer.running ? "Corriendo" : "En pausa") : "Listo"}
        </strong>
      </div>

      <div className="timer-display" aria-label="Cronómetro activo">
        {isLive ? formatDuration(elapsedSeconds) : "00:00:00"}
      </div>

      <div className="timer-controls">
        {!activeTimer ? (
          <button type="button" className="control-button start" onClick={handleStart}>
            <Play size={18} />
            Iniciar
          </button>
        ) : (
          <>
            {activeTimer.running ? (
              <button type="button" className="control-button" onClick={() => onPause(activeTimer.id)}>
                <Pause size={18} />
                Pausa
              </button>
            ) : (
              <button type="button" className="control-button start" onClick={() => onResume(activeTimer.id)}>
                <Play size={18} />
                Continuar
              </button>
            )}
            <button type="button" className="control-button finish" onClick={handleFinish}>
              <Square size={18} />
              Finalizar
            </button>
            <button type="button" className="icon-button" title="Descartar cronómetro" onClick={() => onDiscard(activeTimer.id)}>
              <TimerReset size={18} />
            </button>
          </>
        )}
      </div>

      <div className="timer-start-fields">
        <label className="timer-wide">
          Actividad
          <select value={current.conceptId} onChange={(event) => setField("conceptId", event.target.value)}>
            <option value="">General del asunto</option>
            {concepts.map((concept) => (
              <option key={concept.id} value={concept.id}>
                {concept.name}
              </option>
            ))}
          </select>
        </label>

        {concepts.length > 0 && (
          <div className="concept-chip-list">
            <button
              type="button"
              className={current.conceptId === "" ? "concept-chip selected" : "concept-chip"}
              onClick={() => setField("conceptId", "")}
            >
              General del asunto
            </button>
            {concepts.map((concept) => (
              <button
                type="button"
                key={concept.id}
                className={current.conceptId === concept.id ? "concept-chip selected" : "concept-chip"}
                title={concept.description || concept.name}
                onClick={() => setField("conceptId", concept.id)}
              >
                {concept.name}
              </button>
            ))}
          </div>
        )}

        <label className="timer-wide">
          Descripción del trabajo — {selectedActivityName}
          <textarea
            value={current.notes}
            onChange={(event) => setField("notes", event.target.value)}
            rows={2}
            placeholder={`Ej. traslado, revisión de expediente… (se registra junto con "${selectedActivityName}")`}
          />
        </label>

        <label>
          Tarifa
          <input
            value={current.rateOverride || ""}
            onChange={(event) => setField("rateOverride", event.target.value)}
            placeholder={String(project.hourlyRate)}
            inputMode="decimal"
          />
        </label>
        <label className="check-field timer-check">
          <input
            type="checkbox"
            checked={current.billable}
            onChange={(event) => setField("billable", event.target.checked)}
          />
          Facturable
        </label>
      </div>
    </div>
  );
}

export default TimerCard;
