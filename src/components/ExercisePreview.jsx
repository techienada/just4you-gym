import { findExercise } from "../workoutLibrary";

const poses = {
  stand: { head: [90, 19], shoulder: [90, 34], hip: [90, 63], le: [75, 43], lh: [63, 39], re: [105, 43], rh: [117, 39], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  squatUp: { head: [90, 17], shoulder: [90, 32], hip: [90, 62], le: [75, 42], lh: [63, 36], re: [105, 42], rh: [117, 36], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  squatDown: { head: [90, 31], shoulder: [90, 46], hip: [90, 66], le: [72, 55], lh: [61, 61], re: [108, 55], rh: [119, 61], lk: [68, 81], lf: [60, 102], rk: [112, 81], rf: [120, 102] },
  sumoDown: { head: [90, 30], shoulder: [90, 45], hip: [90, 66], le: [72, 56], lh: [62, 61], re: [108, 56], rh: [118, 61], lk: [62, 81], lf: [50, 102], rk: [118, 81], rf: [130, 102] },
  lungeLeft: { head: [88, 18], shoulder: [88, 33], hip: [88, 61], le: [74, 42], lh: [66, 49], re: [102, 42], rh: [110, 49], lk: [70, 82], lf: [63, 103], rk: [112, 77], rf: [122, 103] },
  lungeDown: { head: [88, 28], shoulder: [88, 43], hip: [88, 65], le: [73, 53], lh: [66, 61], re: [103, 53], rh: [110, 61], lk: [68, 82], lf: [62, 103], rk: [116, 78], rf: [129, 103] },
  stepUp: { head: [88, 18], shoulder: [88, 33], hip: [88, 62], le: [74, 42], lh: [67, 49], re: [102, 42], rh: [109, 49], lk: [75, 80], lf: [72, 102], rk: [117, 61], rf: [132, 62] },
  bridgeLow: { head: [35, 70], shoulder: [54, 72], hip: [92, 83], le: [50, 84], lh: [48, 100], re: [60, 85], rh: [61, 100], lk: [116, 67], lf: [140, 84], rk: [108, 67], rf: [132, 84] },
  bridgeHigh: { head: [35, 70], shoulder: [54, 72], hip: [94, 60], le: [50, 84], lh: [48, 100], re: [60, 85], rh: [61, 100], lk: [116, 57], lf: [140, 84], rk: [108, 57], rf: [132, 84] },
  hingeUp: { head: [90, 18], shoulder: [90, 33], hip: [90, 62], le: [76, 44], lh: [72, 60], re: [104, 44], rh: [108, 60], lk: [80, 82], lf: [77, 103], rk: [100, 82], rf: [103, 103] },
  hingeDown: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [94, 47], lh: [82, 77], re: [105, 48], rh: [100, 78], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  pushUp: { head: [35, 51], shoulder: [52, 57], hip: [93, 69], le: [54, 72], lh: [46, 91], re: [62, 73], rh: [59, 92], lk: [119, 72], lf: [151, 83], rk: [124, 75], rf: [155, 86] },
  pushDown: { head: [39, 64], shoulder: [56, 67], hip: [95, 72], le: [56, 81], lh: [46, 94], re: [66, 80], rh: [60, 96], lk: [120, 74], lf: [151, 84], rk: [125, 77], rf: [155, 86] },
  curlDown: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [73, 44], lh: [69, 65], re: [107, 44], rh: [111, 65], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  curlUp: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [72, 43], lh: [81, 32], re: [108, 43], rh: [99, 32], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  overheadDown: { head: [90, 20], shoulder: [90, 36], hip: [90, 63], le: [74, 46], lh: [69, 61], re: [106, 46], rh: [111, 61], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  overheadUp: { head: [90, 22], shoulder: [90, 37], hip: [90, 63], le: [73, 28], lh: [69, 10], re: [107, 28], rh: [111, 10], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  armsSide: { head: [90, 19], shoulder: [90, 34], hip: [90, 63], le: [72, 43], lh: [57, 53], re: [108, 43], rh: [123, 53], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  armsRaised: { head: [90, 19], shoulder: [90, 34], hip: [90, 63], le: [73, 27], lh: [68, 10], re: [107, 27], rh: [112, 10], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  hingeRow: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [93, 47], lh: [86, 67], re: [105, 49], rh: [103, 70], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  hingeRowPull: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [92, 45], lh: [98, 57], re: [105, 47], rh: [113, 59], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  kneel: { head: [66, 26], shoulder: [76, 41], hip: [108, 49], le: [70, 55], lh: [62, 76], re: [87, 57], rh: [92, 75], lk: [113, 76], lf: [129, 76], rk: [104, 76], rf: [121, 76] },
  dogKick: { head: [66, 26], shoulder: [76, 41], hip: [108, 49], le: [70, 55], lh: [62, 76], re: [87, 57], rh: [92, 75], lk: [113, 76], lf: [129, 76], rk: [105, 55], rf: [139, 37] },
  prone: { head: [32, 72], shoulder: [49, 74], hip: [93, 78], le: [43, 56], lh: [31, 40], re: [54, 56], rh: [46, 39], lk: [115, 79], lf: [145, 80], rk: [120, 81], rf: [151, 82] },
  proneLift: { head: [32, 60], shoulder: [51, 64], hip: [93, 78], le: [44, 45], lh: [29, 30], re: [55, 46], rh: [45, 29], lk: [115, 79], lf: [145, 80], rk: [120, 81], rf: [151, 82] },
  deadBugA: { head: [38, 70], shoulder: [56, 70], hip: [95, 70], le: [53, 51], lh: [54, 34], re: [61, 50], rh: [66, 34], lk: [112, 49], lf: [133, 34], rk: [108, 49], rf: [127, 36] },
  deadBugB: { head: [38, 70], shoulder: [56, 70], hip: [95, 70], le: [53, 51], lh: [54, 34], re: [61, 50], rh: [66, 34], lk: [113, 58], lf: [132, 86], rk: [107, 48], rf: [97, 29] },
  plank: { head: [38, 56], shoulder: [56, 61], hip: [99, 68], le: [59, 77], lh: [54, 91], re: [68, 77], rh: [65, 92], lk: [123, 73], lf: [151, 84], rk: [128, 76], rf: [155, 86] },
  sidePlank: { head: [54, 52], shoulder: [66, 60], hip: [101, 69], le: [66, 76], lh: [71, 92], re: [77, 78], rh: [85, 89], lk: [117, 78], lf: [141, 89], rk: [120, 82], rf: [145, 93] },
  crunchDown: { head: [36, 56], shoulder: [54, 62], hip: [91, 75], le: [49, 45], lh: [40, 37], re: [59, 45], rh: [66, 38], lk: [116, 57], lf: [139, 75], rk: [111, 57], rf: [134, 75] },
  crunchUp: { head: [45, 48], shoulder: [58, 60], hip: [91, 75], le: [48, 44], lh: [40, 37], re: [65, 45], rh: [72, 39], lk: [116, 57], lf: [139, 75], rk: [111, 57], rf: [134, 75] },
  marchA: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [74, 43], lh: [66, 52], re: [106, 43], rh: [114, 51], lk: [78, 82], lf: [75, 103], rk: [106, 70], rf: [117, 73] },
  marchB: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [74, 43], lh: [66, 51], re: [106, 43], rh: [114, 52], lk: [73, 71], lf: [64, 74], rk: [102, 82], rf: [105, 103] },
  sideRaiseDown: { head: [90, 19], shoulder: [90, 34], hip: [90, 63], le: [73, 43], lh: [68, 62], re: [107, 43], rh: [112, 62], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  sideRaiseUp: { head: [90, 19], shoulder: [90, 34], hip: [90, 63], le: [72, 43], lh: [55, 34], re: [108, 43], rh: [125, 34], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  seated: { head: [83, 18], shoulder: [83, 34], hip: [83, 60], le: [68, 43], lh: [60, 48], re: [98, 43], rh: [106, 48], lk: [68, 73], lf: [82, 76], rk: [97, 73], rf: [111, 76] },
  sideBendA: { head: [80, 18], shoulder: [86, 34], hip: [91, 63], le: [68, 28], lh: [61, 11], re: [105, 43], rh: [114, 52], lk: [79, 82], lf: [76, 103], rk: [103, 82], rf: [106, 103] },
  sideBendB: { head: [100, 18], shoulder: [94, 34], hip: [89, 63], le: [74, 43], lh: [66, 52], re: [112, 28], rh: [120, 11], lk: [79, 82], lf: [76, 103], rk: [103, 82], rf: [106, 103] },
  calfLow: { head: [90, 18], shoulder: [90, 33], hip: [90, 62], le: [75, 43], lh: [66, 48], re: [105, 43], rh: [114, 48], lk: [80, 82], lf: [75, 103], rk: [100, 82], rf: [105, 103] },
  calfHigh: { head: [90, 14], shoulder: [90, 29], hip: [90, 58], le: [75, 39], lh: [66, 44], re: [105, 39], rh: [114, 44], lk: [80, 78], lf: [78, 97], rk: [100, 78], rf: [102, 97] },
  jackClosed: { head: [90, 18], shoulder: [90, 33], hip: [90, 62], le: [75, 43], lh: [68, 52], re: [105, 43], rh: [112, 52], lk: [80, 82], lf: [78, 103], rk: [100, 82], rf: [102, 103] },
  jackOpen: { head: [90, 16], shoulder: [90, 31], hip: [90, 60], le: [72, 24], lh: [59, 10], re: [108, 24], rh: [121, 10], lk: [68, 80], lf: [52, 101], rk: [112, 80], rf: [128, 101] },
  birdDog: { head: [65, 27], shoulder: [77, 42], hip: [108, 50], le: [70, 55], lh: [62, 76], re: [88, 55], rh: [94, 74], lk: [113, 76], lf: [130, 76], rk: [105, 57], rf: [144, 36] },
  hydrant: { head: [65, 27], shoulder: [77, 42], hip: [108, 50], le: [70, 55], lh: [62, 76], re: [88, 55], rh: [94, 74], lk: [113, 76], lf: [130, 76], rk: [122, 58], rf: [144, 60] },
  sideLieClosed: { head: [44, 57], shoulder: [57, 62], hip: [91, 70], le: [55, 75], lh: [60, 90], re: [67, 75], rh: [72, 90], lk: [108, 69], lf: [126, 83], rk: [103, 72], rf: [120, 87] },
  sideLieOpen: { head: [44, 57], shoulder: [57, 62], hip: [91, 70], le: [55, 75], lh: [60, 90], re: [67, 75], rh: [72, 90], lk: [108, 69], lf: [126, 83], rk: [102, 49], rf: [124, 61] },
  supinePressDown: { head: [34, 74], shoulder: [53, 73], hip: [95, 78], le: [48, 54], lh: [57, 48], re: [60, 54], rh: [69, 48], lk: [117, 62], lf: [141, 78], rk: [111, 62], rf: [135, 78] },
  supinePressUp: { head: [34, 74], shoulder: [53, 73], hip: [95, 78], le: [48, 53], lh: [54, 29], re: [60, 53], rh: [66, 29], lk: [117, 62], lf: [141, 78], rk: [111, 62], rf: [135, 78] },
  flyOpen: { head: [34, 74], shoulder: [53, 73], hip: [95, 78], le: [44, 56], lh: [27, 44], re: [62, 56], rh: [80, 44], lk: [117, 62], lf: [141, 78], rk: [111, 62], rf: [135, 78] },
  flyClose: { head: [34, 74], shoulder: [53, 73], hip: [95, 78], le: [46, 52], lh: [51, 27], re: [61, 52], rh: [66, 27], lk: [117, 62], lf: [141, 78], rk: [111, 62], rf: [135, 78] },
  frontDown: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [74, 44], lh: [69, 66], re: [106, 44], rh: [111, 66], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  frontUp: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [76, 37], lh: [76, 12], re: [104, 37], rh: [104, 12], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  flyHinge: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [94, 47], lh: [84, 63], re: [105, 48], rh: [101, 65], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  flyHingeOpen: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [93, 43], lh: [83, 28], re: [108, 44], rh: [119, 31], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  kickbackBent: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [94, 47], lh: [83, 61], re: [105, 48], rh: [98, 63], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  kickbackStraight: { head: [120, 34], shoulder: [107, 43], hip: [87, 65], le: [94, 47], lh: [116, 32], re: [105, 48], rh: [126, 34], lk: [78, 83], lf: [74, 103], rk: [98, 83], rf: [101, 103] },
  overheadBend: { head: [90, 20], shoulder: [90, 36], hip: [90, 63], le: [74, 29], lh: [76, 49], re: [106, 29], rh: [104, 49], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  overheadStraight: { head: [90, 20], shoulder: [90, 36], hip: [90, 63], le: [74, 23], lh: [78, 7], re: [106, 23], rh: [102, 7], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  seatedRowOut: { head: [83, 18], shoulder: [83, 34], hip: [83, 60], le: [68, 43], lh: [58, 60], re: [98, 43], rh: [108, 60], lk: [68, 73], lf: [82, 76], rk: [97, 73], rf: [111, 76] },
  seatedRowPull: { head: [83, 18], shoulder: [83, 34], hip: [83, 60], le: [67, 44], lh: [75, 53], re: [99, 44], rh: [91, 53], lk: [68, 73], lf: [82, 76], rk: [97, 73], rf: [111, 76] },
  bandPressIn: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [74, 44], lh: [72, 62], re: [106, 44], rh: [108, 62], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  bandPressOut: { head: [90, 18], shoulder: [90, 34], hip: [90, 63], le: [73, 42], lh: [53, 41], re: [107, 42], rh: [127, 41], lk: [78, 82], lf: [75, 103], rk: [102, 82], rf: [105, 103] },
  legExtendIn: { head: [83, 18], shoulder: [83, 34], hip: [83, 60], le: [68, 43], lh: [60, 48], re: [98, 43], rh: [106, 48], lk: [68, 73], lf: [82, 76], rk: [97, 73], rf: [111, 76] },
  legExtendOut: { head: [83, 18], shoulder: [83, 34], hip: [83, 60], le: [68, 43], lh: [60, 48], re: [98, 43], rh: [106, 48], lk: [65, 73], lf: [50, 73], rk: [97, 73], rf: [111, 76] },
};

const scenes = {
  "bodyweight-squat": ["squatUp", "squatDown", "none"], "goblet-squat": ["squatUp", "squatDown", "goblet"], "sumo-squat": ["squatUp", "sumoDown", "none"], "chair-squat": ["squatUp", "squatDown", "chair"],
  "step-up": ["stand", "stepUp", "step"], "reverse-lunge": ["lungeLeft", "lungeDown", "none"], "walking-lunge": ["lungeLeft", "lungeDown", "none"], "glute-bridge": ["bridgeLow", "bridgeHigh", "mat"], "hip-thrust": ["bridgeLow", "bridgeHigh", "bench"],
  "donkey-kick": ["kneel", "dogKick", "mat"], "fire-hydrant": ["kneel", "hydrant", "mat"], "romanian-deadlift": ["hingeUp", "hingeDown", "dumbbells"], "deadlift": ["hingeUp", "hingeDown", "barbell"], "calf-raise": ["calfLow", "calfHigh", "none"], "wall-sit": ["squatDown", "squatDown", "wall"],
  "push-up": ["pushUp", "pushDown", "mat"], "wall-push-up": ["pushUp", "pushDown", "wall"], "dumbbell-floor-press": ["supinePressDown", "supinePressUp", "dumbbells"], "chest-fly": ["flyOpen", "flyClose", "dumbbells"], "shoulder-press": ["overheadDown", "overheadUp", "dumbbells"], "lateral-raise": ["sideRaiseDown", "sideRaiseUp", "dumbbells"], "front-raise": ["frontDown", "frontUp", "dumbbells"], "reverse-fly": ["flyHinge", "flyHingeOpen", "dumbbells"],
  "bicep-curl": ["curlDown", "curlUp", "dumbbells"], "hammer-curl": ["curlDown", "curlUp", "dumbbells"], "triceps-kickback": ["kickbackBent", "kickbackStraight", "dumbbells"], "overhead-triceps": ["overheadBend", "overheadStraight", "dumbbell"], "band-pull-apart": ["armsSide", "armsRaised", "band"], "one-arm-row": ["hingeRow", "hingeRowPull", "dumbbell"], "bent-over-row": ["hingeRow", "hingeRowPull", "dumbbells"],
  "superman": ["prone", "proneLift", "mat"], "bird-dog": ["kneel", "birdDog", "mat"], "dead-bug": ["deadBugA", "deadBugB", "mat"], "plank": ["pushUp", "plank", "mat"], "side-plank": ["sidePlank", "sidePlank", "mat"], "bird-dog-crunch": ["kneel", "dogKick", "mat"], "bicycle-crunch": ["crunchDown", "crunchUp", "mat"], "crunch": ["crunchDown", "crunchUp", "mat"],
  "mountain-climber": ["pushUp", "marchA", "mat"], "marching": ["marchA", "marchB", "none"], "step-jack": ["jackClosed", "jackOpen", "none"], "jumping-jack": ["jackClosed", "jackOpen", "none"], "high-knees": ["marchA", "marchB", "none"], "standing-knee-raise": ["stand", "marchA", "none"], "standing-side-bend": ["sideBendA", "sideBendB", "none"], "standing-hip-abduction": ["stand", "stepUp", "none"], "clamshell": ["sideLieClosed", "sideLieOpen", "mat"], "seated-row-band": ["seatedRowOut", "seatedRowPull", "band"], "chest-press-band": ["bandPressIn", "bandPressOut", "band"], "seated-leg-extension": ["legExtendIn", "legExtendOut", "chair"], "seated-march": ["seated", "marchA", "chair"],
};

const scenesByMovement = { squat: scenes["bodyweight-squat"], lunge: scenes["reverse-lunge"], bridge: scenes["glute-bridge"], hinge: scenes["romanian-deadlift"], push: scenes["push-up"], fly: scenes["chest-fly"], overhead: scenes["shoulder-press"], raise: scenes["lateral-raise"], curl: scenes["bicep-curl"], extension: scenes["triceps-kickback"], pull: scenes["band-pull-apart"], row: scenes["one-arm-row"], floor: scenes["superman"], plank: scenes.plank, crunch: scenes.crunch, cardio: scenes["jumping-jack"], march: scenes.marching, stretch: scenes["standing-side-bend"] };

const equipmentLabels = { none: "Bodyweight", dumbbell: "Dumbbell", dumbbells: "Dumbbells", goblet: "Weight held at chest", barbell: "Barbell", chair: "Chair", bench: "Bench", step: "Step", wall: "Wall", band: "Resistance band", mat: "Exercise mat" };

function Figure({ pose }) {
  const p = poses[pose] || poses.stand;
  const path = (joints) => `M${p[joints[0]][0]} ${p[joints[0]][1]} ${joints.slice(1).map((joint) => `L${p[joint][0]} ${p[joint][1]}`).join(" ")}`;
  const hairPath = `M${p.head[0] - 6} ${p.head[1] - 1} Q${p.head[0] - 7} ${p.head[1] - 9} ${p.head[0] + 1} ${p.head[1] - 7} Q${p.head[0] + 7} ${p.head[1] - 6} ${p.head[0] + 6} ${p.head[1] - 1} Q${p.head[0]} ${p.head[1] - 4} ${p.head[0] - 6} ${p.head[1] - 1} Z`;
  return <g className="exercise-art__person">
    <circle className="exercise-art__skin" cx={p.head[0]} cy={p.head[1]} r="6.7" />
    <path className="exercise-art__hair" d={hairPath} />
    <path className="exercise-art__torso" d={path(["shoulder", "hip"])} />
    <path className="exercise-art__arm" d={path(["shoulder", "le", "lh"])} />
    <path className="exercise-art__arm" d={path(["shoulder", "re", "rh"])} />
    <path className="exercise-art__leg" d={path(["hip", "lk", "lf"])} />
    <path className="exercise-art__leg" d={path(["hip", "rk", "rf"])} />
    <circle className="exercise-art__shoe" cx={p.lf[0]} cy={p.lf[1]} r="2.7" />
    <circle className="exercise-art__shoe" cx={p.rf[0]} cy={p.rf[1]} r="2.7" />
  </g>;
}

function Equipment({ type, poseName }) {
  if (["dumbbell", "dumbbells", "goblet", "barbell"].includes(type)) {
    const p = poses[poseName] || poses.stand;
    const points = type === "goblet" ? [[90, 51]] : type === "barbell" ? [] : [[p.lh[0], p.lh[1]], [p.rh[0], p.rh[1]]];
    return <g className="exercise-art__weight">{type === "barbell" ? <><path d="M48 78 H132" /><path d="M53 69 V87 M127 69 V87" /></> : points.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><path d="M-7 0 H7 M-6 -4 V4 M6 -4 V4" /></g>)}</g>;
  }
  if (type === "chair") return <g className="exercise-art__equipment"><path d="M129 52 V93 H160 M129 73 H158 M136 93 V104 M155 93 V104" /></g>;
  if (type === "bench") return <g className="exercise-art__equipment"><path d="M50 72 H112 V80 H50 Z M58 80 V101 M104 80 V101" /></g>;
  if (type === "step") return <g className="exercise-art__equipment"><path d="M118 70 H163 V101 H118 Z M123 76 H158" /></g>;
  if (type === "wall") return <g className="exercise-art__equipment"><path d="M145 12 V105 M150 12 V105" /></g>;
  if (type === "band") return <g className="exercise-art__band"><path d="M62 48 Q90 28 118 48" /><circle cx="62" cy="48" r="2.5" /><circle cx="118" cy="48" r="2.5" /></g>;
  if (type === "mat") return <g className="exercise-art__equipment"><path d="M18 101 H162" /></g>;
  return null;
}

export default function ExercisePreview({ exercise, compact = false }) {
  const id = exercise?.libraryId || exercise?.id || findExercise(exercise?.name)?.id || "custom";
  const [startPose, endPose, equipment] = scenes[id] || scenesByMovement[exercise?.movement] || ["stand", "squatDown", "none"];
  const detail = equipmentLabels[equipment] || "Bodyweight";
  return <div className={`exercise-preview${compact ? " exercise-preview--compact" : ""}`} role="img" aria-label={`Animated ${exercise?.name || "exercise"} demonstration with start and finish positions`}>
    <svg viewBox="0 0 180 112" aria-hidden="true">
      <rect className="exercise-frame exercise-frame--start" x="3" y="4" width="75" height="94" rx="9" />
      <rect className="exercise-frame exercise-frame--finish" x="102" y="4" width="75" height="94" rx="9" />
      <g transform="translate(0 5) scale(.48 .86)"><path className="exercise-art__floor" d="M18 102 H162" /><Equipment type={equipment} poseName={startPose} /><Figure pose={startPose} /></g>
      <g transform="translate(92 5) scale(.48 .86)"><path className="exercise-art__floor" d="M18 102 H162" /><Equipment type={equipment} poseName={endPose} /><Figure pose={endPose} /></g>
      <path className="exercise-art__arrow" d="M81 48 H97 M91 43 L97 48 L91 53" />
      <text className="exercise-frame__label" x="40" y="110" textAnchor="middle">START</text>
      <text className="exercise-frame__label" x="140" y="110" textAnchor="middle">FINISH</text>
    </svg>
    <span>{`${detail} · follow the arrow`}</span>
  </div>;
}
