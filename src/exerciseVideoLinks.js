// Direct links point to exercise pages with a reviewed 15-second video demo.
// For catalog items without a reviewed exact match, provide a search link
// containing the movement and equipment so members can choose a matching demo.
export const VERIFIED_EXERCISE_VIDEO_LINKS = {
  "overhead-triceps": {
    title: "One-dumbbell overhead triceps extension",
    url: "https://www.joy2move.net/exercises/overhead-triceps-extension-dumbbell",
  },
  "bent-over-row": {
    title: "Two-dumbbell bent-over row",
    url: "https://www.joy2move.net/exercises/bent-over-row-dumbbell",
  },
  "bicep-curl": {
    title: "Two-dumbbell biceps curl",
    url: "https://www.joy2move.net/exercises/biceps-curl-dumbbell",
  },
  "romanian-deadlift": {
    title: "Two-dumbbell Romanian deadlift",
    url: "https://www.joy2move.net/exercises/romanian-deadlift-dumbbell",
  },
  "hammer-curl": {
    title: "Two-dumbbell hammer curl",
    url: "https://www.joy2move.net/exercises/hammer-curl-dumbbell",
  },
  "lying-triceps-extension": {
    title: "Two-dumbbell lying triceps extension (skull crusher)",
    url: "https://www.joy2move.net/exercises/skull-crusher-dumbbell",
  },
  "mountain-climber": {
    title: "Bodyweight mountain climber",
    url: "https://www.joy2move.net/exercises/mountain-climber-bodyweight",
  },
  "bicycle-crunch": {
    title: "Bodyweight bicycle crunch",
    url: "https://www.joy2move.net/exercises/bicycle-crunch-bodyweight",
  },
  "reverse-fly": {
    title: "Two-dumbbell bent-over fly (reverse fly)",
    url: "https://www.joy2move.net/exercises/bent-over-fly-dumbbell",
  },
  "dead-bug": {
    title: "Bodyweight dead bug",
    url: "https://www.joy2move.net/exercises/dead-bug-bodyweight",
  },
  "split-squat": {
    title: "Bodyweight split squat",
    url: "https://www.joy2move.net/exercises/split-squat-bodyweight",
  },
  "cat-cow": {
    title: "Bodyweight cat–cow",
    url: "https://www.joy2move.net/exercises/cat-cow-bodyweight",
  },
  "wall-sit": {
    title: "Bodyweight wall sit",
    url: "https://www.joy2move.net/exercises/wall-sit-bodyweight",
  },
};

export function getExerciseVideoLink(exercise) {
  if (!exercise) return null;
  const curated = VERIFIED_EXERCISE_VIDEO_LINKS[exercise.id];
  if (curated) return { ...curated, verified: true };

  const equipment = /bodyweight|no equipment/i.test(exercise.equipment || "")
    ? "bodyweight"
    : exercise.equipment;
  const query = `${exercise.name} ${equipment || ""} exercise demonstration proper form`.trim();
  return {
    title: `${exercise.name}${equipment && !exercise.name.toLowerCase().includes(equipment.toLowerCase()) ? ` (${equipment})` : ""}`,
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    verified: false,
  };
}
