import { useEffect, useRef, useState } from "react";
import { findExercise } from "../workoutLibrary";
import { getExerciseVideoLink } from "../exerciseVideoLinks";

const mediaCache = new Map();
const licenseCache = new Map();

function normalize(value = "") {
  return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function sourceExerciseName(name = "") {
  return normalize(name).replace(/^(bodyweight|dumbbell|barbell|kettlebell)\s+/, "");
}

function exerciseMatches(entry, target) {
  const translations = entry.translations || [];
  const names = translations.map((translation) => normalize(translation.name));
  const wanted = sourceExerciseName(target.name);
  if (!names.includes(wanted)) return false;

  const equipmentNames = (entry.equipment || []).map((item) => normalize(item.name));
  const requiredEquipment = normalize(target.equipment);
  if (/bodyweight|no equipment/i.test(requiredEquipment) && equipmentNames.some((item) => !["bodyweight", "none", "no equipment"].includes(item))) return false;
  if (/dumbbell/i.test(requiredEquipment) && !equipmentNames.some((item) => item.includes("dumbbell"))) return false;
  if (/barbell/i.test(requiredEquipment) && !equipmentNames.some((item) => item.includes("barbell"))) return false;
  if (/kettlebell/i.test(requiredEquipment) && !equipmentNames.some((item) => item.includes("kettlebell"))) return false;
  if (/band/i.test(requiredEquipment) && !equipmentNames.some((item) => item.includes("band"))) return false;
  return true;
}

async function getLicense(id) {
  if (!id) return null;
  if (!licenseCache.has(id)) {
    licenseCache.set(id, fetch(`https://wger.de/api/v2/license/${id}/`, { headers: { Accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((license) => license && ({ name: license.short_name || license.full_name, url: license.url }))
      .catch(() => null));
  }
  return licenseCache.get(id);
}

async function findMedia(exercise) {
  const cacheKey = `${normalize(exercise.name)}|${normalize(exercise.equipment)}`;
  if (!mediaCache.has(cacheKey)) {
    const sourceName = sourceExerciseName(exercise.name);
    const request = fetch(`https://wger.de/api/v2/exerciseinfo/?language__code=en&limit=100&name__search=${encodeURIComponent(sourceName)}`, {
      headers: { Accept: "application/json" },
    }).then(async (response) => {
      if (!response.ok) throw new Error("Exercise media service is unavailable.");
      const data = await response.json();
      const exact = (data.results || []).find((entry) => exerciseMatches(entry, exercise));
      if (!exact) return null;

      const photos = (await Promise.all((exact.images || []).filter((item) => (item.image || item.thumbnails?.medium) && item.license && !item.is_ai_generated && (String(item.style) === "4" || item.style === 4)).map(async (item) => {
        const license = await getLicense(item.license);
        return license && {
          full: item.image || item.thumbnails?.medium,
          author: item.license_author,
          authorUrl: item.license_author_url,
          license,
          sourceUrl: item.license_object_url,
        };
      }))).filter(Boolean);
      return { name: exact.translations?.find((item) => normalize(item.name) === sourceName)?.name || exercise.name, photos };
    });
    mediaCache.set(cacheKey, request);
  }
  return mediaCache.get(cacheKey);
}

export default function ExerciseMedia({ exercise, compact = false }) {
  const catalogExercise = findExercise(exercise.name);
  const localExerciseId = exercise.id && !String(exercise.id).startsWith("custom-") ? exercise.id : catalogExercise?.id;
  const exerciseName = catalogExercise?.name || exercise.name;
  const exerciseEquipment = exercise.equipment || catalogExercise?.equipment;
  const videoLink = getExerciseVideoLink({ id: localExerciseId, name: exerciseName, equipment: exerciseEquipment });
  const containerRef = useRef(null);
  const [media, setMedia] = useState(null);
  const [state, setState] = useState("loading");
  const [inView, setInView] = useState(false);
  const [localImageFailed, setLocalImageFailed] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) { setInView(true); return undefined; }
    if (!("IntersectionObserver" in window)) { setInView(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); observer.disconnect(); }
    }, { rootMargin: "240px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [exerciseName]);

  useEffect(() => setLocalImageFailed(false), [exercise.id, exerciseName]);

  useEffect(() => {
    if (!inView) return undefined;
    if (localExerciseId && !localImageFailed) {
      setMedia(null);
      setState("ready");
      return undefined;
    }
    let active = true;
    setState("loading");
    findMedia({ name: exerciseName, equipment: exerciseEquipment }).then((result) => {
      if (!active) return;
      setMedia(result);
      setState(result?.photos?.length ? "ready" : "missing");
    }).catch(() => { if (active) setState("unavailable"); });
    return () => { active = false; };
  }, [exerciseName, exerciseEquipment, inView, localExerciseId, localImageFailed]);

  const localPhoto = localExerciseId && !localImageFailed
    ? { full: `/images/exercises/${localExerciseId}.jpg`, local: true }
    : null;
  const photos = localPhoto ? [localPhoto] : media?.photos || [];
  const photo = photos[0];
  const image = (item, index, total) => <img src={item.full} alt={`${exercise.name} exercise form photo ${index + 1}${total > 1 ? ` of ${total}` : ""}`} loading="lazy" onError={item.local ? () => setLocalImageFailed(true) : undefined} />;
  return <div ref={containerRef} className={`exercise-media${compact ? " exercise-media--compact" : ""}`}>
    {photo ? compact ? <div className="exercise-media__photo">{image(photo, 0, 1)}</div> : <div className={`exercise-media__gallery${photos.length > 1 ? " exercise-media__gallery--sequence" : ""}`}>{photos.map((item, index) => <a className="exercise-media__photo" key={item.full} href={item.full} target="_blank" rel="noreferrer" aria-label={`Open ${exercise.name} form photo ${index + 1} at full size`}>{image(item, index, photos.length)}</a>)}</div>
      : <div className="exercise-media__empty" aria-live="polite">{state === "loading" ? "Loading verified exercise photo…" : state === "unavailable" ? "Exercise photo service is unavailable" : "No exact photo available for this exercise"}</div>}
    {photo && !compact && <div className="exercise-media__credit">{photos.map((item, index) => <span key={item.full}>{item.local ? "AI-generated exercise demonstration photo" : <>{photos.length > 1 && `Photo ${index + 1}: `}{item.author && <>{item.author}{item.authorUrl && <> · <a href={item.authorUrl} target="_blank" rel="noreferrer">author</a></>}</>}{item.license && <> · {item.license.url ? <a href={item.license.url} target="_blank" rel="noreferrer">{item.license.name}</a> : item.license.name}</>}{item.sourceUrl && <> · <a href={item.sourceUrl} target="_blank" rel="noreferrer">original source</a></>}</>}</span>)}</div>}
    {!compact && videoLink && <div className="exercise-media__videos"><strong>{videoLink.verified ? "Verified exercise video" : "Exercise video"}</strong><a href={videoLink.url} target="_blank" rel="noreferrer">▶ {videoLink.verified ? `Watch ${videoLink.title} demo ↗` : `Find ${videoLink.title} video ↗`}</a><p className="exercise-media__note">{videoLink.verified ? "Opens a reviewed 15-second movement demo. Press Play on the exercise page." : "Opens YouTube results for this exercise and equipment. Choose a demonstration that matches your setup and follow a qualified instructor."}</p></div>}
  </div>;
}
