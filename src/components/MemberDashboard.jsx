import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { ASSESSMENT_FIELDS, calcAssessmentBMI, createDefaultAssessment, fetchMemberAssessments, getAssessmentBMICategory, getBodyFatStatus, saveMemberAssessment } from "../memberAssessments";
import { getMemberPhoto } from "../memberPhotos";
import ExerciseLibrary from "./ExerciseLibrary";
import ExercisePreview from "./ExercisePreview";

const UPI_ID = "919014944750@axlm";
const UPI_NAME = "Amatul Gaffar";
const UPI_NOTE = "Just4You Ladies Gym Fee";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function calcBMI(weight, height) {
  if (!weight || !height) return null;
  return (weight / ((height / 100) ** 2)).toFixed(1);
}

function getBMICategory(bmi) {
  if (bmi < 18.5) return { label: "Underweight", color: "#60a5fa", bg: "#eff6ff" };
  if (bmi < 25) return { label: "Normal", color: "#16a34a", bg: "#f0fdf4" };
  if (bmi < 30) return { label: "Overweight", color: "#d97706", bg: "#fffbeb" };
  return { label: "Obese", color: "#dc2626", bg: "#fef2f2" };
}

function getExpiryStatus(expiry) {
  if (!expiry) return null;
  const days = Math.ceil((new Date(expiry) - new Date()) / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: "Membership expired", color: "#dc2626", bg: "#fef2f2", detail: "Please contact your trainer to renew your membership." };
  if (days <= 3) return { label: `Membership ends in ${days} day${days === 1 ? "" : "s"}`, color: "#dc2626", bg: "#fef2f2", detail: "Renew soon to keep your access active." };
  if (days <= 7) return { label: `Membership ends in ${days} days`, color: "#d97706", bg: "#fffbeb", detail: "Your trainer can help you renew your plan." };
  return null;
}

function getUPILink(amount) {
  return `upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(UPI_NAME)}&am=${amount}&cu=INR&tn=${encodeURIComponent(UPI_NOTE)}`;
}

function getAssessmentReminder(latestAssessment) {
  if (!latestAssessment?.date) {
    return { title: "Your first assessment is due", detail: "Add your current measurements so you and your trainer can track your progress.", color: "#5a743a", bg: "#f3f7e9" };
  }
  const daysSinceAssessment = Math.floor((Date.now() - new Date(`${latestAssessment.date}T12:00:00`).getTime()) / (1000 * 60 * 60 * 24));
  if (daysSinceAssessment < 30) return null;
  return { title: "Your monthly assessment is due", detail: `Your last assessment was ${daysSinceAssessment} days ago. Add a new one to keep your progress up to date.`, color: "#d97706", bg: "#fffbeb" };
}

export default function MemberDashboard({ member, onLogout }) {
  const [weightHistory, setWeightHistory] = useState([]);
  const [assessment, setAssessment] = useState(() => createDefaultAssessment(member));
  const [assessmentHistory, setAssessmentHistory] = useState([]);
  const [assessmentMsg, setAssessmentMsg] = useState("");
  const [isAddingAssessment, setIsAddingAssessment] = useState(false);
  const [memberPhoto, setMemberPhoto] = useState(() => getMemberPhoto(member?.id));
  const [photoBroken, setPhotoBroken] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [paymentForm, setPaymentForm] = useState({
    amount: member?.fee_amount ? String(member.fee_amount) : "",
    package_type: member?.package_type || "Monthly",
  });
  const [paymentMsg, setPaymentMsg] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [tab, setTab] = useState("home");
  const [assignedWorkouts, setAssignedWorkouts] = useState([]);
  const [dietPlans, setDietPlans] = useState([]);
  const [dietDay, setDietDay] = useState(DAYS[new Date().getDay()]);
  const today = DAYS[new Date().getDay()];
  const workoutByDay = Object.fromEntries(assignedWorkouts.map((plan) => [plan.day_of_week, (plan.exercises || []).map((item) => ({ name: item.name, muscle: item.body_part || plan.body_part, sets: item.sets || "", movement: item.movement || "general", cue: item.cue || "Follow the demonstration slowly and ask your trainer to check your form." }))]));
  const todayWorkout = workoutByDay[today] || [];
  const bmi = calcBMI(member.weight, member.height);
  const category = bmi ? getBMICategory(parseFloat(bmi)) : null;
  const pct = bmi ? Math.min(Math.max((parseFloat(bmi) - 10) / 30, 0), 1) * 100 : 0;
  const expiry = getExpiryStatus(member.expiry_date);
  const firstName = (member.full_name || "Member").trim().split(/\s+/)[0] || "Member";

  useEffect(() => {
    if (!member?.id) {
      setWeightHistory([]);
      return;
    }

    supabase
      .from("weight_history")
      .select("*")
      .eq("member_id", member.id)
      .order("recorded_at", { ascending: false })
      .then(({ data }) => setWeightHistory(data || []));

    supabase
      .from("upi_payments")
      .select("*")
      .eq("member_id", member.id)
      .order("submitted_at", { ascending: false })
      .then(({ data }) => setPaymentHistory(data || []));

    supabase.from("member_workout_plans").select("day_of_week,body_part,exercises").eq("member_id", member.id).then(({ data }) => setAssignedWorkouts(data || []));
    supabase.from("member_diet_plans").select("goal,day_of_week,meals,notes,updated_at").eq("member_id", member.id).then(({ data }) => setDietPlans(data || []));

    fetchMemberAssessments(member)
      .then((history) => {
        setAssessmentHistory(history);
        setAssessment(history[0] || createDefaultAssessment(member));
        setAssessmentMsg("");
        setIsAddingAssessment(false);
      })
      .catch((error) => {
        setAssessmentHistory([]);
        setAssessment(createDefaultAssessment(member));
        setAssessmentMsg(`error:${error.message}`);
      });
  }, [member]);

  useEffect(() => {
    setAssessment(createDefaultAssessment(member));
    setAssessmentHistory([]);
    setAssessmentMsg("");
    setIsAddingAssessment(false);
    setMemberPhoto(getMemberPhoto(member?.id));
    setPhotoBroken(false);
    setPaymentForm({
      amount: member?.fee_amount ? String(member.fee_amount) : "",
      package_type: member?.package_type || "Monthly",
    });
    setPaymentMsg("");
  }, [member]);

  const assessmentBMI = calcAssessmentBMI(assessment.height, assessment.weight);
  const assessmentBMICategory = getAssessmentBMICategory(assessmentBMI);
  const bodyFatStatus = getBodyFatStatus(assessment.bodyFat);
  const latestPayment = paymentHistory[0] || null;
  const effectivePaymentStatus = latestPayment?.status || member.payment_status || "not submitted";
  const effectiveLastPaymentAmount = latestPayment?.amount || member.last_payment_amount || null;
  const olderAssessments = assessmentHistory.filter((entry) => entry.id !== assessment.id);
  const isViewingPreviousAssessment = assessmentHistory.length > 0 && assessment.id !== assessmentHistory[0]?.id;
  const dietPlan = dietPlans.find((entry) => entry.day_of_week === dietDay) || null;
  const paymentAmount = Number.parseFloat(paymentForm.amount || member?.fee_amount || "0");
  const assessmentReminder = getAssessmentReminder(assessmentHistory[0]);

  function viewAssessmentRecord(entry) {
    setAssessment(entry);
    setAssessmentMsg("");
    setIsAddingAssessment(false);
  }

  function startMemberAssessment() {
    setAssessment(createDefaultAssessment(member, assessmentHistory[0] || assessment));
    setAssessmentMsg("");
    setIsAddingAssessment(true);
  }

  function updateMemberAssessmentField(key, value) {
    setAssessment((current) => ({ ...current, [key]: value }));
  }

  async function saveMemberAssessmentRecord() {
    try {
      const nextHistory = await saveMemberAssessment(member.id, assessment, member);
      const savedAssessment = nextHistory.find((entry) => entry.id === assessment.id) || nextHistory[0] || assessment;
      setAssessmentHistory(nextHistory);
      setAssessment(savedAssessment);
      setAssessmentMsg("success");
      setIsAddingAssessment(false);
    } catch (error) {
      setAssessmentMsg(`error:${error.message || "Could not save your assessment."}`);
    }
  }

  async function submitPayment() {
    setPaymentMsg("");
    const amount = Number.parseFloat(paymentForm.amount || "0");
    if (!amount || amount <= 0) {
      setPaymentMsg("error:Please enter a valid payment amount.");
      return;
    }

    setPaymentLoading(true);
    const payload = {
      member_id: member.id,
      gym_id: member.gym_id || null,
      member_name: member.full_name,
      amount,
      package_type: paymentForm.package_type || member.package_type || "Monthly",
      status: "pending",
    };

    const { data, error } = await supabase.from("upi_payments").insert([payload]).select();
    if (error) {
      setPaymentMsg(`error:${error.message}`);
    } else {
      setPaymentHistory((current) => [...(data || []), ...current]);
      setPaymentMsg("success");
    }
    setPaymentLoading(false);
  }

  const card = {
    background: "#fff",
    border: "1px solid #d8d4bf",
    borderRadius: 16,
    padding: "20px",
    marginBottom: 14,
    boxShadow: "0 2px 12px rgba(93,112,68,0.08)",
  };

  const tabBtn = (active) => ({
    padding: "9px 16px",
    borderRadius: 10,
    border: "none",
    background: active ? "linear-gradient(135deg,#9cb804,#5a743a)" : "#f3f7e9",
    color: active ? "#fff" : "#6d705f",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 13,
    whiteSpace: "nowrap",
  });

  return (
    <div style={{ minHeight: "100vh", background: "#f7f5eb", fontFamily: "'Segoe UI',sans-serif", color: "#1e1030" }}>
      <style>{`
        @media(max-width:768px){
          .stats-3{grid-template-columns:1fr 1fr 1fr!important}
          .payment-qr-grid{grid-template-columns:1fr!important}
        }
      `}</style>

      <div style={{ background: "#fff", borderBottom: "1px solid #d8d4bf", padding: "0 16px", display: "flex", justifyContent: "space-between", alignItems: "center", height: 60, boxShadow: "0 2px 12px rgba(93,112,68,0.08)", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 24 }}>🌸</span>
          <div>
            <h1 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: "#5a743a" }}>Just4You Ladies Gym</h1>
            <p style={{ margin: 0, fontSize: 10, color: "#6d705f" }}>Hi, {firstName}! 💪</p>
          </div>
        </div>
        <button onClick={onLogout} style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid #d8d4bf", background: "#fff", color: "#6d705f", fontWeight: 600, cursor: "pointer", fontSize: 13 }}>Logout</button>
      </div>

      <nav aria-label="Member dashboard" style={{ background: "#fff", borderBottom: "1px solid #d8d4bf", padding: "10px 16px", display: "flex", gap: 8, overflowX: "auto", position: "sticky", top: 60, zIndex: 40 }}>
        <button aria-pressed={tab === "home"} onClick={() => setTab("home")} style={tabBtn(tab === "home")}>🏠 Home</button>
        <button aria-pressed={tab === "bmi"} onClick={() => setTab("bmi")} style={tabBtn(tab === "bmi")}>⚖️ Progress</button>
        <button aria-pressed={tab === "payments"} onClick={() => setTab("payments")} style={tabBtn(tab === "payments")}>💳 Payments</button>
        <button aria-pressed={tab === "workout"} onClick={() => setTab("workout")} style={tabBtn(tab === "workout")}>🏋️ Workout</button>
        <button aria-pressed={tab === "diet"} onClick={() => setTab("diet")} style={tabBtn(tab === "diet")}>🥗 Diet plan</button>
      </nav>

      <div style={{ maxWidth: 860, margin: "0 auto", padding: "20px 16px" }}>
        {tab === "home" && (
          <div>
            {expiry && (
              <div style={{ ...card, background: expiry.bg, border: `1px solid ${expiry.color}33`, marginBottom: 12 }}>
                <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 800, color: expiry.color }}>{expiry.label}</p>
                <p style={{ margin: 0, fontSize: 12, color: "#6d705f" }}>{expiry.detail}</p>
              </div>
            )}

            {assessmentReminder && (
              <div style={{ ...card, background: assessmentReminder.bg, border: `1px solid ${assessmentReminder.color}33`, marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <p style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 800, color: assessmentReminder.color }}>{assessmentReminder.title}</p>
                  <p style={{ margin: 0, fontSize: 12, color: "#6d705f" }}>{assessmentReminder.detail}</p>
                </div>
                <button onClick={startMemberAssessment} style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: assessmentReminder.color, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Add assessment</button>
              </div>
            )}

            <div style={{ ...card, background: "linear-gradient(135deg,#9cb804,#5a743a)", color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ margin: "0 0 4px", fontSize: 22 }}>Hello, {firstName}! 🌸</h2>
                <p style={{ margin: "0 0 8px", opacity: 0.85, fontSize: 13 }}>Ready to crush today&apos;s workout?</p>
                {member.goal && <span style={{ background: "rgba(255,255,255,0.2)", padding: "3px 12px", borderRadius: 20, fontSize: 12 }}>🎯 {member.goal}</span>}
                {member.package_type && <span style={{ background: "rgba(255,255,255,0.2)", padding: "3px 12px", borderRadius: 20, fontSize: 12, marginLeft: 6 }}>📦 {member.package_type}</span>}
              </div>
              {memberPhoto && !photoBroken ? (
                <img src={memberPhoto} alt={firstName} onError={() => setPhotoBroken(true)} style={{ width: 78, height: 78, borderRadius: "50%", objectFit: "cover", border: "3px solid rgba(255,255,255,0.3)" }} />
              ) : (
                <div style={{ fontSize: 56, opacity: 0.2 }}>💪</div>
              )}
            </div>

            <div className="stats-3" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
              {[["📏", "Height", member.height ? `${member.height} cm` : "—", "#eff6ff"], ["⚖️", "Weight", member.weight ? `${member.weight} kg` : "—", "#f5f0ff"], ["🔢", "BMI", bmi || "—", category ? category.bg : "#f5f0ff"]].map(([icon, label, value, bg]) => (
                <div key={label} style={{ ...card, textAlign: "center", marginBottom: 0, background: bg, padding: 14 }}>
                  <div style={{ fontSize: 22, marginBottom: 6 }}>{icon}</div>
                  <p style={{ margin: "0 0 2px", color: "#6d705f", fontSize: 10, fontWeight: 600 }}>{label}</p>
                  <p style={{ margin: 0, fontWeight: 800, fontSize: 18, color: "#1e1030" }}>{value}</p>
                </div>
              ))}
            </div>

            <div style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>💪 Today — {today}</h3>
                <button onClick={() => setTab("workout")} style={{ background: "none", border: "none", color: "#526313", fontWeight: 600, cursor: "pointer", fontSize: 13 }}>See all →</button>
              </div>
              {todayWorkout.slice(0, 3).map((workout, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderBottom: i < 2 ? "1px solid #f5f0ff" : "none" }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: "#f3f7e9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🏋️</div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: "0 0 2px", fontWeight: 600, fontSize: 14 }}>{workout.name}</p>
                    <p style={{ margin: 0, color: "#6d705f", fontSize: 11 }}>{workout.muscle}</p>
                  </div>
                  <span style={{ background: "#f3f7e9", color: "#526313", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{workout.sets}</span>
                </div>
              ))}
            </div>

            <div style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
                <div>
                  <h3 style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700 }}>Assessment Sheet</h3>
                  <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>{isAddingAssessment ? "Add your measurements to create a new assessment record." : isViewingPreviousAssessment ? "Viewing a previous assessment. Members can view all saved records." : "Your newest assessment shows first. You can add a new record anytime."}</p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {assessment.date && <span style={{ background: "#f3f7e9", color: "#5a743a", padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{assessment.date}</span>}
                  {!isAddingAssessment && <button onClick={startMemberAssessment} style={{ padding: "5px 10px", borderRadius: 8, border: "none", background: "#5a743a", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 11 }}>New assessment</button>}
                  {isViewingPreviousAssessment && <button onClick={() => viewAssessmentRecord(assessmentHistory[0])} style={{ padding: "5px 10px", borderRadius: 8, border: "1px solid #d8d4bf", background: "#fff", color: "#5a743a", fontWeight: 700, cursor: "pointer", fontSize: 11 }}>Latest record</button>}
                </div>
              </div>

              {assessmentMsg.startsWith("error:") ? (
                <p style={{ color: "#dc2626", fontSize: 13 }}>{assessmentMsg.replace("error:", "")}</p>
              ) : isAddingAssessment ? (
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    {ASSESSMENT_FIELDS.filter((field) => field.key !== "remarks").map((field) => (
                      <div key={field.key} style={field.key === "profileNote" ? { gridColumn: "1 / -1" } : null}>
                        <label style={{ display: "block", marginBottom: 5, color: "#6d705f", fontSize: 11, fontWeight: 700 }}>{field.label}</label>
                        <input type={field.type} step={field.step} value={assessment[field.key] || ""} onChange={(event) => updateMemberAssessmentField(field.key, event.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: "10px 11px", borderRadius: 8, border: "1px solid #d8d4bf", color: "#1e1030", fontSize: 13 }} />
                      </div>
                    ))}
                  </div>
                  <p style={{ margin: "0 0 12px", color: "#6d705f", fontSize: 11 }}>Trainer remarks can only be added by your trainer.</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button onClick={saveMemberAssessmentRecord} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: "#5a743a", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Save assessment</button>
                    <button onClick={() => viewAssessmentRecord(assessmentHistory[0] || createDefaultAssessment(member))} style={{ padding: "9px 14px", borderRadius: 8, border: "1px solid #d8d4bf", background: "#fff", color: "#5a743a", fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Cancel</button>
                  </div>
                </div>
              ) : !assessmentHistory.length ? (
                <p style={{ color: "#6d705f", fontSize: 13 }}>No assessments saved yet. Select New assessment to add your first record.</p>
              ) : (
                <>
                  {assessmentMsg === "success" && <p style={{ margin: "0 0 12px", color: "#166534", fontSize: 13, fontWeight: 700 }}>Your assessment was saved and is now visible to your trainer.</p>}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    {[
                      ["Body Fat", assessment.bodyFat ? `${assessment.bodyFat}%` : "-", bodyFatStatus],
                      ["Visceral Fat", assessment.visceralFat ? `${assessment.visceralFat}%` : "-", null],
                      ["BMR", assessment.bmr ? `${assessment.bmr} kcal` : "-", null],
                      ["Assessment BMI", assessmentBMI || "-", assessmentBMICategory],
                      ["Body Age", assessment.bodyAge || "-", null],
                      ["Skeletal Muscle", assessment.skeletalMuscle ? `${assessment.skeletalMuscle}%` : "-", null],
                    ].map(([label, value, status]) => (
                      <div key={label} style={{ background: "#f3f7e9", border: "1px solid #d8d4bf", borderRadius: 14, padding: 12 }}>
                        <p style={{ margin: "0 0 4px", color: "#6d705f", fontSize: 11, fontWeight: 700 }}>{label}</p>
                        <p style={{ margin: 0, color: "#1e1030", fontSize: 16, fontWeight: 800 }}>{value}</p>
                        {status && <span style={{ display: "inline-block", marginTop: 8, background: status.bg, color: status.color, padding: "3px 9px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>{status.label}</span>}
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "grid", gap: 10 }}>
                    {ASSESSMENT_FIELDS.filter((field) => ["trunkFat", "profileNote", "remarks"].includes(field.key)).map((field) => (
                      <div key={field.key} style={{ background: "#f3f7e9", border: "1px solid #d8d4bf", borderRadius: 14, padding: 12 }}>
                        <p style={{ margin: "0 0 6px", color: "#6d705f", fontSize: 11, fontWeight: 700 }}>{field.label}</p>
                        <p style={{ margin: 0, color: "#1e1030", fontSize: 13, lineHeight: 1.6 }}>
                          {assessment[field.key] ? (field.key === "trunkFat" ? `${assessment[field.key]}%` : assessment[field.key]) : "-"}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: 14, background: "#f3f7e9", border: "1px solid #d8d4bf", borderRadius: 14, padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: olderAssessments.length ? 10 : 0, flexWrap: "wrap" }}>
                      <p style={{ margin: 0, color: "#5a743a", fontSize: 12, fontWeight: 800 }}>Assessment Timeline</p>
                      <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>{assessmentHistory.length} total record{assessmentHistory.length === 1 ? "" : "s"}</p>
                    </div>
                    {olderAssessments.length === 0 ? (
                      <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Older monthly assessments will appear here as your trainer adds them.</p>
                    ) : (
                      <div style={{ display: "grid", gap: 8 }}>
                        {olderAssessments.map((entry) => {
                          const entryBMI = calcAssessmentBMI(entry.height, entry.weight);
                          return (
                            <button key={entry.id} onClick={() => viewAssessmentRecord(entry)} style={{ width: "100%", textAlign: "left", background: "#fff", border: "1px solid #d8d4bf", borderRadius: 12, padding: 12, cursor: "pointer" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
                                <p style={{ margin: 0, color: "#1e1030", fontSize: 13, fontWeight: 800 }}>{entry.date || "Undated assessment"}</p>
                                <span style={{ background: "#f3f7e9", color: "#5a743a", padding: "4px 10px", borderRadius: 999, fontSize: 10, fontWeight: 700 }}>View full record</span>
                              </div>
                              <p style={{ margin: 0, color: "#6d705f", fontSize: 12, lineHeight: 1.6 }}>
                                Weight {entry.weight || "-"} kg • Body Fat {entry.bodyFat || "-"}% • BMI {entryBMI || "-"}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {tab === "bmi" && (
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>⚖️ BMI & Weight</h2>
            <p style={{ color: "#6d705f", marginBottom: 20 }}>Track your fitness progress</p>
            <div style={card}>
              <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>Your Current BMI</h3>
              {bmi && category ? (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <div>
                      <span style={{ fontSize: 48, fontWeight: 900, color: category.color }}>{bmi}</span>
                      <p style={{ margin: "4px 0 0", color: "#6d705f", fontSize: 12 }}>Body Mass Index</p>
                    </div>
                    <span style={{ background: category.bg, color: category.color, padding: "6px 16px", borderRadius: 20, fontSize: 13, fontWeight: 700 }}>{category.label}</span>
                  </div>
                  <div style={{ height: 10, background: "#f5f0ff", borderRadius: 6, overflow: "hidden", marginBottom: 6 }}>
                    <div style={{ width: `${pct}%`, height: "100%", background: `linear-gradient(90deg,#9cb804,${category.color})`, borderRadius: 6 }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#9a9b83" }}>
                    <span>&lt;18.5</span><span>18.5–25</span><span>25–30</span><span>&gt;30</span>
                  </div>
                </div>
              ) : (
                <p style={{ color: "#6d705f" }}>BMI not available. Contact your trainer.</p>
              )}
            </div>

            <div style={card}>
              <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>📈 Weight History</h3>
              {weightHistory.length === 0 ? (
                <p style={{ color: "#6d705f", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No weight history yet.</p>
              ) : (
                weightHistory.map((entry, i) => (
                  <div key={entry.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #f5f0ff" }}>
                    <span style={{ color: "#6d705f", fontSize: 13 }}>{entry.recorded_at}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 15, color: i === 0 ? "#526313" : "#1e1030" }}>{entry.weight} kg</span>
                      {i === 0 && <span style={{ background: "#f3f7e9", color: "#526313", fontSize: 10, padding: "2px 8px", borderRadius: 20, fontWeight: 600 }}>Latest</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "workout" && (
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>🏋️ Today&apos;s Workout</h2>
            <p style={{ color: "#6d705f", marginBottom: 20 }}>{today} — Let&apos;s go! 💪</p>
            <div style={{ display: "grid", gap: 10, marginBottom: 28 }}>
              {todayWorkout.map((workout, i) => (
                <div key={i} style={{ ...card, display: "flex", alignItems: "center", gap: 14, marginBottom: 0 }}>
                  <div style={{ width: 86, flexShrink: 0 }}><ExercisePreview exercise={workout} compact /></div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: "0 0 3px", fontWeight: 700, fontSize: 15 }}>{workout.name}</p>
                    <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>{workout.muscle}</p>
                    <p style={{ margin: "5px 0 0", color: "#565c4d", fontSize: 11, lineHeight: 1.45 }}>{workout.cue}</p>
                  </div>
                  <span style={{ background: "#f3f7e9", color: "#526313", padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{workout.sets}</span>
                </div>
              ))}
              {!todayWorkout.length && <div style={card}><p style={{ margin: 0, color: "#6d705f" }}>Your workout plan will appear here when your trainer adds it.</p></div>}
            </div>

            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>📅 Weekly Schedule</h3>
            <div style={{ display: "grid", gap: 8 }}>
              {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => (
                <div key={day} style={{ ...card, marginBottom: 0, padding: "12px 16px", border: day === today ? "2px solid #9cb804" : "1px solid #d8d4bf", background: day === today ? "#f3f7e9" : "#fff" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontWeight: day === today ? 800 : 600, color: day === today ? "#5a743a" : "#1e1030", fontSize: 14 }}>
                      {day === today ? "👉 " : ""}{day}
                      {day === today && <span style={{ marginLeft: 8, background: "#9cb804", color: "#fff", fontSize: 10, padding: "2px 8px", borderRadius: 20 }}>Today</span>}
                    </span>
                    <span style={{ color: "#6d705f", fontSize: 11 }}>{workoutByDay[day]?.map((workout) => workout.name).slice(0, 2).join(", ") || "Rest / no plan"}</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 24 }}><ExerciseLibrary title="Browse the exercise library" assignedExercises={assignedWorkouts.flatMap((plan) => plan.exercises || [])} /></div>
          </div>
        )}

        {tab === "diet" && (
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>🥗 Your diet plan</h2>
            <p style={{ color: "#6d705f", marginBottom: 16 }}>Your personalized weekly plan from the gym owner.</p>
            <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14 }}>{DAYS.map((day) => <button key={day} onClick={() => setDietDay(day)} style={tabBtn(dietDay === day)}>{day}</button>)}</div>
            <div style={card}>
              {dietPlan ? <><p style={{ margin: "0 0 14px", color: "#5a743a", fontWeight: 800 }}>{dietDay} · Goal: {dietPlan.goal || "Personal plan"}</p>{(dietPlan.meals || []).map((meal) => <div key={meal.name} style={{ padding: "12px 0", borderBottom: "1px solid #f1ebfb" }}><strong>{meal.name}</strong><p style={{ margin: "4px 0 0", color: "#6d705f" }}>{meal.description}</p></div>)}{dietPlan.notes && <p style={{ marginBottom: 0, color: "#6d705f" }}>{dietPlan.notes}</p>}</> : <p style={{ margin: 0, color: "#6d705f" }}>No diet plan is set for {dietDay} yet.</p>}
            </div>
          </div>
        )}

        {tab === "payments" && (
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>💳 UPI Payment</h2>
            <p style={{ color: "#6d705f", marginBottom: 20 }}>Submit your payment for trainer confirmation.</p>

            <div style={card}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                {[
                  ["Current Package", member.package_type || paymentForm.package_type || "-", "#f3f7e9"],
                  ["Suggested Fee", member.fee_amount ? `Rs. ${Number(member.fee_amount).toLocaleString("en-IN")}` : "Enter amount", "#f5f0ff"],
                  ["Payment Status", effectivePaymentStatus, effectivePaymentStatus === "confirmed" ? "#f0fdf4" : "#fff7ed"],
                  ["Last Payment", effectiveLastPaymentAmount ? `Rs. ${Number(effectiveLastPaymentAmount).toLocaleString("en-IN")}` : "-", "#eff6ff"],
                ].map(([label, value, bg]) => (
                  <div key={label} style={{ background: bg, border: "1px solid #d8d4bf", borderRadius: 14, padding: 12 }}>
                    <p style={{ margin: "0 0 4px", color: "#6d705f", fontSize: 11, fontWeight: 700 }}>{label}</p>
                    <p style={{ margin: 0, color: "#1e1030", fontSize: 15, fontWeight: 800 }}>{value}</p>
                  </div>
                ))}
              </div>

              <div style={{ background: "#f3f7e9", border: "1px solid #d8d4bf", borderRadius: 16, padding: 16, marginBottom: 14 }}>
                <div className="payment-qr-grid" style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: 16, alignItems: "center" }}>
                  <div style={{ background: "#fff", border: "1px solid #ded7c2", borderRadius: 16, padding: 12, textAlign: "center" }}>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(getUPILink(paymentAmount > 0 ? paymentAmount : 0))}`}
                      alt="Member payment QR"
                      style={{ width: "100%", maxWidth: 180, borderRadius: 12, display: "block", margin: "0 auto 10px" }}
                    />
                    <p style={{ margin: 0, color: "#6d705f", fontSize: 11, fontWeight: 700 }}>SCAN TO PAY</p>
                  </div>
                  <div>
                    <p style={{ margin: "0 0 6px", color: "#6b704f", fontSize: 12, fontWeight: 800, letterSpacing: 0.6 }}>UPI PAYMENT QR</p>
                    <h3 style={{ margin: "0 0 8px", color: "#1e1030", fontSize: 18, fontWeight: 800 }}>Pay first, then submit below</h3>
                    <p style={{ margin: "0 0 12px", color: "#6d705f", fontSize: 13, lineHeight: 1.6 }}>
                      Scan this QR with any UPI app. The QR updates to the amount you enter below so members can pay the exact fee.
                    </p>
                    <p style={{ margin: "0 0 6px", color: "#1e1030", fontSize: 13 }}><strong>UPI ID:</strong> {UPI_ID}</p>
                    <p style={{ margin: "0 0 12px", color: "#1e1030", fontSize: 13 }}><strong>Name:</strong> {UPI_NAME}</p>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <a
                        href={getUPILink(paymentAmount > 0 ? paymentAmount : 0)}
                        style={{ padding: "10px 16px", borderRadius: 12, background: "#e8e2cf", color: "#5a743a", textDecoration: "none", fontWeight: 800, fontSize: 13 }}
                      >
                        Open UPI App
                      </a>
                      <span style={{ padding: "10px 14px", borderRadius: 12, background: "#fff", border: "1px solid #d8d4bf", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>
                        Amount: Rs. {Number(paymentAmount > 0 ? paymentAmount : 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <label style={{ fontSize: 12, fontWeight: 700, color: "#6b704f", display: "block", marginBottom: 6 }}>PACKAGE TYPE</label>
              <select value={paymentForm.package_type} onChange={(e) => setPaymentForm((current) => ({ ...current, package_type: e.target.value }))} style={{ width: "100%", padding: "13px 16px", borderRadius: 12, border: "2px solid #d8d4bf", background: "#fff", color: "#1e1030", fontSize: 14, boxSizing: "border-box", marginBottom: 12 }}>
                <option value="Monthly">Monthly</option>
                <option value="3 Months">3 Months</option>
                <option value="Protein Package">Protein Package</option>
                <option value="Personal Trainer">Personal Trainer</option>
              </select>

              <label style={{ fontSize: 12, fontWeight: 700, color: "#6b704f", display: "block", marginBottom: 6 }}>AMOUNT</label>
              <input type="number" min="1" value={paymentForm.amount} onChange={(e) => setPaymentForm((current) => ({ ...current, amount: e.target.value }))} placeholder="Enter paid amount" style={{ width: "100%", padding: "13px 16px", borderRadius: 12, border: "2px solid #d8d4bf", background: "#fff", color: "#1e1030", fontSize: 14, boxSizing: "border-box", marginBottom: 12 }} />

              {paymentMsg === "success" && <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 12, padding: "12px 14px", marginBottom: 12, color: "#166534", fontSize: 13 }}>Payment submitted successfully. Your trainer will confirm it soon.</div>}
              {paymentMsg.startsWith("error:") && <div style={{ background: "#fff0f0", border: "1px solid #fca5a5", borderRadius: 12, padding: "12px 14px", marginBottom: 12, color: "#dc2626", fontSize: 13 }}>{paymentMsg.replace("error:", "")}</div>}

              <button onClick={submitPayment} disabled={paymentLoading} style={{ padding: "12px 18px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#9cb804,#5a743a)", color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 14 }}>
                {paymentLoading ? "Submitting..." : "Submit UPI Payment"}
              </button>
            </div>

            <div style={card}>
              <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>Recent Payment Requests</h3>
              {paymentHistory.length === 0 ? (
                <p style={{ color: "#6d705f", fontSize: 13 }}>No payment submissions yet.</p>
              ) : (
                paymentHistory.map((payment) => (
                  <div key={payment.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", borderBottom: "1px solid #f5f0ff" }}>
                    <div>
                      <p style={{ margin: "0 0 3px", fontWeight: 700, fontSize: 14 }}>{payment.package_type}</p>
                      <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>{payment.submitted_at ? new Date(payment.submitted_at).toLocaleString("en-IN") : "-"}</p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ margin: "0 0 3px", fontWeight: 800, fontSize: 14, color: "#1e1030" }}>Rs. {Number(payment.amount || 0).toLocaleString("en-IN")}</p>
                      <span style={{ background: payment.status === "confirmed" ? "#f0fdf4" : payment.status === "rejected" ? "#fef2f2" : "#fff7ed", color: payment.status === "confirmed" ? "#16a34a" : payment.status === "rejected" ? "#dc2626" : "#d97706", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, textTransform: "capitalize" }}>{payment.status || "pending"}</span>
                    </div>
                  </div>
                ))
              )}
              {latestPayment?.status === "pending" && <p style={{ margin: "12px 0 0", color: "#6d705f", fontSize: 12 }}>Your latest payment is waiting for trainer confirmation.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
