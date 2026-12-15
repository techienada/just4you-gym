import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";
import { EXERCISE_LIBRARY, MOVEMENT_OPTIONS, WORKOUT_SUGGESTIONS, findExercise, getMovementForExercise } from "../workoutLibrary";
import ExerciseLibrary from "./ExerciseLibrary";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PARTS = ["Legs", "Chest", "Back", "Glutes", "Shoulders", "Arms", "Core", "Custom workouts"];
const MEALS = ["Breakfast", "Lunch", "Snack", "Dinner"];
const card = { background: "#fff", border: "1px solid #d8d4bf", borderRadius: 16, padding: 20, marginBottom: 14, boxShadow: "0 2px 12px rgba(93,112,68,0.08)" };
const input = { width: "100%", padding: "11px 14px", borderRadius: 10, border: "2px solid #d8d4bf", background: "#fff", color: "#1e1030", fontSize: 14, boxSizing: "border-box", marginBottom: 12, fontFamily: "inherit" };
const button = { padding: "10px 16px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#9cb804,#5a743a)", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 13 };

function parseBulkExerciseLines(lines = "") {
  return lines.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const [name, ...setsParts] = line.split("|");
    return { name: name.trim(), sets: setsParts.join("|").trim() || "3x10" };
  }).filter((item) => item.name);
}

export default function OwnerFeatures({ view, gymId, setGymId, user, onRefresh }) {
  const [gyms, setGyms] = useState([]);
  const [error, setError] = useState("");
  const [members, setMembers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [diets, setDiets] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [day, setDay] = useState("Monday");
  const [dietDay, setDietDay] = useState("Monday");
  const [part, setPart] = useState("Legs");
  const [exercise, setExercise] = useState("");
  const [exerciseMovement, setExerciseMovement] = useState("general");
  const [setsReps, setSetsReps] = useState("3x10");
  const [selectedSuggestion, setSelectedSuggestion] = useState(WORKOUT_SUGGESTIONS[0].id);
  const [memberId, setMemberId] = useState("");
  const [goal, setGoal] = useState("Weight loss");
  const [meals, setMeals] = useState(() => Object.fromEntries(MEALS.map((name) => [name, ""])));
  const [trainerForm, setTrainerForm] = useState({ full_name: "", username: "", password: "" });
  const [showTrainerPassword, setShowTrainerPassword] = useState(false);
  const [trainerPasswordDrafts, setTrainerPasswordDrafts] = useState({});
  const [showTrainerPasswordDrafts, setShowTrainerPasswordDrafts] = useState({});
  const [changingTrainerPassword, setChangingTrainerPassword] = useState("");
  const [savingTrainer, setSavingTrainer] = useState(false);
  const [trainerNameDrafts, setTrainerNameDrafts] = useState({});
  const [assignmentMemberId, setAssignmentMemberId] = useState("");
  const [assignmentTrainerId, setAssignmentTrainerId] = useState("");
  const [message, setMessage] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);
  const [savingDiet, setSavingDiet] = useState(false);
  const [workoutMode, setWorkoutMode] = useState("individual");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberTrainerFilter, setMemberTrainerFilter] = useState("all");
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [bulkDayPlans, setBulkDayPlans] = useState(() => Object.fromEntries(DAYS.map((workoutDay, index) => [workoutDay, { enabled: index === 0, bodyPart: "Legs", exerciseLines: "" }])));
  const [bulkDayModes, setBulkDayModes] = useState(() => Object.fromEntries(DAYS.map((workoutDay) => [workoutDay, "type"])));
  const [copyWorkoutDays, setCopyWorkoutDays] = useState([]);
  const [copyDietDays, setCopyDietDays] = useState([]);

  const loadGyms = useCallback(async () => {
    const { data, error: queryError } = await supabase.from("gyms").select("id,name").order("name");
    if (queryError) { setError("Could not load the Just4You workspace. Check that the combined setup SQL has completed."); return; }
    setError("");
    setGyms(data || []);
    if (!gymId && data?.length) setGymId(data[0].id);
  }, [gymId, setGymId]);

  const loadData = useCallback(async () => {
    if (!gymId) return;
    const [memberResult, workoutResult, dietResult, trainerResult] = await Promise.all([
      supabase.from("members").select("id,full_name,role,gym_id").eq("gym_id", gymId).order("full_name"),
      supabase.from("member_workout_plans").select("*").eq("gym_id", gymId).order("day_of_week"),
      supabase.from("member_diet_plans").select("*, members(id,full_name,gym_id)").order("updated_at", { ascending: false }),
      supabase.from("members").select("id,full_name,username,gym_id,role").eq("role", "trainer").eq("gym_id", gymId).order("full_name"),
    ]);
    setMembers((memberResult.data || []).filter((row) => row.role !== "trainer" && row.role !== "owner"));
    setPlans(workoutResult.data || []);
    setDiets((dietResult.data || []).filter((row) => row.members?.gym_id === gymId));
    setTrainers(trainerResult.data || []);
    const gymMembers = (memberResult.data || []).filter((row) => row.role !== "trainer" && row.role !== "owner");
    const firstMember = gymMembers[0]?.id || "";
    setMemberId((current) => gymMembers.some((row) => row.id === current) ? current : firstMember);
    setAssignmentMemberId((current) => gymMembers.some((row) => row.id === current) ? current : firstMember);
    setAssignmentTrainerId((current) => (trainerResult.data || []).some((row) => row.id === current) ? current : (trainerResult.data?.[0]?.id || ""));
    const failures = [memberResult.error, workoutResult.error, dietResult.error, trainerResult.error].filter(Boolean);
    if (failures.length) setError(`Could not load owner tools: ${failures[0].message}`);
    else setError("");
  }, [gymId]);

  useEffect(() => { loadGyms(); }, [loadGyms]);
  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    const current = diets.find((diet) => diet.member_id === memberId && diet.day_of_week === dietDay);
    setGoal(current?.goal || "Weight loss");
    const nextMeals = Object.fromEntries(MEALS.map((name) => [name, current?.meals?.find((meal) => meal.name === name)?.description || ""]));
    setMeals(nextMeals);
  }, [memberId, dietDay, diets]);

  async function saveWorkout() {
    if (savingPlan) return;
    if (!memberId) { setMessage("Choose a member before making a workout plan."); return; }
    if (!exercise.trim()) { setMessage("Enter an exercise name before saving."); return; }
    const current = plans.find((plan) => plan.member_id === memberId && plan.day_of_week === day);
    const nextExercises = [...(current?.exercises || [])];
    const name = exercise.trim();
    const libraryExercise = findExercise(name);
    if (name && !nextExercises.some((item) => item.name.toLowerCase() === name.toLowerCase())) nextExercises.push({ name, body_part: libraryExercise?.muscle || part, sets: setsReps.trim() || "3x10", movement: libraryExercise?.movement || (exerciseMovement !== "general" ? exerciseMovement : getMovementForExercise(name)), cue: libraryExercise?.cue || "Follow the demonstration slowly and ask your trainer to check your form." });
    const payload = { gym_id: gymId, member_id: memberId, day_of_week: day, body_part: part, exercises: nextExercises, updated_at: new Date().toISOString() };
    setSavingPlan(true);
    try {
      const { error: saveError } = await supabase.from("member_workout_plans").upsert(payload, { onConflict: "member_id,day_of_week" });
      if (saveError) { setMessage(`error:${saveError.message}`); return; }
      setExercise(""); setMessage(`Saved ${day}'s workout for ${selectedMember?.full_name || "this member"}.`); await loadData();
    } finally { setSavingPlan(false); }
  }

  async function addLibraryExercise(libraryExercise) {
    if (!memberId) { setMessage("Choose a member before adding an exercise."); return; }
    const current = plans.find((plan) => plan.member_id === memberId && plan.day_of_week === day);
    const nextExercises = [...(current?.exercises || [])];
    if (nextExercises.some((item) => item.name.toLowerCase() === libraryExercise.name.toLowerCase())) { setMessage(`${libraryExercise.name} is already on ${day}'s workout.`); return; }
    nextExercises.push({ name: libraryExercise.name, body_part: libraryExercise.muscle, sets: setsReps.trim() || "3x10", movement: libraryExercise.movement, cue: libraryExercise.cue });
    const { error: saveError } = await supabase.from("member_workout_plans").upsert({ gym_id: gymId, member_id: memberId, day_of_week: day, body_part: libraryExercise.muscle, exercises: nextExercises, updated_at: new Date().toISOString() }, { onConflict: "member_id,day_of_week" });
    if (saveError) { setMessage(`error:${saveError.message}`); return; }
    setMessage(`Added ${libraryExercise.name} to ${day}'s workout.`);
    await loadData();
  }

  async function applyWorkoutSuggestion() {
    if (!memberId) { setMessage("Choose a member before applying a suggested workout."); return; }
    const suggestion = WORKOUT_SUGGESTIONS.find((item) => item.id === selectedSuggestion);
    if (!suggestion) return;
    const existing = suggestion.days.filter((workoutDay) => plans.some((plan) => plan.member_id === memberId && plan.day_of_week === workoutDay && plan.exercises?.length));
    if (existing.length && !window.confirm(`Replace the existing plan for ${existing.join(", ")}?`)) return;
    const rows = suggestion.days.map((workoutDay) => ({
      gym_id: gymId,
      member_id: memberId,
      day_of_week: workoutDay,
      body_part: suggestion.name,
      exercises: suggestion.items.map(([exerciseId, sets]) => {
        const item = EXERCISE_LIBRARY.find((exerciseItem) => exerciseItem.id === exerciseId);
        return { name: item.name, body_part: item.muscle, sets, movement: item.movement, cue: item.cue };
      }),
      updated_at: new Date().toISOString(),
    }));
    const { error: saveError } = await supabase.from("member_workout_plans").upsert(rows, { onConflict: "member_id,day_of_week" });
    if (saveError) { setMessage(`error:${saveError.message}`); return; }
    setMessage(`Applied “${suggestion.name}” to ${suggestion.days.join(", ")}. You can edit each day below.`);
    setDay(suggestion.days[0]);
    await loadData();
  }

  async function saveBulkWorkout() {
    if (savingPlan) return;
    const targets = members.filter((member) => selectedMemberIds.includes(member.id));
    if (!targets.length) { setMessage("Select at least one member to receive this workout."); return; }
    const scheduledDays = DAYS.filter((workoutDay) => bulkDayPlans[workoutDay]?.enabled);
    if (!scheduledDays.length) { setMessage("Choose at least one workout day."); return; }
    const dayWorkouts = scheduledDays.map((workoutDay) => {
      const dayPlan = bulkDayPlans[workoutDay];
      const exercises = dayPlan.exerciseLines.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
        const [name, ...setsParts] = line.split("|");
        const cleanName = name.trim();
        const libraryExercise = findExercise(cleanName);
        return { name: cleanName, body_part: libraryExercise?.muscle || dayPlan.bodyPart, sets: setsParts.join("|").trim() || "3x10", movement: libraryExercise?.movement || getMovementForExercise(cleanName), cue: libraryExercise?.cue || "Follow the demonstration slowly and ask your trainer to check your form." };
      }).filter((item) => item.name);
      return { day: workoutDay, bodyPart: dayPlan.bodyPart, exercises };
    });
    const emptyDay = dayWorkouts.find((item) => !item.exercises.length);
    if (emptyDay) { setMessage(`Add at least one exercise for ${emptyDay.day}, or remove that day from the schedule.`); return; }
    const existingCount = targets.reduce((count, member) => count + dayWorkouts.filter((item) => plans.some((plan) => plan.member_id === member.id && plan.day_of_week === item.day && plan.exercises?.length)).length, 0);
    if (existingCount && !window.confirm(`This will replace workouts on ${existingCount} existing member-day plan${existingCount === 1 ? "" : "s"}. Continue?`)) return;
    setSavingPlan(true);
    try {
      const rows = targets.flatMap((member) => dayWorkouts.map((item) => ({ gym_id: gymId, member_id: member.id, day_of_week: item.day, body_part: item.bodyPart, exercises: item.exercises, updated_at: new Date().toISOString() })));
      for (let offset = 0; offset < rows.length; offset += 500) {
        const { error: saveError } = await supabase.from("member_workout_plans").upsert(rows.slice(offset, offset + 500), { onConflict: "member_id,day_of_week" });
        if (saveError) { setMessage(`error:${saveError.message}`); return; }
      }
      setBulkDayPlans((current) => Object.fromEntries(DAYS.map((workoutDay) => [workoutDay, { ...current[workoutDay], exerciseLines: "" }])));
      setMessage(`Weekly schedule saved: ${dayWorkouts.length} different day plan${dayWorkouts.length === 1 ? "" : "s"} for ${targets.length} member${targets.length === 1 ? "" : "s"}.`);
      await loadData();
    } catch (saveError) {
      setMessage(`error:${saveError.message || "Could not save this workout."}`);
    } finally {
      setSavingPlan(false);
    }
  }

  function toggleBulkDay(workoutDay) {
    setBulkDayPlans((current) => ({ ...current, [workoutDay]: { ...current[workoutDay], enabled: !current[workoutDay].enabled } }));
  }

  function addBulkExercise(workoutDay, libraryExercise) {
    setBulkDayPlans((current) => {
      const existing = parseBulkExerciseLines(current[workoutDay].exerciseLines);
      if (existing.some((item) => item.name.toLowerCase() === libraryExercise.name.toLowerCase())) return current;
      const line = `${libraryExercise.name} | 3x10`;
      return { ...current, [workoutDay]: { ...current[workoutDay], exerciseLines: [...existing.map((item) => `${item.name} | ${item.sets}`), line].join("\n") } };
    });
  }

  function updateBulkExerciseSets(workoutDay, exerciseName, sets) {
    setBulkDayPlans((current) => {
      const lines = parseBulkExerciseLines(current[workoutDay].exerciseLines).map((item) => `${item.name} | ${item.name === exerciseName ? sets : item.sets}`);
      return { ...current, [workoutDay]: { ...current[workoutDay], exerciseLines: lines.join("\n") } };
    });
  }

  function removeBulkExercise(workoutDay, exerciseName) {
    setBulkDayPlans((current) => {
      const lines = parseBulkExerciseLines(current[workoutDay].exerciseLines).filter((item) => item.name !== exerciseName).map((item) => `${item.name} | ${item.sets}`);
      return { ...current, [workoutDay]: { ...current[workoutDay], exerciseLines: lines.join("\n") } };
    });
  }

  async function copyWorkoutToDays() {
    const source = plans.find((plan) => plan.member_id === memberId && plan.day_of_week === day);
    if (!source?.exercises?.length) { setMessage(`Add exercises to ${day} before copying it.`); return; }
    if (!copyWorkoutDays.length) { setMessage("Choose at least one day to copy this workout to."); return; }
    const targets = copyWorkoutDays.filter((targetDay) => targetDay !== day);
    const existingTargets = targets.filter((targetDay) => plans.some((plan) => plan.member_id === memberId && plan.day_of_week === targetDay && plan.exercises?.length));
    if (existingTargets.length && !window.confirm(`Replace the existing workout on ${existingTargets.join(", ")}?`)) return;
    setSavingPlan(true);
    try {
      const rows = targets.map((targetDay) => ({ gym_id: gymId, member_id: memberId, day_of_week: targetDay, body_part: source.body_part, exercises: source.exercises, updated_at: new Date().toISOString() }));
      if (!rows.length) { setMessage("Choose a different day to copy this workout to."); return; }
      const { error: saveError } = await supabase.from("member_workout_plans").upsert(rows, { onConflict: "member_id,day_of_week" });
      if (saveError) { setMessage(`error:${saveError.message}`); return; }
      setCopyWorkoutDays([]);
      setMessage(`Copied ${day}'s workout to ${targets.join(", ")}.`);
      await loadData();
    } catch (saveError) {
      setMessage(`error:${saveError.message || "Could not copy this workout."}`);
    } finally { setSavingPlan(false); }
  }

  async function removeExercise(name) {
    const current = plans.find((plan) => plan.member_id === memberId && plan.day_of_week === day);
    if (!current) return;
    const { error: saveError } = await supabase.from("member_workout_plans").update({ exercises: (current.exercises || []).filter((item) => item.name !== name), updated_at: new Date().toISOString() }).eq("id", current.id);
    if (saveError) { setMessage(`error:${saveError.message}`); return; }
    setMessage("Exercise removed."); loadData();
  }

  async function saveDiet() {
    if (savingDiet) return;
    const selectedMeals = Object.entries(meals).filter(([, value]) => value.trim()).map(([name, value]) => ({ name, description: value.trim() }));
    if (!memberId || !selectedMeals.length) { setMessage("Enter at least one meal and choose a member."); return; }
    setSavingDiet(true);
    try {
      const { error: saveError } = await supabase.from("member_diet_plans").upsert({ member_id: memberId, gym_id: gymId, day_of_week: dietDay, goal, meals: selectedMeals, updated_at: new Date().toISOString() }, { onConflict: "member_id,day_of_week" });
      if (saveError) { setMessage(`error:${saveError.message}`); return; }
      setMessage(`Saved ${dietDay}'s food plan for ${selectedMember?.full_name || "this member"}.`); await loadData();
    } finally { setSavingDiet(false); }
  }

  async function copyDietToDays() {
    if (!selectedDiet?.meals?.length) { setMessage(`Save at least one meal for ${dietDay} before copying it.`); return; }
    const targets = copyDietDays.filter((targetDay) => targetDay !== dietDay);
    if (!targets.length) { setMessage("Choose at least one different day to copy this food plan to."); return; }
    const existingTargets = targets.filter((targetDay) => diets.some((diet) => diet.member_id === memberId && diet.day_of_week === targetDay && diet.meals?.length));
    if (existingTargets.length && !window.confirm(`Replace the existing food plan on ${existingTargets.join(", ")}?`)) return;
    setSavingDiet(true);
    try {
      const rows = targets.map((targetDay) => ({ member_id: memberId, gym_id: gymId, day_of_week: targetDay, goal: selectedDiet.goal || goal, meals: selectedDiet.meals, updated_at: new Date().toISOString() }));
      const { error: saveError } = await supabase.from("member_diet_plans").upsert(rows, { onConflict: "member_id,day_of_week" });
      if (saveError) { setMessage(`error:${saveError.message}`); return; }
      setCopyDietDays([]);
      setMessage(`Copied ${dietDay}'s food plan to ${targets.join(", ")}.`);
      await loadData();
    } catch (saveError) {
      setMessage(`error:${saveError.message || "Could not copy this food plan."}`);
    } finally { setSavingDiet(false); }
  }

  async function addTrainer() {
    if (savingTrainer) return;
    if (!trainerForm.username.trim() || !trainerForm.password) { setMessage("Enter a trainer username and password."); return; }
    if (trainerForm.password.length < 8) { setMessage("Use a trainer password with at least 8 characters."); return; }
    setSavingTrainer(true);
    try {
      const { error: saveError } = await supabase.functions.invoke("create-account", { body: { full_name: trainerForm.full_name.trim(), username: trainerForm.username.trim(), password: trainerForm.password, role: "trainer" } });
      if (saveError) {
        const unavailable = /failed to send a request|fetch|network|404|not found/i.test(saveError.message || "");
        setMessage(`error:${unavailable ? "Trainer account service is not deployed or reachable in Supabase. Deploy the create-account Edge Function, then try again." : saveError.message}`);
        return;
      }
      setTrainerForm({ full_name: "", username: "", password: "" });
      setMessage("Trainer account added.");
      await loadData();
      onRefresh?.();
    } catch (saveError) {
      setMessage(`error:${saveError.message || "Could not create the trainer account."}`);
    } finally {
      setSavingTrainer(false);
    }
  }

  async function saveTrainerName(trainer) {
    const fullName = (trainerNameDrafts[trainer.id] ?? trainer.full_name ?? "").trim();
    if (!fullName) { setMessage("Enter the trainer’s name first."); return; }
    const { error: trainerError } = await supabase.from("members").update({ full_name: fullName }).eq("id", trainer.id).eq("role", "trainer");
    if (trainerError) { setMessage(`error:${trainerError.message}`); return; }
    const { error: attributionError } = await supabase.from("members").update({ added_by_name: fullName }).eq("added_by_user_id", trainer.id);
    if (attributionError) { setMessage(`error:${attributionError.message}`); return; }
    setMessage("Trainer name saved.");
    loadData();
    onRefresh?.();
  }

  async function changeTrainerPassword(trainer) {
    const password = trainerPasswordDrafts[trainer.id] || "";
    if (password.length < 8) { setMessage("Use a new trainer password with at least 8 characters."); return; }
    setChangingTrainerPassword(trainer.id);
    try {
      const { error: changeError } = await supabase.functions.invoke("reset-member-password", { body: { member_id: trainer.id, password } });
      if (changeError) {
        const unavailable = /failed to send a request|fetch|network|404|not found/i.test(changeError.message || "");
        setMessage(`error:${unavailable ? "Password service is not deployed or reachable in Supabase. Deploy the reset-member-password Edge Function, then try again." : changeError.message || "Could not change this trainer password."}`);
        return;
      }
      setTrainerPasswordDrafts((current) => ({ ...current, [trainer.id]: "" }));
      setMessage(`Password changed for ${trainer.full_name || trainer.username}.`);
    } catch (changeError) {
      setMessage(`error:${changeError.message || "Could not change this trainer password."}`);
    } finally {
      setChangingTrainerPassword("");
    }
  }

  async function assignMemberToTrainer() {
    const member = members.find((row) => row.id === assignmentMemberId);
    const trainer = trainers.find((row) => row.id === assignmentTrainerId);
    if (!member || !trainer) { setMessage("Choose both a member and a trainer."); return; }
    const { error: assignError } = await supabase.from("members").update({ added_by_user_id: trainer.id, added_by: trainer.id, added_by_name: trainer.full_name, added_by_role: "trainer" }).eq("id", member.id);
    if (assignError) { setMessage(`error:${assignError.message}`); return; }
    setMessage(`${member.full_name} is now assigned to ${trainer.full_name}.`);
    onRefresh?.();
  }

  const selectedPlan = plans.find((plan) => plan.member_id === memberId && plan.day_of_week === day);
  const selectedMember = members.find((member) => member.id === memberId);
  const selectedDiet = diets.find((diet) => diet.member_id === memberId && diet.day_of_week === dietDay);
  const trainerNames = [...new Set(members.map((member) => member.added_by_name).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filteredBulkMembers = members.filter((member) => {
    const matchesSearch = `${member.full_name || ""} ${member.username || ""}`.toLowerCase().includes(memberSearch.trim().toLowerCase());
    const matchesTrainer = memberTrainerFilter === "all" || member.added_by_name === memberTrainerFilter;
    return matchesSearch && matchesTrainer;
  });
  const allVisibleSelected = filteredBulkMembers.length > 0 && filteredBulkMembers.every((member) => selectedMemberIds.includes(member.id));

  return <div>
    <div style={{ ...card }}><h2 style={{ margin: "0 0 4px", fontSize: 20, color: "#1e1030" }}>{view === "workouts" ? "Personalized workout plans" : view === "diets" ? "Weekly food plans" : "Owner tools"}</h2><p style={{ margin: 0, color: "#6d705f", fontSize: 13 }}>{view === "workouts" ? "Build a separate weekly routine for each member." : view === "diets" ? "Plan meals for one member, one day at a time." : `Manage plans and staff for ${gyms.find((gym) => gym.id === gymId)?.name || "this gym"}.`}</p></div>
    {error && <div style={{ ...card, color: "#92400e", background: "#fffbeb" }}>{error}</div>}
    {message && <div role="status" style={{ ...card, color: message.startsWith("error:") ? "#dc2626" : "#166534", background: message.startsWith("error:") ? "#fef2f2" : "#f0fdf4" }}>{message.replace("error:", "")}</div>}

    {view === "workouts" && <div style={card}>
      <h2 style={{ margin: "0 0 14px", fontSize: 20 }}>Build this member’s week</h2>
      <div role="tablist" aria-label="Workout assignment mode" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {[['individual', 'One member'], ['bulk', 'Several members']].map(([mode, label]) => <button type="button" role="tab" aria-selected={workoutMode === mode} key={mode} onClick={() => setWorkoutMode(mode)} style={{ ...button, background: workoutMode === mode ? "linear-gradient(135deg,#9cb804,#5a743a)" : "#f3f7e9", color: workoutMode === mode ? "#fff" : "#5a743a" }}>{label}</button>)}
      </div>
      {workoutMode === "individual" ? <>
      <label htmlFor="workout-member" style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>MEMBER</label><select id="workout-member" value={memberId} onChange={(event) => setMemberId(event.target.value)} style={input}><option value="">Choose a member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>
      <p style={{ margin: "0 0 8px", color: "#6d705f", fontSize: 12 }}>Choose a day to add or review exercises for {selectedMember?.full_name || "the selected member"}.</p>
      <div role="group" aria-label="Workout day" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>{DAYS.map((item) => <button type="button" key={item} aria-pressed={item === day} onClick={() => setDay(item)} style={{ ...button, background: item === day ? "linear-gradient(135deg,#9cb804,#5a743a)" : "#f3f7e9", color: item === day ? "#fff" : "#5a743a" }}>{item.slice(0, 3)}</button>)}</div>
      </> : <>
        <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Choose who receives this workout</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
          <label htmlFor="bulk-member-search" style={{ color: "#6d705f", fontSize: 12, fontWeight: 700 }}>SEARCH MEMBERS<input id="bulk-member-search" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search by name or username" style={{ ...input, marginTop: 6 }} /></label>
          <label htmlFor="bulk-trainer-filter" style={{ color: "#6d705f", fontSize: 12, fontWeight: 700 }}>TRAINER FILTER<select id="bulk-trainer-filter" value={memberTrainerFilter} onChange={(event) => setMemberTrainerFilter(event.target.value)} style={{ ...input, marginTop: 6 }}><option value="all">All trainers</option>{trainerNames.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <span style={{ color: "#6d705f", fontSize: 12 }}>{selectedMemberIds.length} selected · {filteredBulkMembers.length} shown</span>
          <button type="button" onClick={() => setSelectedMemberIds((current) => allVisibleSelected ? current.filter((id) => !filteredBulkMembers.some((member) => member.id === id)) : [...new Set([...current, ...filteredBulkMembers.map((member) => member.id)])])} style={{ ...button, background: "#f3f7e9", color: "#5a743a" }}>{allVisibleSelected ? "Clear visible selection" : "Select all shown"}</button>
        </div>
        <div style={{ maxHeight: 230, overflowY: "auto", border: "1px solid #d8d4bf", borderRadius: 12, padding: "4px 12px", marginBottom: 14 }}>
          {filteredBulkMembers.map((member) => <label key={member.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", borderBottom: "1px solid #f1ebfb", cursor: "pointer", fontSize: 13 }}><input type="checkbox" checked={selectedMemberIds.includes(member.id)} onChange={() => setSelectedMemberIds((current) => current.includes(member.id) ? current.filter((id) => id !== member.id) : [...current, member.id])} /><span><strong>{member.full_name}</strong><small style={{ display: "block", color: "#6d705f" }}>{member.added_by_name ? `Trainer: ${member.added_by_name}` : "Trainer not recorded"}</small></span></label>)}
          {!filteredBulkMembers.length && <p style={{ color: "#6d705f", fontSize: 13 }}>No members match these filters.</p>}
        </div>
        <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Choose workout days</h3>
        <p style={{ margin: "0 0 8px", color: "#6d705f", fontSize: 12 }}>Pick each training day, then give that day its own workout and exercises.</p>
        <div role="group" aria-label="Days to include in the weekly schedule" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>{DAYS.map((item) => <button type="button" key={item} aria-pressed={bulkDayPlans[item].enabled} onClick={() => toggleBulkDay(item)} style={{ ...button, background: bulkDayPlans[item].enabled ? "linear-gradient(135deg,#9cb804,#5a743a)" : "#f3f7e9", color: bulkDayPlans[item].enabled ? "#fff" : "#5a743a" }}>{item.slice(0, 3)}</button>)}</div>
        <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
          {DAYS.filter((item) => bulkDayPlans[item].enabled).map((workoutDay) => <section key={workoutDay} aria-label={`${workoutDay} workout`} style={{ padding: 14, border: "1px solid #d8d4bf", borderRadius: 12, background: "#fffdf7" }}>
            <h4 style={{ margin: "0 0 10px", color: "#1e1030", fontSize: 15 }}>{workoutDay}</h4>
            <label htmlFor={`bulk-part-${workoutDay}`} style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>WORKOUT TYPE / BODY PART</label>
            <select id={`bulk-part-${workoutDay}`} value={bulkDayPlans[workoutDay].bodyPart} onChange={(event) => setBulkDayPlans((current) => ({ ...current, [workoutDay]: { ...current[workoutDay], bodyPart: event.target.value } }))} style={{ ...input, marginTop: 6 }}>
              {PARTS.map((item) => <option key={item}>{item}</option>)}
            </select>
            <div role="group" aria-label={`${workoutDay} exercise entry mode`} style={{ display: "flex", gap: 7, margin: "8px 0 10px" }}>
              {[['type', 'Type exercises'], ['select', 'Select from library']].map(([mode, label]) => <button type="button" key={mode} aria-pressed={bulkDayModes[workoutDay] === mode} onClick={() => setBulkDayModes((current) => ({ ...current, [workoutDay]: mode }))} style={{ ...button, padding: "8px 11px", background: bulkDayModes[workoutDay] === mode ? "#5a743a" : "#e9efdd", color: bulkDayModes[workoutDay] === mode ? "#fff" : "#4c6534" }}>{label}</button>)}
            </div>
            {bulkDayModes[workoutDay] === "type" ? <>
              <label htmlFor={`bulk-exercises-${workoutDay}`} style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>EXERCISES</label>
              <textarea id={`bulk-exercises-${workoutDay}`} rows={3} value={bulkDayPlans[workoutDay].exerciseLines} onChange={(event) => setBulkDayPlans((current) => ({ ...current, [workoutDay]: { ...current[workoutDay], exerciseLines: event.target.value } }))} placeholder={"One exercise per line, e.g.\nSquats | 3x10\nLunges | 3x12"} style={{ ...input, marginTop: 6, marginBottom: 0, minHeight: 78, resize: "vertical" }} />
              <small style={{ display: "block", marginTop: 6, color: "#6d705f" }}>Use “Exercise | sets × reps”. Sets and reps are optional; default is 3x10.</small>
            </> : <>
              <div style={{ display: "grid", gap: 7, marginBottom: 10 }}>
                {parseBulkExerciseLines(bulkDayPlans[workoutDay].exerciseLines).map((item) => <div key={item.name} style={{ display: "grid", gridTemplateColumns: "minmax(110px,1fr) 90px auto", gap: 7, alignItems: "center", borderRadius: 9, background: "#fff", border: "1px solid #e4dfd0", padding: 7 }}><strong style={{ color: "#1e1030", fontSize: 12 }}>{item.name}</strong><input aria-label={`${item.name} sets and reps`} value={item.sets} onChange={(event) => updateBulkExerciseSets(workoutDay, item.name, event.target.value)} style={{ ...input, margin: 0, padding: "7px 8px", fontSize: 12 }} /><button type="button" onClick={() => removeBulkExercise(workoutDay, item.name)} aria-label={`Remove ${item.name}`} style={{ ...button, padding: "7px 9px", background: "#fff0f0", color: "#a33" }}>Remove</button></div>)}
                {!parseBulkExerciseLines(bulkDayPlans[workoutDay].exerciseLines).length && <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Choose exercises from the searchable library below.</p>}
              </div>
              <ExerciseLibrary title={`Choose ${workoutDay} exercises`} compact onAdd={(libraryExercise) => addBulkExercise(workoutDay, libraryExercise)} />
            </>}
          </section>)}
          {!DAYS.some((item) => bulkDayPlans[item].enabled) && <p style={{ margin: 0, color: "#6d705f", fontSize: 13 }}>Choose one or more workout days above.</p>}
        </div>
      </>}
      {workoutMode === "individual" && <>
        <label htmlFor="workout-body-part" style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>BODY PART</label><select id="workout-body-part" value={part} onChange={(event) => setPart(event.target.value)} style={input}>{PARTS.map((item) => <option key={item}>{item}</option>)}</select>
        <label htmlFor="workout-exercise" style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>EXERCISE</label><div style={{ display: "grid", gridTemplateColumns: "minmax(150px,1fr) minmax(100px,0.45fr) auto", gap: 8 }}><input id="workout-exercise" value={exercise} onChange={(event) => setExercise(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveWorkout()} placeholder="e.g. Squats" style={input} /><input aria-label="Sets and reps" value={setsReps} onChange={(event) => setSetsReps(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveWorkout()} placeholder="3x10" style={input} /><button type="button" onClick={saveWorkout} disabled={savingPlan || !memberId} style={{ ...button, height: 44, whiteSpace: "nowrap", opacity: savingPlan || !memberId ? 0.65 : 1 }}>{savingPlan ? "Saving…" : "Add exercise"}</button></div>
        {exercise.trim() && !findExercise(exercise) && <label htmlFor="new-exercise-motion" style={{ display: "block", maxWidth: 320, marginTop: 2, color: "#6d705f", fontSize: 11, fontWeight: 700 }}>PREVIEW MOVEMENT FOR THIS NEW EXERCISE<select id="new-exercise-motion" value={exerciseMovement} onChange={(event) => setExerciseMovement(event.target.value)} style={{ ...input, marginTop: 5 }}>{MOVEMENT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
      </>}
      {workoutMode === "individual" && <section aria-label="Suggested workout routines" style={{ margin: "12px 0", padding: 14, border: "1px solid #d8d4bf", borderRadius: 12, background: "#f8faf3" }}>
        <h3 style={{ margin: "0 0 5px", fontSize: 15 }}>✨ Ready-made workout suggestions</h3>
        <p style={{ margin: "0 0 9px", color: "#6d705f", fontSize: 12 }}>Choose a starter routine when you need a plan quickly. Review and adjust it for the member.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select aria-label="Suggested workout routine" value={selectedSuggestion} onChange={(event) => setSelectedSuggestion(event.target.value)} style={{ ...input, flex: "1 1 220px", margin: 0 }}>{WORKOUT_SUGGESTIONS.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.level}</option>)}</select>
          <button type="button" onClick={applyWorkoutSuggestion} disabled={!memberId || savingPlan} style={{ ...button, opacity: !memberId || savingPlan ? 0.65 : 1 }}>Apply routine to member</button>
        </div>
      </section>}
      {workoutMode === "individual" && selectedMember && <div style={{ marginTop: 16 }}><ExerciseLibrary title="Browse and add exercises" assignedExercises={plans.flatMap((plan) => plan.exercises || [])} compact onAdd={addLibraryExercise} /></div>}
      {workoutMode === "bulk" && <button type="button" onClick={saveBulkWorkout} disabled={savingPlan || !selectedMemberIds.length || !DAYS.some((item) => bulkDayPlans[item].enabled)} style={{ ...button, opacity: savingPlan || !selectedMemberIds.length || !DAYS.some((item) => bulkDayPlans[item].enabled) ? 0.65 : 1 }}>{savingPlan ? "Saving week…" : `Assign weekly schedule to ${selectedMemberIds.length || "selected"} member${selectedMemberIds.length === 1 ? "" : "s"}`}</button>}
      <h3 style={{ fontSize: 16, marginTop: 10 }}>{day} · {selectedPlan?.body_part || part} {selectedPlan?.exercises?.length ? `· ${selectedPlan.exercises.length} exercises` : ""}</h3>
      {(selectedPlan?.exercises || []).length ? selectedPlan.exercises.map((item) => <div key={item.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #f1ebfb" }}><span>{item.name} {item.sets && <small style={{ color: "#6d705f" }}>· {item.sets}</small>}</span><button onClick={() => removeExercise(item.name)} style={{ ...button, background: "#fff0f0", color: "#dc2626" }}>Remove</button></div>) : <p style={{ color: "#6d705f" }}>No exercises saved for this day.</p>}
      {!members.length && <p style={{ color: "#6d705f" }}>Add a member before creating a personalized workout plan.</p>}
      <p style={{ color: "#6d705f", fontSize: 12, marginTop: 14 }}>{workoutMode === "individual" ? selectedMember ? `This weekly plan belongs only to ${selectedMember.full_name}.` : "Each member gets a separate weekly plan." : "Each selected member receives their own copy of the weekly schedule. Existing workouts on scheduled days are replaced after confirmation; other days stay as they are."}</p>
      {workoutMode === "individual" && selectedMember && <section aria-label={`${selectedMember.full_name}'s weekly workout overview`} style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #f1ebfb" }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>Weekly overview</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8 }}>{DAYS.map((workoutDay) => {
          const plan = plans.find((item) => item.member_id === memberId && item.day_of_week === workoutDay);
          const active = workoutDay === day;
          return <button type="button" key={workoutDay} onClick={() => setDay(workoutDay)} aria-pressed={active} style={{ padding: 12, borderRadius: 12, border: `1px solid ${active ? "#9cb804" : "#d8d4bf"}`, background: active ? "#f3f7e9" : "#fff", color: "#1e1030", textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}><strong style={{ fontSize: 12 }}>{workoutDay}</strong><span style={{ display: "block", marginTop: 5, fontSize: 11, color: plan?.exercises?.length ? "#166534" : "#6d705f" }}>{plan?.exercises?.length ? `${plan.exercises.length} exercise${plan.exercises.length === 1 ? "" : "s"}` : "Rest / no plan"}</span></button>;
        })}</div>
        <h4 style={{ margin: "16px 0 8px", fontSize: 13 }}>Copy {day}'s workout to other days</h4>
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>{DAYS.filter((item) => item !== day).map((item) => <label key={item} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "1px solid #d8d4bf", padding: "6px 9px", borderRadius: 9, fontSize: 12 }}><input type="checkbox" checked={copyWorkoutDays.includes(item)} onChange={() => setCopyWorkoutDays((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} />{item.slice(0, 3)}</label>)}</div>
        <button type="button" onClick={copyWorkoutToDays} disabled={savingPlan || !selectedPlan?.exercises?.length || !copyWorkoutDays.length} style={{ ...button, opacity: savingPlan || !selectedPlan?.exercises?.length || !copyWorkoutDays.length ? 0.6 : 1 }}>{savingPlan ? "Copying…" : "Copy workout to selected days"}</button>
      </section>}
    </div>}

    {view === "diets" && <div style={card}>
      <h2 style={{ margin: "0 0 14px", fontSize: 20 }}>Plan meals for the week</h2>
      <label htmlFor="diet-member" style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>MEMBER</label><select id="diet-member" value={memberId} onChange={(event) => setMemberId(event.target.value)} style={input}><option value="">Choose a member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>
      <p style={{ margin: "0 0 8px", color: "#6d705f", fontSize: 12 }}>Each day saves separately, so you can build a personalized plan across the whole week.</p>
      <div role="group" aria-label="Diet plan day" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>{DAYS.map((item) => <button type="button" key={item} aria-pressed={item === dietDay} onClick={() => setDietDay(item)} style={{ ...button, background: item === dietDay ? "linear-gradient(135deg,#9cb804,#5a743a)" : "#f3f7e9", color: item === dietDay ? "#fff" : "#5a743a" }}>{item.slice(0, 3)}</button>)}</div>
      <label htmlFor="diet-goal" style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>GOAL</label><select id="diet-goal" value={goal} onChange={(event) => setGoal(event.target.value)} style={input}>{["Weight loss", "Weight gain", "Maintain weight"].map((item) => <option key={item}>{item}</option>)}</select>
      {MEALS.map((name) => <label key={name} htmlFor={`diet-${name.toLowerCase()}`} style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700, textTransform: "uppercase" }}>{name}<input id={`diet-${name.toLowerCase()}`} value={meals[name]} onChange={(event) => setMeals((current) => ({ ...current, [name]: event.target.value }))} placeholder={`Add ${name.toLowerCase()} ideas`} style={{ ...input, marginTop: 6 }} /></label>)}
      <button type="button" onClick={saveDiet} disabled={savingDiet || !memberId} style={{ ...button, opacity: savingDiet || !memberId ? 0.65 : 1 }}>{savingDiet ? "Saving…" : `Save ${dietDay} food plan`}</button>
      {selectedDiet && <div style={{ ...card, marginTop: 16, marginBottom: 0, background: "#f3f7e9" }}><strong>{selectedMember?.full_name} · {dietDay} · {selectedDiet.goal}</strong>{(selectedDiet.meals || []).map((meal) => <p key={meal.name} style={{ margin: "8px 0 0" }}><b>{meal.name}:</b> {meal.description}</p>)}</div>}
      {selectedMember && <section aria-label={`${selectedMember.full_name}'s weekly food plan overview`} style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #f1ebfb" }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>Full-week view</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8 }}>{DAYS.map((foodDay) => {
          const plan = diets.find((item) => item.member_id === memberId && item.day_of_week === foodDay);
          return <button type="button" key={foodDay} onClick={() => setDietDay(foodDay)} aria-pressed={foodDay === dietDay} style={{ padding: 12, borderRadius: 12, border: `1px solid ${foodDay === dietDay ? "#9cb804" : "#d8d4bf"}`, background: foodDay === dietDay ? "#f3f7e9" : "#fff", color: "#1e1030", textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}><strong style={{ fontSize: 12 }}>{foodDay}</strong>{plan?.meals?.length ? plan.meals.map((meal) => <span key={meal.name} style={{ display: "block", marginTop: 5, fontSize: 11, color: "#6b5f86" }}><b>{meal.name}:</b> {meal.description}</span>) : <span style={{ display: "block", marginTop: 5, fontSize: 11, color: "#6d705f" }}>No food plan saved</span>}</button>;
        })}</div>
        <h4 style={{ margin: "16px 0 8px", fontSize: 13 }}>Copy {dietDay}'s meals to other days</h4>
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>{DAYS.filter((item) => item !== dietDay).map((item) => <label key={item} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "1px solid #d8d4bf", padding: "6px 9px", borderRadius: 9, fontSize: 12 }}><input type="checkbox" checked={copyDietDays.includes(item)} onChange={() => setCopyDietDays((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} />{item.slice(0, 3)}</label>)}</div>
        <button type="button" onClick={copyDietToDays} disabled={savingDiet || !selectedDiet?.meals?.length || !copyDietDays.length} style={{ ...button, opacity: savingDiet || !selectedDiet?.meals?.length || !copyDietDays.length ? 0.6 : 1 }}>{savingDiet ? "Copying…" : "Copy meals to selected days"}</button>
      </section>}
      {!members.length && <p style={{ color: "#6d705f" }}>Add a member before creating a weekly diet plan.</p>}
    </div>}

    {view === "trainers" && <div style={card}>
      <h2 style={{ margin: "0 0 14px", fontSize: 20 }}>Trainer accounts</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10 }}>
        {[["Trainer name (optional)", "full_name"], ["Username *", "username"]].map(([label, key]) => <label key={key} style={{ color: "#6d705f", fontSize: 12, fontWeight: 700 }}>{label}<input type="text" value={trainerForm[key]} onChange={(event) => setTrainerForm((current) => ({ ...current, [key]: event.target.value }))} style={{ ...input, marginTop: 6 }} /></label>)}
        <label style={{ color: "#6d705f", fontSize: 12, fontWeight: 700 }}>Password *<div style={{ position: "relative", marginTop: 6 }}><input type={showTrainerPassword ? "text" : "password"} autoComplete="new-password" value={trainerForm.password} onChange={(event) => setTrainerForm((current) => ({ ...current, password: event.target.value }))} style={{ ...input, margin: 0, paddingRight: 48 }} /><button type="button" aria-label={showTrainerPassword ? "Hide trainer password" : "Show trainer password"} aria-pressed={showTrainerPassword} onClick={() => setShowTrainerPassword((shown) => !shown)} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", border: 0, background: "transparent", cursor: "pointer", fontSize: 18 }}>{showTrainerPassword ? "🙈" : "👁️"}</button></div></label>
      </div><button onClick={addTrainer} disabled={savingTrainer} style={{ ...button, opacity: savingTrainer ? 0.65 : 1, cursor: savingTrainer ? "wait" : "pointer" }}>{savingTrainer ? "Creating…" : "Create trainer account"}</button>
      <h3 style={{ fontSize: 16, margin: "22px 0 8px" }}>Trainers in {gyms.find((gym) => gym.id === gymId)?.name || "this gym"}</h3>
      {trainers.length ? trainers.map((trainer) => <div key={trainer.id} style={{ padding: "12px 0", borderBottom: "1px solid #f1ebfb" }}><div style={{ display: "grid", gridTemplateColumns: "minmax(150px,1fr) minmax(180px,1.5fr) auto", alignItems: "center", gap: 10 }}><span><strong>{trainer.full_name}</strong><small style={{ display: "block", color: "#6d705f" }}>@{trainer.username}</small></span><input aria-label={`Display name for ${trainer.username}`} value={trainerNameDrafts[trainer.id] ?? trainer.full_name ?? ""} onChange={(event) => setTrainerNameDrafts((current) => ({ ...current, [trainer.id]: event.target.value }))} placeholder="Trainer name can be added later" style={{ ...input, margin: 0 }} /><button onClick={() => saveTrainerName(trainer)} style={button}>Save name</button></div><div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}><div style={{ position: "relative", flex: "1 1 220px" }}><input aria-label={`New password for ${trainer.username}`} type={showTrainerPasswordDrafts[trainer.id] ? "text" : "password"} autoComplete="new-password" minLength={8} value={trainerPasswordDrafts[trainer.id] || ""} onChange={(event) => setTrainerPasswordDrafts((current) => ({ ...current, [trainer.id]: event.target.value }))} placeholder="New password (8+ characters)" style={{ ...input, margin: 0, paddingRight: 44 }} /><button type="button" aria-label={showTrainerPasswordDrafts[trainer.id] ? "Hide new password" : "Show new password"} onClick={() => setShowTrainerPasswordDrafts((current) => ({ ...current, [trainer.id]: !current[trainer.id] }))} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", border: 0, background: "transparent", cursor: "pointer", fontSize: 18 }}>{showTrainerPasswordDrafts[trainer.id] ? "🙈" : "👁️"}</button></div><button type="button" onClick={() => changeTrainerPassword(trainer)} disabled={changingTrainerPassword === trainer.id || (trainerPasswordDrafts[trainer.id] || "").length < 8} style={{ ...button, opacity: changingTrainerPassword === trainer.id ? 0.65 : 1 }}>{changingTrainerPassword === trainer.id ? "Changing…" : "Change password"}</button></div></div>) : <p style={{ color: "#6d705f" }}>No trainer accounts yet.</p>}
      <p style={{ color: "#6d705f", fontSize: 12, marginTop: 14 }}>All trainer and member records belong to Just4You. Each member record shows the trainer who added her.</p>
      {trainers.length > 0 && members.length > 0 && <div style={{ ...card, marginTop: 18, marginBottom: 0, background: "#f3f7e9" }}><h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Assign an existing member</h3><p style={{ margin: "0 0 12px", color: "#6d705f", fontSize: 12 }}>Use this for members added before trainer attribution was available.</p><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, alignItems: "center" }}><select aria-label="Member to assign" value={assignmentMemberId} onChange={(event) => setAssignmentMemberId(event.target.value)} style={{ ...input, margin: 0 }}>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select><select aria-label="Trainer to assign the member to" value={assignmentTrainerId} onChange={(event) => setAssignmentTrainerId(event.target.value)} style={{ ...input, margin: 0 }}>{trainers.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.full_name}</option>)}</select><button onClick={assignMemberToTrainer} style={button}>Assign</button></div></div>}
      <small style={{ color: "#6d705f" }}>Trainer logins use Supabase Auth. Only the owner can change a trainer’s password here.</small>
    </div>}
    {user?.role !== "owner" && <p style={{ color: "#6d705f" }}>Owner-only controls.</p>}
  </div>;
}
