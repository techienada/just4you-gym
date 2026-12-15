import { useEffect, useMemo, useState } from "react";
import { EXERCISE_LIBRARY } from "../workoutLibrary";
import ExercisePreview from "./ExercisePreview";

const categories = ["All", ...new Set(EXERCISE_LIBRARY.map((exercise) => exercise.muscle))];
const panel = { background: "#fff", border: "1px solid #ded7c2", borderRadius: 16, padding: 16 };

export default function ExerciseLibrary({ assignedExercises = [], onAdd, compact = false, title = "Exercise library" }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedExercise, setSelectedExercise] = useState(null);
  const library = useMemo(() => {
    const knownNames = new Set(EXERCISE_LIBRARY.map((exercise) => exercise.name.toLowerCase()));
    const custom = assignedExercises.filter((item) => item?.name && !knownNames.has(item.name.toLowerCase())).map((item) => ({
      id: `custom-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: item.name,
      muscle: item.body_part || "Custom",
      equipment: "Ask your trainer",
      movement: item.movement || "general",
      cue: item.cue || "Follow the demonstration slowly and ask your trainer to check your form.",
      custom: true,
    }));
    const all = [...EXERCISE_LIBRARY, ...custom];
    const query = search.trim().toLowerCase();
    return all.filter((exercise) => (category === "All" || exercise.muscle === category) && (!query || `${exercise.name} ${exercise.muscle} ${exercise.equipment}`.toLowerCase().includes(query)));
  }, [assignedExercises, category, search]);

  function getInstructionSteps(exercise) {
    let setup = "Stand in a stable, comfortable position and keep your spine neutral.";
    if (/dumbbell/i.test(exercise.equipment)) setup = "Choose light dumbbells first. Stand or lie in the position shown, brace gently, and keep wrists straight.";
    if (/band/i.test(exercise.equipment)) setup = "Check that the resistance band and anchor are secure. Begin with light tension and keep wrists straight.";
    if (/chair|bench|step/i.test(exercise.equipment)) setup = `Use a stable ${exercise.equipment.toLowerCase()} on a non-slip surface. Set your feet and balance before moving.`;
    if (/mat/i.test(exercise.equipment)) setup = "Use a mat on a flat surface. Set your shoulders and hips comfortably before starting.";
    return [setup, exercise.cue, "Return slowly to the start position and reset before the next repetition. Keep breathing; stop if you feel sharp pain or dizziness, and ask your trainer to check your form."];
  }

  useEffect(() => {
    if (!selectedExercise) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelectedExercise(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedExercise]);

  const videoSearchUrl = selectedExercise
    ? `https://pixabay.com/videos/search/${encodeURIComponent(`${selectedExercise.name} exercise`)}/`
    : "";

  return <section style={panel} aria-label={title}>
    <div style={{ display: "flex", alignItems: "start", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
      <div><h3 style={{ margin: 0, fontSize: 18, color: "#1e1030" }}>🏋️ {title}</h3><p style={{ margin: "4px 0 0", color: "#6d705f", fontSize: 12 }}>{EXERCISE_LIBRARY.length} built-in moves · tap a preview to see details</p></div>
      <label style={{ fontSize: 12, color: "#6d705f", fontWeight: 700 }}>SEARCH EXERCISES<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try squat, shoulders, band…" style={{ display: "block", width: "min(100%, 280px)", marginTop: 5, padding: "10px 12px", borderRadius: 10, border: "1px solid #d8d4bf", font: "inherit" }} /></label>
    </div>
    <div role="group" aria-label="Filter exercises by muscle group" style={{ display: "flex", gap: 7, overflowX: "auto", paddingBottom: 8, marginBottom: 10 }}>
      {categories.map((item) => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)} style={{ flex: "0 0 auto", border: 0, borderRadius: 999, padding: "7px 11px", cursor: "pointer", background: category === item ? "#5a743a" : "#f3f7e9", color: category === item ? "#fff" : "#4c6534", fontWeight: 700, fontSize: 11 }}>{item}</button>)}
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 10, maxHeight: compact ? 400 : 620, overflowY: "auto", padding: 2 }}>
      {library.map((exercise) => <article key={exercise.id} style={{ border: "1px solid #e5e0d0", borderRadius: 13, padding: 10, background: "#fffdf8" }}>
        <button type="button" className="exercise-preview-button" onClick={() => setSelectedExercise(exercise)} aria-label={`Open ${exercise.name} demonstration and instructions`}>
          <ExercisePreview exercise={exercise} compact={compact} />
          <span className="exercise-preview-button__hint">View larger · instructions</span>
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start", marginTop: 7 }}><div><h4 style={{ margin: 0, fontSize: 13, color: "#1e1030" }}>{exercise.name}</h4><p style={{ margin: "3px 0 0", fontSize: 11, color: "#6d705f" }}>{exercise.muscle} · {exercise.equipment}</p></div>{exercise.custom && <span title="New exercise · uses a general motion preview" style={{ fontSize: 9, color: "#5a743a", fontWeight: 800 }}>NEW</span>}</div>
        {compact ? <p style={{ margin: "7px 0", minHeight: 42, color: "#565c4d", fontSize: 11, lineHeight: 1.5 }}>{exercise.cue}</p> : <div style={{ margin: "8px 0", padding: "9px 10px", borderRadius: 10, background: "#f5f7ef" }}><strong style={{ color: "#4c6534", fontSize: 11 }}>How to do it</strong><ol style={{ margin: "5px 0 0", paddingLeft: 18, color: "#565c4d", fontSize: 11, lineHeight: 1.55 }}>{getInstructionSteps(exercise).map((step, index) => <li key={index} style={{ paddingLeft: 2, marginBottom: 4 }}>{step}</li>)}</ol></div>}
        {onAdd && <button type="button" onClick={() => onAdd(exercise)} style={{ width: "100%", border: 0, borderRadius: 9, padding: 8, cursor: "pointer", background: "#e9efdd", color: "#4c6534", fontWeight: 800 }}>Add to workout</button>}
      </article>)}
      {!library.length && <p style={{ color: "#6d705f", fontSize: 13 }}>No exercises found. Try a different search.</p>}
    </div>
    {selectedExercise && <div className="exercise-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedExercise(null); }}>
      <section className="exercise-detail-modal" role="dialog" aria-modal="true" aria-labelledby="exercise-detail-title">
        <button type="button" className="exercise-detail-back" onClick={() => setSelectedExercise(null)}>← Back to exercises</button>
        <div className="exercise-detail-modal__content">
          <div>
            <h3 id="exercise-detail-title">{selectedExercise.name}</h3>
            <p className="exercise-detail-meta">{selectedExercise.muscle} · {selectedExercise.equipment}</p>
            <ExercisePreview exercise={selectedExercise} />
            <a className="exercise-pixabay-link" href={videoSearchUrl} target="_blank" rel="noreferrer">Watch how to do {selectedExercise.name} ↗</a>
            <p className="exercise-pixabay-note">Video search opens in a new tab. Follow the written steps above and use a comfortable range of motion.</p>
          </div>
          <div className="exercise-detail-instructions">
            <h4>How to do it</h4>
            <ol>{getInstructionSteps(selectedExercise).map((step, index) => <li key={index}>{step}</li>)}</ol>
            {onAdd && <button type="button" className="exercise-detail-add" onClick={() => { onAdd(selectedExercise); setSelectedExercise(null); }}>Add to workout</button>}
          </div>
        </div>
      </section>
    </div>}
  </section>;
}
