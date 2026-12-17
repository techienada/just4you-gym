import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";
import { ASSESSMENT_FIELDS, calcAssessmentBMI, createDefaultAssessment, fetchMemberAssessments, getAssessmentBMICategory, getBodyFatStatus, saveMemberAssessment } from "../memberAssessments";
import { getMemberPhoto, removeMemberPhoto, saveMemberPhoto } from "../memberPhotos";
import { parseTeaNotes, updateTeaNotesPaymentStatus } from "../teaOrderMeta";
import OwnerFeatures from "./OwnerFeatures";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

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

function getPackageStyle(pkg) {
  if (!pkg) return { color: "#6d705f", bg: "#f5f0ff" };
  if (pkg === "Protein Package") return { color: "#16a34a", bg: "#f0fdf4" };
  if (pkg === "3 Months") return { color: "#5a743a", bg: "#edf3e2" };
  return { color: "#526313", bg: "#f3f7e9" };
}

function getFeeStatus(member) {
  if (member.fee_status === "paid") return { label: "Paid", color: "#16a34a", bg: "#f0fdf4" };
  return { label: "Unpaid", color: "#dc2626", bg: "#fef2f2" };
}

function getExpiryStatus(expiry) {
  if (!expiry) return null;
  const days = Math.ceil((new Date(expiry) - new Date()) / (1000 * 60 * 60 * 24));
  if (days < 0) return { label: "Expired", color: "#dc2626", bg: "#fef2f2" };
  if (days <= 7) return { label: `Expires in ${days}d`, color: "#d97706", bg: "#fffbeb" };
  return { label: `${days}d left`, color: "#16a34a", bg: "#f0fdf4" };
}

function getRenewalDays(expiry) {
  if (!expiry) return null;
  return Math.ceil((new Date(expiry) - new Date()) / (1000 * 60 * 60 * 24));
}

function formatRenewalTiming(days) {
  if (days === null || days === undefined) return "No expiry date";
  if (days < 0) return `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`;
  if (days === 0) return "Expires today";
  return `Expires in ${days} day${days === 1 ? "" : "s"}`;
}

function orderStatusStyle(status) {
  if (status === "delivered") return { color: "#16a34a", bg: "#f0fdf4" };
  if (status === "confirmed") return { color: "#2563eb", bg: "#eff6ff" };
  if (status === "packed") return { color: "#d97706", bg: "#fffbeb" };
  if (status === "cancelled") return { color: "#dc2626", bg: "#fef2f2" };
  return { color: "#5a743a", bg: "#f3f7e9" };
}

function whatsappLink(phone, message) {
  const clean = (phone || "").replace(/\D/g, "");
  const number = clean.startsWith("91") ? clean : `91${clean}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function membershipReminderMessage(member) {
  return `Hi ${member.full_name}, this is Just4You Ladies Gym. Your membership is ending soon. Please contact us to renew your plan and continue your workouts.`;
}

function createMemberEditForm(member = {}) {
  return {
    full_name: member.full_name || "",
    phone: member.phone || "",
    age: member.age ?? "",
    height: member.height ?? "",
    weight: member.weight ?? "",
    goal: member.goal || "",
    fee_amount: member.fee_amount ?? "",
    expiry_date: member.expiry_date || "",
    fee_status: member.fee_status || "unpaid",
    package_type: member.package_type || "",
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-IN");
}

function formatMonthInput(date) {
  if (!date) return "";
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(monthValue) {
  if (!monthValue) return "All months";
  return new Date(`${monthValue}-01T00:00:00`).toLocaleString("en-IN", { month: "long", year: "numeric" });
}

function getMonthEndDate(monthValue) {
  if (!monthValue) return "";
  const [year, month] = monthValue.split("-").map(Number);
  if (!year || !month) return "";
  const lastDay = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

function getPreviousMonthInput() {
  const date = new Date();
  return formatMonthInput(new Date(date.getFullYear(), date.getMonth() - 1, 1));
}

function printHtmlDocument(title, bodyHtml) {
  const printWindow = window.open("", "_blank", "width=960,height=760");
  if (!printWindow) return false;

  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: 'Segoe UI', sans-serif; margin: 24px; color: #1e1030; }
          h1 { margin: 0 0 6px; font-size: 26px; }
          h2 { margin: 0 0 8px; font-size: 18px; }
          p { margin: 0 0 8px; }
          .muted { color: #6b5f86; font-size: 12px; }
          .card { border: 1px solid #d8d4bf; border-radius: 14px; padding: 16px; margin-bottom: 16px; break-inside: avoid; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; margin-top: 14px; }
          .row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #f1ebfb; }
          .label { color: #6d705f; font-size: 12px; }
          .value { font-weight: 600; font-size: 12px; text-align: right; }
          .pill { display: inline-block; padding: 6px 10px; border-radius: 999px; background: #f3f7e9; color: #5a743a; font-size: 12px; font-weight: 700; margin-right: 8px; }
          .notes { margin-top: 12px; padding: 12px; border-radius: 12px; background: #f3f7e9; border: 1px solid #d8d4bf; }
          .total { font-size: 18px; font-weight: 800; color: #5a743a; }
          @media print {
            body { margin: 12px; }
          }
        </style>
      </head>
      <body>
        ${bodyHtml}
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  return true;
}

function renderTeaOrderPrintCard(order, paymentStatus) {
  return `
    <div class="card">
      <h2>${escapeHtml(order.product_name || "Tea Order")}</h2>
      <p>${escapeHtml(order.customer_name || "-")} • ${escapeHtml(order.phone || "-")}</p>
      <div style="margin: 10px 0 2px;">
        <span class="pill">Status: ${escapeHtml(order.status || "new")}</span>
        <span class="pill">Payment: ${escapeHtml(paymentStatus || "pending")}</span>
      </div>
      <div class="grid">
        <div>
          <div class="row"><span class="label">Product ID</span><span class="value">${escapeHtml(order.product_id || "-")}</span></div>
          <div class="row"><span class="label">Quantity</span><span class="value">${escapeHtml(order.quantity || 0)}</span></div>
          <div class="row"><span class="label">Payment Method</span><span class="value">${escapeHtml((order.payment_method || "upi").toUpperCase())}</span></div>
          <div class="row"><span class="label">COD Charge</span><span class="value">Rs. ${escapeHtml(Number(order.cod_extra_charge || 0).toLocaleString("en-IN"))}</span></div>
        </div>
        <div>
          <div class="row"><span class="label">Ordered On</span><span class="value">${escapeHtml(formatDateTime(order.ordered_on))}</span></div>
          <div class="row"><span class="label">Created</span><span class="value">${escapeHtml(formatDateTime(order.created_at))}</span></div>
          <div class="row"><span class="label">Address</span><span class="value">${escapeHtml(order.address || "-")}</span></div>
          <div class="row"><span class="label">Total</span><span class="value total">Rs. ${escapeHtml(Number(order.total_amount || 0).toLocaleString("en-IN"))}</span></div>
        </div>
      </div>
      ${order.notes ? `<div class="notes"><p class="label">Customer Notes</p><p>${escapeHtml(order.notes)}</p></div>` : ""}
    </div>
  `;
}

const TRAINER_THEMES = {
  lavender: {
    label: "Olive & Cream",
    page: "#f7f5eb",
    primary: "#5a743a",
    primarySoft: "#f3f7e9",
    primaryMid: "#9cb804",
    border: "#d8d4bf",
    text: "#1e1030",
    muted: "#6d705f",
  },
  rose: {
    label: "Rose",
    page: "#fff7fb",
    primary: "#be185d",
    primarySoft: "#fce7f3",
    primaryMid: "#ec4899",
    border: "#fbcfe8",
    text: "#2a1020",
    muted: "#8a5b74",
  },
  teal: {
    label: "Teal",
    page: "#f0fdfa",
    primary: "#0f766e",
    primarySoft: "#ccfbf1",
    primaryMid: "#14b8a6",
    border: "#99f6e4",
    text: "#102a27",
    muted: "#527a75",
  },
  gold: {
    label: "Gold",
    page: "#fffbeb",
    primary: "#b45309",
    primarySoft: "#fef3c7",
    primaryMid: "#f59e0b",
    border: "#fde68a",
    text: "#2b1d0b",
    muted: "#806a45",
  },
};

const styles = {
  card: {
    background: "#fff",
    border: "1px solid #d8d4bf",
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    boxShadow: "0 2px 12px rgba(93,112,68,0.08)",
  },
  input: {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 10,
    border: "2px solid #d8d4bf",
    background: "#fff",
    color: "#1e1030",
    fontSize: 14,
    boxSizing: "border-box",
    marginBottom: 12,
    fontFamily: "inherit",
  },
  navGroup: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    padding: 6,
    borderRadius: 12,
    background: "#fff",
    border: "1px solid var(--trainer-border)",
    boxShadow: "0 8px 24px var(--trainer-shadow)",
  },
  navBtn: (active, danger) => ({
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid",
    borderColor: danger ? (active ? "#dc2626" : "#fecaca") : active ? "var(--trainer-primary)" : "transparent",
    background: danger
      ? active
        ? "linear-gradient(135deg,#ef4444,#dc2626)"
        : "#fff7f7"
      : active
        ? "var(--trainer-soft)"
        : "transparent",
    color: danger ? (active ? "#fff" : "#dc2626") : active ? "var(--trainer-primary)" : "var(--trainer-muted)",
    fontWeight: 800,
    cursor: "pointer",
    fontSize: 13,
    minHeight: 40,
    whiteSpace: "nowrap",
    boxShadow: active ? "inset 0 0 0 1px rgba(93,112,68,0.08)" : "none",
    fontFamily: "inherit",
    transition: "all 0.18s ease",
  }),
  btn: (active, danger) => ({
    padding: "10px 16px",
    borderRadius: 10,
    border: "none",
    background: danger ? "#fef2f2" : active ? "linear-gradient(135deg,#9cb804,#5a743a)" : "#f3f7e9",
    color: danger ? "#dc2626" : active ? "#fff" : "#6d705f",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 13,
    fontFamily: "inherit",
  }),
  actionBtn: (variant = "neutral") => {
    const palette = {
      primary: { bg: "var(--trainer-soft)", color: "var(--trainer-primary)", border: "var(--trainer-border)" },
      success: { bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" },
      warning: { bg: "#fffbeb", color: "#d97706", border: "#fde68a" },
      danger: { bg: "#fef2f2", color: "#dc2626", border: "#fecaca" },
      neutral: { bg: "#fff", color: "#6b5f86", border: "#d8d4bf" },
    }[variant] || { bg: "#fff", color: "#6b5f86", border: "#d8d4bf" };
    return {
      padding: "8px 12px",
      borderRadius: 8,
      border: `1px solid ${palette.border}`,
      background: palette.bg,
      color: palette.color,
      fontWeight: 800,
      cursor: "pointer",
      fontSize: 12,
      textDecoration: "none",
      fontFamily: "inherit",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 36,
      boxSizing: "border-box",
    };
  },
  choiceBtn: (active) => ({
    padding: "9px 10px",
    borderRadius: 8,
    border: active ? "1px solid var(--trainer-primary)" : "1px solid var(--trainer-border)",
    background: active ? "var(--trainer-soft)" : "#fff",
    color: active ? "var(--trainer-primary)" : "var(--trainer-muted)",
    fontWeight: 800,
    cursor: "pointer",
    fontSize: 12,
    textTransform: "capitalize",
    fontFamily: "inherit",
  }),
  sectionCard: {
    background: "linear-gradient(180deg, #ffffff 0%, #fcfaff 100%)",
    border: "1px solid #e6dbf7",
    borderRadius: 18,
    padding: 20,
    boxShadow: "0 10px 30px rgba(93,112,68,0.07)",
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: "#6d705f",
    display: "block",
    marginBottom: 6,
  },
};

function TrainerWorkoutView({ members }) {
  const [plans, setPlans] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [memberId, setMemberId] = useState("");
  const selectedMemberId = members.some((member) => member.id === memberId) ? memberId : (members[0]?.id || "");
  useEffect(() => {
    if (!selectedMemberId) return;
    supabase.from("member_workout_plans").select("day_of_week,body_part,exercises").eq("member_id", selectedMemberId).order("day_of_week").then(({ data, error }) => {
      setPlans(data || []);
      setLoadError(error ? "Workout plans will appear after the owner applies the gym_features.sql database migration." : "");
    });
  }, [selectedMemberId]);
  const planByDay = Object.fromEntries(plans.map((plan) => [plan.day_of_week, plan]));
  return <div><h2 style={{ fontSize: 22, marginBottom: 6 }}>Member weekly workouts</h2><p style={{ color: "#6d705f", marginBottom: 18 }}>View personalized plans for members assigned to you.</p>{members.length > 0 && <select aria-label="Select member workout plan" value={selectedMemberId} onChange={(event) => setMemberId(event.target.value)} style={{ ...styles.input, maxWidth: 360 }}>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select>}{loadError && <div style={styles.card}>{loadError}</div>}{members.length === 0 ? <div style={styles.card}>Members added by you will appear here.</div> : DAYS.map((day) => { const plan = planByDay[day]; return <div key={day} style={styles.card}><h3 style={{ margin: "0 0 8px", fontSize: 16 }}>{day}{plan ? ` · ${plan.body_part}` : " · No plan yet"}</h3>{(plan?.exercises || []).map((item) => <p key={item.name} style={{ margin: "6px 0", color: "#1e1030" }}>{item.name}{item.sets ? ` · ${item.sets}` : ""}</p>)}</div>; })}</div>;
}

function PaymentConfirmations({ onRefresh }) {
  const [payments, setPayments] = useState([]);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    fetchPayments();
    const channel = supabase.channel("payment-confirmations-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "upi_payments" }, fetchPayments)
      .subscribe();
    const timer = window.setInterval(fetchPayments, 30000);
    return () => {
      window.clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, []);

  async function fetchPayments() {
    const { data } = await supabase.from("upi_payments").select("*").order("submitted_at", { ascending: false });
    setPayments(data || []);
  }

  async function confirmPayment(payment) {
    if (payment.status !== "pending") return;
    setBusyId(payment.id);
    setActionError("");
    const { error } = await supabase.rpc("confirm_member_payment", { p_payment_id: payment.id });
    if (error) {
      setActionError(error.message);
      await fetchPayments();
      setBusyId("");
      return;
    }
    await fetchPayments();
    await onRefresh();
    setBusyId("");
  }

  async function rejectPayment(payment) {
    if (payment.status !== "pending") return;
    setBusyId(payment.id);
    setActionError("");
    const { error } = await supabase.rpc("reject_member_payment", { p_payment_id: payment.id });
    if (error) setActionError(error.message);
    await fetchPayments();
    await onRefresh();
    setBusyId("");
  }

  const pending = payments.filter(p => p.status === "pending");
  const confirmed = payments.filter(p => p.status === "confirmed");

  return (
    <div>
      {actionError && <div role="alert" style={{ ...styles.card, borderColor: "#fecaca", background: "#fef2f2", color: "#b91c1c" }}>{actionError}</div>}
      {/* Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 24 }}>
        {[["⏳", "Pending", pending.length, "#fffbeb", "#d97706"], ["✅", "Confirmed", confirmed.length, "#f0fdf4", "#16a34a"], ["💰", "Total Collected", `₹${confirmed.reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString("en-IN")}`, "#f3f7e9", "#5a743a"]].map(([icon, label, val, bg, color]) => (
          <div key={label} style={{ border: "1px solid #d8d4bf", borderRadius: 14, padding: "16px 18px", textAlign: "center", boxShadow: "0 2px 12px rgba(93,112,68,0.06)", background: bg }}>
            <div style={{ fontSize: 24, marginBottom: 6 }}>{icon}</div>
            <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6d705f", fontWeight: 600 }}>{label.toUpperCase()}</p>
            <p style={{ margin: 0, fontSize: 22, fontWeight: 900, color }}>{val}</p>
          </div>
        ))}
      </div>

      {/* Pending payments */}
      {pending.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14, color: "#d97706" }}>⏳ Pending Confirmation ({pending.length})</h3>
          {pending.map(pay => (
            <div key={pay.id} style={{ background: "#fff", border: "2px solid #fcd34d", borderRadius: 14, padding: "18px 20px", marginBottom: 10, boxShadow: "0 2px 12px rgba(93,112,68,0.06)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,#9cb804,#5a743a)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 18, fontWeight: 700 }}>
                    {pay.member_name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div>
                    <p style={{ margin: "0 0 2px", fontWeight: 700, fontSize: 15 }}>{pay.member_name}</p>
                    <p style={{ margin: "0 0 4px", color: "#6d705f", fontSize: 12 }}>{pay.package_type} • {new Date(pay.submitted_at).toLocaleString("en-IN")}</p>
                    <span style={{ background: "#fffbeb", color: "#d97706", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>⏳ Pending</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <span style={{ fontSize: 22, fontWeight: 900, color: "#5a743a" }}>₹{pay.amount?.toLocaleString("en-IN")}</span>
                  <button disabled={busyId === pay.id} onClick={() => confirmPayment(pay)} style={{ ...styles.actionBtn("success"), opacity: busyId === pay.id ? 0.6 : 1 }}>{busyId === pay.id ? "Saving…" : "Confirm"}</button>
                  <button disabled={busyId === pay.id} onClick={() => rejectPayment(pay)} style={{ ...styles.actionBtn("danger"), opacity: busyId === pay.id ? 0.6 : 1 }}>Reject</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pending.length === 0 && (
        <div style={{ background: "#fff", border: "1px solid #d8d4bf", borderRadius: 14, padding: "32px", textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>✅</div>
          <p style={{ color: "#6d705f", fontSize: 14, margin: 0 }}>No pending payments! All caught up.</p>
        </div>
      )}

      {/* Confirmed payments */}
      {confirmed.length > 0 && (
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14, color: "#16a34a" }}>✅ Confirmed Payments ({confirmed.length})</h3>
          {confirmed.map(pay => (
            <div key={pay.id} style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 14, padding: "14px 18px", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <p style={{ margin: "0 0 2px", fontWeight: 700, fontSize: 14 }}>{pay.member_name}</p>
                <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>{pay.package_type} • {new Date(pay.submitted_at).toLocaleDateString("en-IN")}</p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 18, fontWeight: 900, color: "#16a34a" }}>₹{pay.amount?.toLocaleString("en-IN")}</span>
                <span style={{ background: "#dcfce7", color: "#16a34a", padding: "3px 12px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>✓ Confirmed</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export default function TrainerDashboard({ onLogout, user }) {
  const isOwner = user?.role === "owner";
  const [activeGymId, setActiveGymId] = useState(user?.data?.gym_id || "");
  const [members, setMembers] = useState([]);
  const [membersError, setMembersError] = useState("");
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [teaLoading, setTeaLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openTeaMenuId, setOpenTeaMenuId] = useState(null);
  const [weightHistory, setWeightHistory] = useState([]);
  const [teaOrders, setTeaOrders] = useState([]);
  const [financePayments, setFinancePayments] = useState([]);
  const [financeFilter, setFinanceFilter] = useState("all");
  const [financeSourceFilter, setFinanceSourceFilter] = useState("all");
  const [financeMonth, setFinanceMonth] = useState(() => formatMonthInput(new Date()));
  const [assessmentForm, setAssessmentForm] = useState(() => createDefaultAssessment());
  const [assessmentHistory, setAssessmentHistory] = useState([]);
  const [selectedPhoto, setSelectedPhoto] = useState("");
  const [selectedPhotoBroken, setSelectedPhotoBroken] = useState(false);
  const [photoErrors, setPhotoErrors] = useState({});
  const [newWeight, setNewWeight] = useState("");
  const [editingMember, setEditingMember] = useState(false);
  const [editForm, setEditForm] = useState(() => createMemberEditForm());
  const [resetMemberPassword, setResetMemberPassword] = useState("");
  const [resetPasswordMessage, setResetPasswordMessage] = useState("");
  const [resetPasswordBusy, setResetPasswordBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [filterPkg, setFilterPkg] = useState("all");
  const [addedByFilter, setAddedByFilter] = useState("all");
  const [memberStatusFilter, setMemberStatusFilter] = useState("all");
  const [memberSort, setMemberSort] = useState("newest");
  const [showMemberFilters, setShowMemberFilters] = useState(false);
  const [teaStatusFilter, setTeaStatusFilter] = useState("all");
  const [teaPaymentFilter, setTeaPaymentFilter] = useState("all");
  const [teaSearch, setTeaSearch] = useState("");
  const [renewalFilter, setRenewalFilter] = useState("all");
  const [renewalSort, setRenewalSort] = useState("overdue");
  const [renewalSearch, setRenewalSearch] = useState("");
  const [renewalStatus, setRenewalStatus] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("just4you_renewal_status") || "{}");
    } catch {
      return {};
    }
  });
  const [trainerThemeName, setTrainerThemeName] = useState(() => localStorage.getItem("just4you_trainer_theme") || "lavender");
  const [ownerUsernameDraft, setOwnerUsernameDraft] = useState(user?.data?.username || "");
  const [ownerSavedUsername, setOwnerSavedUsername] = useState(user?.data?.username || "");
  const [ownerUsernamePassword, setOwnerUsernamePassword] = useState("");
  const [ownerPasswordCurrent, setOwnerPasswordCurrent] = useState("");
  const [ownerPasswordNext, setOwnerPasswordNext] = useState("");
  const [ownerPasswordConfirm, setOwnerPasswordConfirm] = useState("");
  const [ownerPasswordVisibility, setOwnerPasswordVisibility] = useState({ username: false, current: false, next: false, confirm: false });
  const [ownerCredentialMessage, setOwnerCredentialMessage] = useState("");
  const [ownerUsernameSaving, setOwnerUsernameSaving] = useState(false);
  const [ownerPasswordSaving, setOwnerPasswordSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [editMsg, setEditMsg] = useState("");
  const [assessmentMsg, setAssessmentMsg] = useState("");
  const [photoMsg, setPhotoMsg] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    password: "",
    phone: "",
    age: "",
    height: "",
    weight: "",
    goal: "",
    fee_amount: "",
    expiry_date: "",
    fee_status: "unpaid",
    package_type: "",
  });
  const [addingMember, setAddingMember] = useState(false);
  const [showNewMemberPassword, setShowNewMemberPassword] = useState(false);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setMembersError("");
    let query = supabase.from("members").select("id,full_name,username,role,gym_id,added_by,added_by_user_id,added_by_name,added_by_role,phone,age,height,weight,goal,join_date,expiry_date,fee_status,fee_amount,fee_paid_date,package_type,payment_status,last_payment_date,last_payment_amount,created_at").order("created_at", { ascending: false });
    const trainerId = user?.data?.id;
    if (!isOwner && !trainerId) {
      setMembers([]);
      setLoading(false);
      return;
    }
    if (!isOwner && trainerId) query = query.eq("added_by_user_id", trainerId);
    const { data, error } = await query;
    if (error) {
      setMembersError("We couldn't load the member list. Check your connection and try again.");
      setLoading(false);
      return;
    }
    setMembers((data || []).filter((member) => member.role !== "trainer" && member.role !== "owner"));
    setLoading(false);
  }, [isOwner, user?.data?.id]);

  const fetchTeaOrders = useCallback(async () => {
    setTeaLoading(true);
    let query = supabase.from("tea_orders").select("*").order("created_at", { ascending: false });
    if (activeGymId) query = query.eq("gym_id", activeGymId);
    const { data } = await query;
    setTeaOrders(data || []);
    setTeaLoading(false);
  }, [activeGymId]);

  const fetchFinancePayments = useCallback(async () => {
    let query = supabase.from("upi_payments").select("*").order("submitted_at", { ascending: false });
    if (activeGymId) query = query.eq("gym_id", activeGymId);
    const { data } = await query;
    setFinancePayments(data || []);
  }, [activeGymId]);

  useEffect(() => {
    fetchMembers();
    fetchTeaOrders();
    fetchFinancePayments();
  }, [fetchFinancePayments, fetchMembers, fetchTeaOrders]);

  useEffect(() => {
    if (!isOwner) return;
    supabase.from("gyms").select("id,name").order("name").then(({ data }) => {
      const organization = data?.find((entry) => entry.name === "Just4You") || data?.[0];
      if (organization?.id) setActiveGymId(organization.id);
    });
  }, [isOwner]);

  useEffect(() => {
    if (isOwner) return;
    const trainerId = user?.data?.id;
    if (!trainerId) return;
    supabase.from("members").select("id,full_name,gym_id").eq("id", trainerId).maybeSingle().then(({ data }) => {
      if (!data) return;
      if (data.gym_id) setActiveGymId(data.gym_id);
    });
  }, [isOwner, user?.data?.id]);

  useEffect(() => {
    if (!isOwner || !activeGymId) return;
    fetchMembers();
    fetchTeaOrders();
    fetchFinancePayments();
  }, [activeGymId, fetchFinancePayments, fetchMembers, fetchTeaOrders, isOwner]);

  useEffect(() => {
    const channel = supabase
      .channel(`dashboard-sync-${user?.data?.id || user?.role || "session"}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "members" }, () => {
        fetchMembers();
        fetchFinancePayments();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "upi_payments" }, () => {
        fetchFinancePayments();
        fetchMembers();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "tea_orders" }, () => {
        fetchTeaOrders();
      })
      .subscribe();
    // Realtime is the fast path; polling also refreshes if the project has not enabled Realtime.
    const timer = window.setInterval(() => {
      fetchMembers();
      if (isOwner) {
        fetchTeaOrders();
        fetchFinancePayments();
      }
    }, 30000);
    return () => {
      window.clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchFinancePayments, fetchMembers, fetchTeaOrders, isOwner, user?.data?.id, user?.role]);

  function saveRenewalStatus(next) {
    setRenewalStatus(next);
    localStorage.setItem("just4you_renewal_status", JSON.stringify(next));
  }

  function handleLogoutClick() {
    if (window.confirm(`Log out of the ${isOwner ? "owner" : "trainer"} dashboard?`)) {
      onLogout();
    }
  }

  function ownerPasswordInput(id, label, key, value, onChange, autoComplete, minLength) {
    const visible = ownerPasswordVisibility[key];
    return <label htmlFor={id} style={{ display: "block", color: "#6d705f", fontSize: 12, fontWeight: 700 }}>{label}
      <span style={{ display: "flex", alignItems: "center", position: "relative", marginTop: 5 }}>
        <input id={id} type={visible ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} value={value} onChange={onChange} style={{ ...styles.input, margin: 0, paddingRight: 48 }} />
        <button type="button" onClick={() => setOwnerPasswordVisibility((state) => ({ ...state, [key]: !state[key] }))} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={visible} title={visible ? "Hide password" : "Show password"} style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", border: 0, background: "transparent", color: "#647345", cursor: "pointer", padding: 6, display: "grid", placeItems: "center" }}>
          {visible ? <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18"/><path d="M10.6 10.7a2 2 0 002.7 2.7"/><path d="M9.9 5.2A11 11 0 0112 5c5 0 9 4 10 7-.4 1.1-1.3 2.4-2.6 3.5M6.2 6.2C3.8 7.6 2.4 9.5 2 12c1 3 5 7 10 7 1 0 2-.2 2.9-.5"/></svg> : <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>}
        </button>
      </span>
    </label>;
  }

  async function verifyOwnerCurrentPassword(password) {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const email = sessionData?.session?.user?.email;
    if (sessionError || !email) throw new Error("Your session expired. Sign in again and retry.");
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password });
    if (verifyError) throw new Error("Current password is incorrect.");
  }

  async function saveOwnerUsername() {
    if (ownerUsernameSaving) return;
    const nextUsername = ownerUsernameDraft.trim();
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(nextUsername)) {
      setOwnerCredentialMessage("error:Use 3–40 letters, numbers, dots, underscores, or hyphens for the username.");
      return;
    }
    if (nextUsername.toLowerCase() === String(ownerSavedUsername || "").toLowerCase()) {
      setOwnerCredentialMessage("info:Your username is already set to that value.");
      return;
    }
    if (!ownerUsernamePassword) {
      setOwnerCredentialMessage("error:Enter your current password to confirm this change.");
      return;
    }
    setOwnerUsernameSaving(true);
    setOwnerCredentialMessage("");
    try {
      await verifyOwnerCurrentPassword(ownerUsernamePassword);
      const { data, error: updateError } = await supabase.from("members")
        .update({ username: nextUsername })
        .eq("id", user?.data?.id)
        .eq("role", "owner")
        .select("id,username")
        .single();
      if (updateError || !data) {
        const message = updateError?.code === "23505" ? "That username is already in use. Choose another one." : "Could not update the username. Check that it is available and try again.";
        throw new Error(message);
      }
      setOwnerUsernameDraft(data.username);
      setOwnerSavedUsername(data.username);
      setOwnerUsernamePassword("");
      setOwnerCredentialMessage("success:Username updated successfully. Use the new username next time you sign in; your Gmail account stays connected.");
    } catch (saveError) {
      setOwnerCredentialMessage(`error:${saveError.message || "Could not update the username."}`);
    } finally {
      setOwnerUsernameSaving(false);
    }
  }

  async function saveOwnerPassword() {
    if (ownerPasswordSaving) return;
    if (!ownerPasswordCurrent || !ownerPasswordNext || !ownerPasswordConfirm) {
      setOwnerCredentialMessage("error:Fill in your current password and both new-password fields.");
      return;
    }
    if (ownerPasswordNext.length < 8) {
      setOwnerCredentialMessage("error:Choose a password with at least 8 characters.");
      return;
    }
    if (ownerPasswordNext !== ownerPasswordConfirm) {
      setOwnerCredentialMessage("error:The new passwords do not match.");
      return;
    }
    setOwnerPasswordSaving(true);
    setOwnerCredentialMessage("");
    try {
      await verifyOwnerCurrentPassword(ownerPasswordCurrent);
      const { error: updateError } = await supabase.auth.updateUser({ password: ownerPasswordNext });
      if (updateError) throw new Error(updateError.message || "Could not update the password.");
      setOwnerPasswordCurrent("");
      setOwnerPasswordNext("");
      setOwnerPasswordConfirm("");
      setOwnerCredentialMessage("success:Password updated successfully. Use the new password next time you sign in.");
    } catch (saveError) {
      setOwnerCredentialMessage(`error:${saveError.message || "Could not update the password."}`);
    } finally {
      setOwnerPasswordSaving(false);
    }
  }

  async function openMember(member) {
    setSelected(member);
    setResetMemberPassword("");
    setResetPasswordMessage("");
    setEditForm(createMemberEditForm(member));
    setEditingMember(false);
    setEditMsg("");
    setAssessmentHistory([]);
    setAssessmentForm(createDefaultAssessment(member));
    setAssessmentMsg("");
    setSelectedPhoto(getMemberPhoto(member.id));
    setSelectedPhotoBroken(false);
    setPhotoMsg("");
    const [assessmentResult, wh] = await Promise.all([
      fetchMemberAssessments(member).catch((error) => ({ error })),
      supabase.from("weight_history").select("*").eq("member_id", member.id).order("recorded_at", { ascending: true }),
    ]);
    if (assessmentResult?.error) {
      setAssessmentMsg(`error:${assessmentResult.error.message}`);
    } else {
      setAssessmentHistory(assessmentResult);
      setAssessmentForm(assessmentResult[0] || createDefaultAssessment(member));
    }
    setWeightHistory(wh.data || []);
    setView("detail");
  }

  async function addMember() {
    if (!form.full_name.trim() || !form.username.trim() || !form.password) {
      setMsg("error:Name, username and password are required.");
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(form.username.trim())) {
      setMsg("error:Username must be 3–40 characters using letters, numbers, dots, underscores, or hyphens.");
      return;
    }
    if (form.password.length < 8) {
      setMsg("error:Use a password with at least 8 characters.");
      return;
    }
    if (addingMember) return;
    setAddingMember(true);

    const payload = {
  full_name: form.full_name.trim(),
  username: form.username.trim(),
  password: form.password,
  phone: form.phone.trim() || null,
  age: form.age ? parseInt(form.age, 10) : null,
  height: form.height ? parseFloat(form.height) : null,
  weight: form.weight ? parseFloat(form.weight) : null,
  goal: form.goal.trim() || null,
  fee_amount: form.fee_amount ? parseFloat(form.fee_amount) : 0,
  expiry_date: form.expiry_date || null,
  fee_status: form.fee_status || "unpaid",
  package_type: form.package_type || null,
  role: "member",
};
    try {
      const { error } = await supabase.functions.invoke("create-account", { body: payload });

      if (error) {
        setMsg(`error:${error.message}`);
        return;
      }
    } catch (error) {
      const text = String(error?.message || error || "");
      const friendly = text.toLowerCase().includes("failed to fetch")
        ? "Could not reach Supabase. Refresh the page, then try again. If it still fails, disable browser shields/extensions or try another browser."
        : text || "Could not add member right now.";
      setMsg(`error:${friendly}`);
      return;
    } finally {
      setAddingMember(false);
    }

    setMsg("success");
    setForm({
      full_name: "",
      username: "",
      password: "",
      phone: "",
      age: "",
      height: "",
      weight: "",
      goal: "",
      fee_amount: "",
      expiry_date: "",
      fee_status: "unpaid",
      package_type: "",
    });
    setShowNewMemberPassword(false);
    fetchMembers();
  }

  async function saveMemberEdits() {
    if (!isOwner) return;
    if (!selected) return;
    setEditMsg("");
    if (!editForm.full_name.trim()) {
      setEditMsg("error:Enter the member’s name.");
      return;
    }

    const updates = {
      full_name: editForm.full_name.trim(),
      phone: editForm.phone.trim() || null,
      age: editForm.age ? parseInt(editForm.age, 10) : null,
      height: editForm.height ? parseFloat(editForm.height) : null,
      weight: editForm.weight ? parseFloat(editForm.weight) : null,
      goal: editForm.goal.trim() || null,
      fee_amount: editForm.fee_amount ? parseFloat(editForm.fee_amount) : 0,
      expiry_date: editForm.expiry_date || null,
      fee_status: editForm.fee_status || "unpaid",
      package_type: editForm.package_type || null,
    };

    const { error } = await supabase.from("members").update(updates).eq("id", selected.id);
    if (error) {
      setEditMsg(`error:${error.message}`);
      return;
    }

    const updated = { ...selected, ...updates };
    setSelected(updated);
    setMembers((prev) => prev.map((member) => (member.id === selected.id ? updated : member)));
    setEditForm(createMemberEditForm(updated));
    setEditingMember(false);
    setEditMsg("success");
  }

  async function resetMemberLoginPassword() {
    setResetPasswordMessage("");
    if (!selected || resetMemberPassword.length < 8) {
      setResetPasswordMessage("error:Enter a password with at least 8 characters.");
      return;
    }
    setResetPasswordBusy(true);
    const { data, error } = await supabase.functions.invoke("reset-member-password", {
      body: { member_id: selected.id, password: resetMemberPassword },
    });
    if (error) {
      setResetPasswordMessage(`error:${error.message}`);
    } else if (data?.warning) {
      setResetPasswordMessage(`error:${data.warning}`);
    } else {
      setResetPasswordMessage("success");
    }
    setResetPasswordBusy(false);
  }

  async function deleteMember(id) {
    if (!isOwner) return;
    if (!window.confirm("Delete this member?")) return;
    await supabase.from("members").delete().eq("id", id);
    fetchMembers();
    setView("members");
  }

  async function addWeight() {
    if (!isOwner) return;
    if (!newWeight || !selected) return;
    const weight = parseFloat(newWeight);
    await supabase.from("weight_history").insert([
      { member_id: selected.id, weight, recorded_at: new Date().toISOString().split("T")[0] },
    ]);
    await supabase.from("members").update({ weight }).eq("id", selected.id);
    const updated = { ...selected, weight };
    setSelected(updated);
    setMembers((prev) => prev.map((member) => (member.id === selected.id ? updated : member)));
    setNewWeight("");
    const { data } = await supabase.from("weight_history").select("*").eq("member_id", selected.id).order("recorded_at", { ascending: true });
    setWeightHistory(data || []);
  }

  async function updateFee(status) {
    if (!isOwner) return;
    if (!selected) return;
    const updates = {
      fee_status: status,
      fee_paid_date: status === "paid" ? new Date().toISOString().split("T")[0] : null,
    };
    await supabase.from("members").update(updates).eq("id", selected.id);
    const updated = { ...selected, ...updates };
    setSelected(updated);
    setMembers((prev) => prev.map((member) => (member.id === selected.id ? updated : member)));
  }

  async function updateExpiry(date) {
    if (!isOwner) return;
    if (!selected) return;
    await supabase.from("members").update({ expiry_date: date }).eq("id", selected.id);
    const updated = { ...selected, expiry_date: date };
    setSelected(updated);
    setMembers((prev) => prev.map((member) => (member.id === selected.id ? updated : member)));
  }

  async function updatePackage(pkg) {
    if (!isOwner) return;
    if (!selected) return;
    await supabase.from("members").update({ package_type: pkg }).eq("id", selected.id);
    const updated = { ...selected, package_type: pkg };
    setSelected(updated);
    setMembers((prev) => prev.map((member) => (member.id === selected.id ? updated : member)));
  }

  async function updateTeaOrderStatus(orderId, status) {
    await supabase.from("tea_orders").update({ status }).eq("id", orderId);
    setTeaOrders((prev) => prev.map((order) => (order.id === orderId ? { ...order, status } : order)));
  }

  async function deleteTeaOrder(order) {
    const label = order.customer_name || order.product_name || "this tea order";
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    const { error } = await supabase.from("tea_orders").delete().eq("id", order.id);
    if (error) {
      window.alert(error.message || "Could not delete this tea order.");
      return;
    }
    setTeaOrders((prev) => prev.filter((item) => item.id !== order.id));
  }

  function getTeaPaymentStatus(order) {
    return order.payment_status || parseTeaNotes(order.notes).paymentStatus || (order.payment_method === "cod" ? "pending" : "paid");
  }

  async function updateTeaPaymentStatus(orderId, paymentStatus) {
    const currentOrder = teaOrders.find((order) => order.id === orderId);
    if (!currentOrder) return;

    const nextNotes = updateTeaNotesPaymentStatus(currentOrder.notes, paymentStatus);
    const { error } = await supabase.from("tea_orders").update({ notes: nextNotes }).eq("id", orderId);
    if (error) return;

    setTeaOrders((prev) => prev.map((order) => (
      order.id === orderId
        ? { ...order, notes: nextNotes, payment_status: paymentStatus }
        : order
    )));
  }

  function printTeaOrder(order) {
    const paymentStatus = getTeaPaymentStatus(order);
    printHtmlDocument(
      `Tea Order - ${order.customer_name || "Customer"}`,
      `
        <h1>Just4You Ladies Gym</h1>
        <p class="muted">Tea order print slip</p>
        ${renderTeaOrderPrintCard(order, paymentStatus)}
      `,
    );
  }

  function printFilteredTeaOrders() {
    if (filteredTeaOrders.length === 0) return;
    const cards = filteredTeaOrders.map((order) => {
      const paymentStatus = getTeaPaymentStatus(order);
      return renderTeaOrderPrintCard(order, paymentStatus);
    }).join("");

    printHtmlDocument(
      "Tea Orders",
      `
        <h1>Just4You Ladies Gym</h1>
        <p class="muted">Filtered tea orders • Printed on ${escapeHtml(new Date().toLocaleString("en-IN"))}</p>
        ${cards}
      `,
    );
  }

  function updateAssessmentField(key, value) {
    setAssessmentForm((current) => ({ ...current, [key]: value }));
  }

  function startNewAssessment() {
    if (!selected) return;
    const previousAssessment = assessmentHistory[0] || assessmentForm;
    setAssessmentForm(createDefaultAssessment(selected, previousAssessment));
    setAssessmentMsg("");
  }

  function loadAssessmentRecord(entry) {
    setAssessmentForm(entry);
    setAssessmentMsg("");
  }

  async function saveAssessment() {
    if (!selected) return;
    try {
      const nextHistory = await saveMemberAssessment(selected.id, assessmentForm, selected);
      setAssessmentHistory(nextHistory);
      setAssessmentForm(nextHistory.find((entry) => entry.id === assessmentForm.id) || nextHistory[0] || assessmentForm);
      setAssessmentMsg("success");
    } catch (error) {
      setAssessmentMsg(`error:${error.message || "Could not save assessment."}`);
    }
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selected) return;
    if (!file.type.startsWith("image/")) {
      setPhotoMsg("error:Please choose an image file.");
      return;
    }

    try {
      const url = await saveMemberPhoto(selected.id, file);
      setSelectedPhoto(url);
      setSelectedPhotoBroken(false);
      setPhotoErrors((current) => ({ ...current, [selected.id]: false }));
      setPhotoMsg("success");
    } catch (error) {
      setPhotoMsg(`error:${error.message || "Could not upload that image."}`);
    }
  }

  async function clearPhoto() {
    if (!selected) return;
    try {
      await removeMemberPhoto(selected.id);
      setSelectedPhoto("");
      setSelectedPhotoBroken(false);
      setPhotoErrors((current) => ({ ...current, [selected.id]: true }));
      setPhotoMsg("removed");
    } catch (error) {
      setPhotoMsg(`error:${error.message || "Could not remove that image."}`);
    }
  }

  function markRenewalReminder(memberId, status) {
    const next = {
      ...renewalStatus,
      [memberId]: {
        status,
        updated_at: new Date().toISOString(),
      },
    };
    saveRenewalStatus(next);
  }

  const expiringSoon = members
    .filter((member) => {
      if (!member.expiry_date) return false;
      const days = getRenewalDays(member.expiry_date);
      return days <= 7;
    })
    .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
  const renewalQueue = members
    .filter((member) => {
      if (!member.expiry_date) return false;
      const days = getRenewalDays(member.expiry_date);
      return days <= 7;
    })
    .map((member) => {
      const days = getRenewalDays(member.expiry_date);
      return { ...member, renewal_days: days };
    });
  const renewalCounts = {
    dueSoon: renewalQueue.filter((member) => member.renewal_days > 3).length,
    urgent: renewalQueue.filter((member) => member.renewal_days >= 0 && member.renewal_days <= 3).length,
    expired: renewalQueue.filter((member) => member.renewal_days < 0).length,
    reminded: renewalQueue.filter((member) => renewalStatus[member.id]?.status === "reminded").length,
  };
  const filteredRenewalQueue = renewalQueue
    .filter((member) => {
      const status = renewalStatus[member.id]?.status;
      const haystack = `${member.full_name || ""} ${member.username || ""} ${member.phone || ""}`.toLowerCase();
      const matchesSearch = haystack.includes(renewalSearch.toLowerCase());
      const matchesFilter =
        renewalFilter === "all" ||
        (renewalFilter === "expired" && member.renewal_days < 0) ||
        (renewalFilter === "urgent" && member.renewal_days >= 0 && member.renewal_days <= 3) ||
        (renewalFilter === "dueSoon" && member.renewal_days > 3) ||
        (renewalFilter === "reminded" && status === "reminded");
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      if (renewalSort === "name") return (a.full_name || "").localeCompare(b.full_name || "");
      if (renewalSort === "nearest") return new Date(a.expiry_date) - new Date(b.expiry_date);
      return a.renewal_days - b.renewal_days;
    });
  const unpaidCount = members.filter((member) => member.fee_status !== "paid").length;
  const expiredCount = members.filter((member) => getRenewalDays(member.expiry_date) < 0).length;
  const [renderTimestamp] = useState(() => Date.now());
  const recentAdditionsCutoff = renderTimestamp - 7 * 24 * 60 * 60 * 1000;
  const recentMemberAdditions = members
    .filter((member) => {
      const createdAt = new Date(member.created_at || "").getTime();
      return Number.isFinite(createdAt) && createdAt >= recentAdditionsCutoff;
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);
  const recentMemberAdditionCount = members.filter((member) => {
    const createdAt = new Date(member.created_at || "").getTime();
    return Number.isFinite(createdAt) && createdAt >= recentAdditionsCutoff;
  }).length;
  const memberTrainerOptions = [...new Map(members.filter((member) => member.added_by_role === "trainer" && member.added_by_user_id).map((member) => [member.added_by_user_id, { id: member.added_by_user_id, name: member.added_by_name || "Trainer" }])).values()];
  const activeMemberFilterCount = [isOwner && addedByFilter !== "all", filterPkg !== "all", memberStatusFilter !== "all", memberSort !== "newest"].filter(Boolean).length;
  const filteredMembers = members
    .filter((member) => {
      const days = getRenewalDays(member.expiry_date);
      const haystack = `${member.full_name || ""} ${member.username || ""} ${member.phone || ""}`.toLowerCase();
      const matchesSearch = haystack.includes(search.toLowerCase());
      const matchesPackage = filterPkg === "all" || member.package_type === filterPkg;
      const matchesAddedBy = addedByFilter === "all" ||
        (addedByFilter === "trainer-added" && member.added_by_role === "trainer") ||
        (addedByFilter === "owner-or-legacy" && member.added_by_role !== "trainer") ||
        member.added_by_user_id === addedByFilter;
      const matchesStatus =
        memberStatusFilter === "all" ||
        (memberStatusFilter === "unpaid" && member.fee_status !== "paid") ||
        (memberStatusFilter === "expiring" && days !== null && days <= 7) ||
        (memberStatusFilter === "expired" && days !== null && days < 0);
      return matchesSearch && matchesPackage && matchesStatus && matchesAddedBy;
    })
    .sort((a, b) => {
      if (memberSort === "name") return (a.full_name || "").localeCompare(b.full_name || "");
      if (memberSort === "expiry") return (new Date(a.expiry_date || "2999-12-31")) - (new Date(b.expiry_date || "2999-12-31"));
      if (memberSort === "unpaid") return Number(a.fee_status === "paid") - Number(b.fee_status === "paid");
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  const teaStats = {
    total: teaOrders.length,
    new: teaOrders.filter((order) => order.status === "new").length,
    confirmed: teaOrders.filter((order) => order.status === "confirmed").length,
    delivered: teaOrders.filter((order) => order.status === "delivered").length,
    revenue: teaOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0),
    cod: teaOrders.filter((order) => order.payment_method === "cod").length,
    upi: teaOrders.filter((order) => order.payment_method === "upi").length,
  };
  const filteredTeaOrders = teaOrders.filter((order) => {
    const paymentStatus = getTeaPaymentStatus(order);
    const matchesStatus = teaStatusFilter === "all" ? true : order.status === teaStatusFilter;
    const matchesPayment = teaPaymentFilter === "all" ? true : paymentStatus === teaPaymentFilter;
    const haystack = `${order.product_name || ""} ${order.customer_name || ""} ${order.phone || ""}`.toLowerCase();
    const matchesSearch = haystack.includes(teaSearch.toLowerCase());
    return matchesStatus && matchesPayment && matchesSearch;
  });
  const recordedGymPaymentKeys = new Set(
    financePayments
      .filter((payment) => payment.status !== "rejected" && payment.member_id && (payment.confirmed_at || payment.submitted_at || payment.created_at))
      .map((payment) => `${payment.member_id}-${formatMonthInput(payment.confirmed_at || payment.submitted_at || payment.created_at)}`)
  );
  const memberLastPaymentRows = members
    .filter((member) => member.last_payment_date && Number(member.last_payment_amount || 0) > 0)
    .filter((member) => !recordedGymPaymentKeys.has(`${member.id}-${formatMonthInput(member.last_payment_date)}`))
    .map((member) => ({
      id: `member-last-payment-${member.id}`,
      memberId: member.id,
      type: "membership",
      label: "Gym Previous Payment",
      name: member.full_name || "Member payment",
      amount: Number(member.last_payment_amount || member.fee_amount || 0),
      status: "confirmed",
      method: "Recorded",
      date: member.last_payment_date,
      detail: `${member.package_type || "Gym membership"} • Previous record`,
    }));
  const memberDueRows = financeMonth
    ? members
      .filter((member) => member.fee_status !== "paid" && Number(member.fee_amount || 0) > 0)
      .filter((member) => {
        const monthStart = `${financeMonth}-01`;
        const monthEnd = getMonthEndDate(financeMonth);
        return (!member.join_date || member.join_date <= monthEnd)
          && (!member.expiry_date || member.expiry_date >= monthStart);
      })
      .filter((member) => !recordedGymPaymentKeys.has(`${member.id}-${financeMonth}`))
      .map((member) => ({
        id: `member-due-${member.id}-${financeMonth}`,
        memberId: member.id,
        type: "membership",
        label: "Gym Due",
        name: member.full_name || "Member due",
        amount: Number(member.fee_amount || 0),
        status: "due",
        method: "Due",
        date: getMonthEndDate(financeMonth),
        detail: `${member.package_type || "Gym membership"} • ${formatMonthLabel(financeMonth)} due`,
      }))
    : [];
  const financeRows = [
    ...financePayments.map((payment) => ({
      id: `membership-${payment.id}`,
      memberId: payment.member_id,
      type: "membership",
      label: "Gym Membership",
      name: payment.member_name || "Member payment",
      amount: Number(payment.amount || 0),
      status: payment.status || "pending",
      method: "UPI",
      date: payment.confirmed_at || payment.submitted_at || payment.created_at,
      detail: payment.package_type || "-",
    })),
    ...memberLastPaymentRows,
    ...memberDueRows,
    ...teaOrders.map((order) => {
      const paymentStatus = getTeaPaymentStatus(order);
      return {
        id: `tea-${order.id}`,
        type: "tea",
        label: "Tea Order",
        name: order.customer_name || order.product_name || "Tea order",
        amount: Number(order.total_amount || 0),
        status: paymentStatus,
        method: (order.payment_method || "upi").toUpperCase(),
        date: order.ordered_on || order.created_at,
        detail: `${order.product_name || "Tea"} • Qty ${order.quantity || 0}`,
      };
    }),
  ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  const filteredFinanceRows = financeRows.filter((row) => {
    const matchesStatus = financeFilter === "all" || row.status === financeFilter;
    const matchesSource = financeSourceFilter === "all" || row.type === financeSourceFilter;
    const matchesMonth = !financeMonth || formatMonthInput(row.date) === financeMonth;
    return matchesStatus && matchesSource && matchesMonth;
  });
  const financePaidRows = filteredFinanceRows.filter((row) => row.status === "paid" || row.status === "confirmed");
  const financeTotal = financePaidRows.reduce((sum, row) => sum + row.amount, 0);
  const financePendingTotal = filteredFinanceRows
    .filter((row) => row.status === "pending")
    .reduce((sum, row) => sum + row.amount, 0);
  const financeOutstandingTotal = filteredFinanceRows
    .filter((row) => row.status === "due")
    .reduce((sum, row) => sum + row.amount, 0);
  const financeGymTotal = financePaidRows
    .filter((row) => row.type === "membership")
    .reduce((sum, row) => sum + row.amount, 0);
  const financeTeaTotal = financePaidRows
    .filter((row) => row.type === "tea")
    .reduce((sum, row) => sum + row.amount, 0);
  const trainerMenuItems = [
    ["Overview", "overview"],
    ["Members", "members"],
    ["Add", "add"],
    ...(isOwner ? [["Renewals", "renewals"], ["Payments", "payments"], ["Tea", "teaorders"], ["Finance", "finance"], ["Workouts", "workouts"], ["Diet plans", "diets"], ["Trainers", "trainers"], ["Settings", "settings"]] : [["Workouts", "workouts"], ["Settings", "settings"]]),
  ];
  const trainerTheme = TRAINER_THEMES[trainerThemeName] || TRAINER_THEMES.lavender;
  const trainerThemeVars = {
    "--trainer-page": trainerTheme.page,
    "--trainer-primary": trainerTheme.primary,
    "--trainer-soft": trainerTheme.primarySoft,
    "--trainer-mid": trainerTheme.primaryMid,
    "--trainer-border": trainerTheme.border,
    "--trainer-text": trainerTheme.text,
    "--trainer-muted": trainerTheme.muted,
    "--trainer-shadow": `${trainerTheme.primary}18`,
  };

  return (
    <div style={{ ...trainerThemeVars, minHeight: "100vh", background: "var(--trainer-page)", fontFamily: "'Segoe UI',sans-serif", color: "var(--trainer-text)" }}>
      <style>{`
        @media(max-width:768px){
          .t-header{padding:12px!important;height:auto!important;gap:10px}
          .t-four-grid{grid-template-columns:1fr 1fr!important}
          .t-two-grid{grid-template-columns:1fr!important}
          .t-alert-grid{grid-template-columns:1fr!important}
          .t-body{padding:16px 12px 40px!important}
          .t-row{flex-direction:column!important;align-items:stretch!important}
          .member-filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
        }
        @media(max-width:440px){.member-filter-grid{grid-template-columns:1fr!important}.member-filter-primary{grid-template-columns:1fr!important}}
        .member-filter-primary{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:end}
        .member-filter-control{display:grid;gap:5px;min-width:0}
        .member-filter-control label{font-size:11px;font-weight:700;color:#6d705f}
        .member-filter-control input,.member-filter-control select{width:100%!important;height:42px;margin:0!important}
      `}</style>

      <div className="t-header" style={{ background: "rgba(255,255,255,0.95)", borderBottom: "1px solid #d8d4bf", padding: "12px 22px", display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 72, boxShadow: "0 2px 14px rgba(93,112,68,0.08)", position: "sticky", top: 0, zIndex: 50, gap: 18, backdropFilter: "blur(10px)" }}>
        <div style={{ minWidth: 190, display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg,var(--trainer-mid),var(--trainer-primary))", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, boxShadow: "0 10px 22px var(--trainer-shadow)" }}>J4Y</div>
          <div>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "var(--trainer-primary)", letterSpacing: "-0.02em" }}>Just4You Ladies Gym</h1>
          <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--trainer-muted)" }}>{isOwner ? `Owner Dashboard · ${user?.data?.full_name || "Owner"}` : `Trainer Dashboard · ${user?.data?.full_name || "Trainer"}`}</p>
          </div>
        </div>
        <button
          aria-label={`Open ${isOwner ? "owner" : "trainer"} menu`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          style={{ width: 42, height: 42, borderRadius: 10, border: "1px solid var(--trainer-border)", background: "#fff", color: "var(--trainer-primary)", cursor: "pointer", display: "inline-flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5, boxShadow: "0 8px 18px var(--trainer-shadow)" }}
        >
          <span style={{ width: 18, height: 2, borderRadius: 999, background: "currentColor" }} />
          <span style={{ width: 18, height: 2, borderRadius: 999, background: "currentColor" }} />
          <span style={{ width: 18, height: 2, borderRadius: 999, background: "currentColor" }} />
        </button>
      </div>

      {menuOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 100 }}>
          <button
            aria-label="Close trainer menu"
            onClick={() => setMenuOpen(false)}
            style={{ position: "absolute", inset: 0, border: "none", background: "rgba(30,16,48,0.28)", cursor: "pointer" }}
          />
          <aside aria-label={`${isOwner ? "Owner" : "Trainer"} navigation menu`} style={{ position: "absolute", top: 0, right: 0, width: "min(310px, 88vw)", height: "100dvh", maxHeight: "100dvh", background: "#fff", borderLeft: "1px solid var(--trainer-border)", boxShadow: "-18px 0 36px rgba(30,16,48,0.16)", padding: "18px 18px calc(18px + env(safe-area-inset-bottom))", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14, overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexShrink: 0, paddingBottom: 4 }}>
              <div>
                <h2 style={{ margin: "0 0 3px", fontSize: 18, color: "var(--trainer-primary)" }}>{isOwner ? "Owner Menu" : "Trainer Menu"}</h2>
                <p style={{ margin: 0, color: "var(--trainer-muted)", fontSize: 12 }}>Choose a section</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} style={styles.actionBtn("neutral")}>Close</button>
            </div>
            <nav aria-label="Dashboard sections" style={{ display: "grid", gap: 8, flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehaviorY: "contain", WebkitOverflowScrolling: "touch", padding: "2px 3px 10px 0" }}>
              {trainerMenuItems.map(([label, target]) => (
                <button
                  key={target}
                  onClick={() => {
                    setView(target);
                    setMsg("");
                    setMenuOpen(false);
                  }}
                  aria-pressed={view === target}
                  style={{ ...styles.navBtn(view === target, false), width: "100%", justifyContent: "flex-start", textAlign: "left", padding: "13px 14px" }}
                >
                  {label}
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <div className="t-body" style={{ maxWidth: 1000, margin: "0 auto", padding: "24px 20px", paddingBottom: 80 }}>
        {view === "overview" && (
          <section aria-labelledby="dashboard-overview-title">
            <div style={{ ...styles.card, padding: 22, background: "linear-gradient(135deg,#fff 0%,var(--trainer-soft) 100%)" }}>
              <p style={{ margin: "0 0 5px", color: "var(--trainer-primary)", fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em" }}>{isOwner ? "Just4You · Owner workspace" : "Just4You · Trainer workspace"}</p>
              <h2 id="dashboard-overview-title" style={{ margin: "0 0 6px", fontSize: 25 }}>Welcome, {user?.data?.full_name || (isOwner ? "Owner" : "Trainer")}</h2>
              <p style={{ margin: 0, color: "var(--trainer-muted)", fontSize: 14 }}>Your dashboard refreshes automatically as members and payments are updated.</p>
            </div>
            <div className="t-four-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                ["Your members", members.length, "var(--trainer-soft)", "var(--trainer-primary)", () => { setView("members"); setAddedByFilter("all"); setMemberStatusFilter("all"); }],
                ["Unpaid", unpaidCount, "#fef2f2", "#dc2626", () => { setView("members"); setMemberStatusFilter("unpaid"); setMemberSort("unpaid"); }],
                ["Renewal follow-up", expiringSoon.length, "#fffbeb", "#b45309", () => { setView("renewals"); setRenewalFilter("all"); }],
                ["New this week", recentMemberAdditionCount, "#f0fdf4", "#15803d", () => { setView("members"); setSearch(""); setMemberSort("newest"); }],
                ...(isOwner ? [["Pending UPI", financePayments.filter((payment) => payment.status === "pending").length, "#eff6ff", "#2563eb", () => setView("payments")], ["Tea orders", teaOrders.filter((order) => !["delivered", "cancelled"].includes(order.status)).length, "#f0fdf4", "#15803d", () => setView("teaorders")], [formatMonthLabel(financeMonth), `₹${financeTotal.toLocaleString("en-IN")}`, "#f5f3ff", "#6d28d9", () => setView("finance")]] : []),
              ].map(([label, value, bg, color, onClick]) => (
                <button key={label} onClick={onClick} style={{ ...styles.card, marginBottom: 0, padding: 16, background: bg, textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}>
                  <div style={{ color: "var(--trainer-muted)", fontSize: 12, fontWeight: 700 }}>{label}</div>
                  <div style={{ color, fontSize: 24, fontWeight: 900, marginTop: 5 }}>{value}</div>
                </button>
              ))}
            </div>
            <div style={styles.card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
                <div><h3 style={{ margin: 0, fontSize: 16 }}>New member additions</h3><p style={{ margin: "4px 0 0", color: "var(--trainer-muted)", fontSize: 12 }}>Added in the last 7 days</p></div>
                <button onClick={() => { setView("members"); setSearch(""); setMemberSort("newest"); }} style={styles.actionBtn("primary")}>View members</button>
              </div>
              {recentMemberAdditions.length ? recentMemberAdditions.map((member) => (
                <button key={member.id} onClick={() => openMember(member)} style={{ width: "100%", display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", border: 0, borderTop: "1px solid var(--trainer-border)", background: "transparent", color: "inherit", textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}>
                  <span><strong>{member.full_name}</strong><small style={{ display: "block", color: "var(--trainer-muted)" }}>@{member.username}</small></span>
                  <span style={{ color: "var(--trainer-muted)", fontSize: 12 }}>{member.created_at ? new Date(member.created_at).toLocaleDateString("en-IN") : "Recently added"}</span>
                </button>
              )) : <p style={{ margin: "10px 0 0", color: "var(--trainer-muted)", fontSize: 13 }}>No members were added in the last 7 days.</p>}
            </div>
            <div style={styles.card}>
              <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>Quick access</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {[["Members", "members"], ["Add a member", "add"], ...(isOwner ? [["Payments", "payments"], ["Finance", "finance"], ["Tea orders", "teaorders"], ["Manage trainers", "trainers"], ["Workouts", "workouts"], ["Diet plans", "diets"]] : [["Workouts", "workouts"]])].map(([label, target]) => (
                  <button key={target} onClick={() => setView(target)} style={styles.actionBtn("primary")}>{label}</button>
                ))}
              </div>
            </div>
          </section>
        )}
        {isOwner && ["workouts", "diets", "trainers"].includes(view) && <OwnerFeatures view={view} gymId={activeGymId} setGymId={setActiveGymId} user={user} onRefresh={fetchMembers} />}
        {!isOwner && view === "workouts" && <TrainerWorkoutView members={members} />}
        {view === "members" && (
          <>
            {(expiringSoon.length > 0 || unpaidCount > 0) && (
              <div className="t-alert-grid" style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12, marginBottom: 18, alignItems: "stretch" }}>
                {expiringSoon.length > 0 && (
                  <div style={{ ...styles.card, background: "linear-gradient(135deg,#fffbeb,#fff7ed)", border: "1px solid #fcd34d", marginBottom: 0, flex: 1, padding: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 14, alignItems: "flex-start", marginBottom: 12 }}>
                      <div>
                        <p style={{ margin: "0 0 4px", color: "#92400e", fontSize: 11, fontWeight: 900, textTransform: "uppercase" }}>Renewal follow-up</p>
                        <h3 style={{ margin: 0, fontSize: 18, color: "#c2410c", fontWeight: 900 }}>{expiringSoon.length} due soon</h3>
                        <p style={{ margin: "5px 0 0", color: "#7c2d12", fontSize: 12 }}>
                          Next: {expiringSoon[0]?.full_name || "Member"} • {formatRenewalTiming(getRenewalDays(expiringSoon[0]?.expiry_date))}
                        </p>
                      </div>
                      <span style={{ minWidth: 44, height: 44, borderRadius: 10, background: "#fff", color: "#d97706", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 900, border: "1px solid #fde68a" }}>{expiringSoon.length}</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        onClick={() => {
                          setView("renewals");
                          setRenewalFilter("all");
                          setRenewalSort("overdue");
                        }}
                        style={styles.actionBtn("warning")}
                      >
                        Open Renewal Queue
                      </button>
                      {expiringSoon[0]?.phone && (
                        <a href={whatsappLink(expiringSoon[0].phone, membershipReminderMessage(expiringSoon[0]))} target="_blank" rel="noreferrer" style={styles.actionBtn("neutral")}>
                          WhatsApp Next
                        </a>
                      )}
                    </div>
                  </div>
                )}
                {unpaidCount > 0 && (
                  <div style={{ ...styles.card, background: "linear-gradient(135deg,#fff7f7,#fff1f2)", border: "1px solid #fca5a5", marginBottom: 0, flex: 1, padding: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 14, alignItems: "flex-start", marginBottom: 12 }}>
                      <div>
                        <p style={{ margin: "0 0 4px", color: "#991b1b", fontSize: 11, fontWeight: 900, textTransform: "uppercase" }}>Fees to collect</p>
                        <h3 style={{ margin: 0, fontSize: 18, color: "#dc2626", fontWeight: 900 }}>{unpaidCount} unpaid</h3>
                        <p style={{ margin: "5px 0 0", color: "#991b1b", fontSize: 12 }}>Filter the member list and follow up.</p>
                      </div>
                      <span style={{ minWidth: 44, height: 44, borderRadius: 10, background: "#fff", color: "#dc2626", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 900, border: "1px solid #fecaca" }}>{unpaidCount}</span>
                    </div>
                    <button
                      onClick={() => {
                        setMemberStatusFilter("unpaid");
                        setMemberSort("unpaid");
                      }}
                      style={styles.actionBtn("danger")}
                    >
                      Show Unpaid Members
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="t-four-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                ["Total", members.length, "#f3f7e9", "#5a743a", () => { setFilterPkg("all"); setMemberStatusFilter("all"); }],
                ["Unpaid", unpaidCount, "#fef2f2", "#dc2626", () => setMemberStatusFilter("unpaid")],
                ["Expiring", expiringSoon.length, "#fffbeb", "#d97706", () => setMemberStatusFilter("expiring")],
                ["Expired", expiredCount, "#fee2e2", "#b91c1c", () => setMemberStatusFilter("expired")],
              ].map(([label, value, bg, color, onClick]) => (
                <button key={label} onClick={onClick} style={{ ...styles.card, marginBottom: 0, padding: 14, textAlign: "center", background: bg, cursor: "pointer", fontFamily: "inherit" }}>
                  <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6d705f", fontWeight: 700 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color }}>{value}</p>
                </button>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
              <div><h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{isOwner ? "All Members" : "Your Members"}</h2><p style={{ margin: "4px 0 0", color: "#6d705f", fontSize: 12 }}>{filteredMembers.length} members{isOwner ? " · Trainer additions appear automatically" : " assigned to you"}</p></div>
            </div>
            <div className="member-filter-card" style={{ ...styles.card, marginBottom: 16, padding: 16 }}>
              <div className="member-filter-primary">
                <div className="member-filter-control"><label htmlFor="member-search">Search members</label><input id="member-search" placeholder="Name, username, or phone" value={search} onChange={(e) => setSearch(e.target.value)} style={styles.input} /></div>
                <button aria-expanded={showMemberFilters} aria-controls="member-advanced-filters" onClick={() => setShowMemberFilters((value) => !value)} style={{ ...styles.actionBtn(activeMemberFilterCount ? "primary" : "neutral"), minHeight: 42, whiteSpace: "nowrap" }}>
                  {showMemberFilters ? "Hide filters" : `Filters${activeMemberFilterCount ? ` · ${activeMemberFilterCount}` : ""}`}
                </button>
                {isOwner && <button onClick={fetchMembers} style={{ ...styles.actionBtn("neutral"), minHeight: 42 }}>Refresh</button>}
              </div>
              {activeMemberFilterCount > 0 && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 10, fontSize: 12, color: "#6d705f" }}>
                <span>{activeMemberFilterCount} extra filter{activeMemberFilterCount === 1 ? "" : "s"} active</span>
                <button onClick={() => { setAddedByFilter("all"); setFilterPkg("all"); setMemberStatusFilter("all"); setMemberSort("newest"); }} style={{ border: 0, background: "none", color: "#5a743a", cursor: "pointer", font: "inherit", fontWeight: 700 }}>Clear filters</button>
              </div>}
              {showMemberFilters && <div id="member-advanced-filters" className="member-filter-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 12, alignItems: "end", marginTop: 14, paddingTop: 14, borderTop: "1px solid #f1ebfb" }}>
                {isOwner && <div className="member-filter-control"><label htmlFor="member-trainer-filter">Added by</label><select id="member-trainer-filter" value={addedByFilter} onChange={(e) => setAddedByFilter(e.target.value)} style={styles.input}><option value="all">All sources</option><option value="trainer-added">Any trainer</option><option value="owner-or-legacy">Owner / not recorded</option>{memberTrainerOptions.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.name}</option>)}</select></div>}
                <div className="member-filter-control"><label htmlFor="member-package-filter">Package</label><select id="member-package-filter" value={filterPkg} onChange={(e) => setFilterPkg(e.target.value)} style={styles.input}><option value="all">All packages</option><option value="Monthly">Monthly</option><option value="3 Months">3 Months</option><option value="Protein Package">Protein Package</option></select></div>
                <div className="member-filter-control"><label htmlFor="member-status-filter">Status</label><select id="member-status-filter" value={memberStatusFilter} onChange={(e) => setMemberStatusFilter(e.target.value)} style={styles.input}><option value="all">All statuses</option><option value="unpaid">Unpaid</option><option value="expiring">Expiring</option><option value="expired">Expired</option></select></div>
                <div className="member-filter-control"><label htmlFor="member-sort">Sort by</label><select id="member-sort" value={memberSort} onChange={(e) => setMemberSort(e.target.value)} style={styles.input}><option value="newest">Newest first</option><option value="expiry">Nearest expiry</option><option value="unpaid">Unpaid first</option><option value="name">Name A–Z</option></select></div>
              </div>}
            </div>

            {membersError ? (
              <div style={{ ...styles.card, textAlign: "center", padding: 32 }} role="alert">
                <p style={{ color: "#6d705f", fontSize: 14 }}>{membersError}</p>
                <button type="button" onClick={fetchMembers} style={styles.actionBtn("primary")}>Try again</button>
              </div>
            ) : loading ? (
              <p style={{ color: "#6d705f", textAlign: "center", padding: 40 }}>Loading members...</p>
            ) : filteredMembers.length === 0 ? (
              <div style={{ ...styles.card, textAlign: "center", padding: 40 }}>
                <p style={{ color: "#6d705f", fontSize: 14 }}>No members found.</p>
              </div>
            ) : (
              filteredMembers.map((member) => {
                const bmi = calcBMI(member.weight, member.height);
                const fee = getFeeStatus(member);
                const expiry = getExpiryStatus(member.expiry_date);
                const renewalDays = getRenewalDays(member.expiry_date);
                const pkgStyle = getPackageStyle(member.package_type);
                const photo = getMemberPhoto(member.id);
                const photoBroken = photoErrors[member.id];
                return (
                  <div key={member.id} className="t-member-row" style={{ ...styles.card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, marginBottom: 10, borderColor: renewalDays !== null && renewalDays < 0 ? "#fca5a5" : renewalDays !== null && renewalDays <= 7 ? "#fde68a" : "var(--trainer-border)", background: renewalDays !== null && renewalDays < 0 ? "linear-gradient(90deg,#fff7f7,#fff)" : "#fff" }}>
                    <div onClick={isOwner ? () => openMember(member) : undefined} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, cursor: isOwner ? "pointer" : "default", minWidth: 0 }}>
                      {photo && !photoBroken ? (
                        <img src={photo} alt={member.full_name} onError={() => setPhotoErrors((current) => ({ ...current, [member.id]: true }))} style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover", flexShrink: 0, border: "2px solid #ded7c2" }} />
                      ) : (
                        <div style={{ width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,#9cb804,#5a743a)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flexShrink: 0 }}>
                          {member.full_name[0].toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <p style={{ margin: "0 0 2px", fontWeight: 700, fontSize: 14 }}>{member.full_name}</p>
                        <p style={{ margin: "0 0 7px", color: renewalDays !== null && renewalDays < 0 ? "#b91c1c" : "#6b5f86", fontSize: 12, fontWeight: renewalDays !== null && renewalDays <= 7 ? 800 : 600 }}>
                          {formatRenewalTiming(renewalDays)}{member.expiry_date ? ` • ${member.expiry_date}` : ""}
                        </p>
                        <p style={{ margin: "0 0 6px", color: "#6d705f", fontSize: 12 }}>@{member.username} • {member.phone || "No phone"}</p>
                        <p style={{ margin: "0 0 7px", color: "#6d705f", fontSize: 11 }}>Added by: {member.added_by_name || "Not recorded"}</p>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {member.package_type && <span style={{ background: pkgStyle.bg, color: pkgStyle.color, padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>{member.package_type}</span>}
                          {bmi && <span style={{ background: "#eff6ff", color: "#2563eb", padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>BMI {bmi}</span>}
                          <span style={{ background: fee.bg, color: fee.color, padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>{fee.label}</span>
                          {expiry && <span style={{ background: expiry.bg, color: expiry.color, padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>{expiry.label}</span>}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {member.phone && (
                        <a href={whatsappLink(member.phone, `Hi ${member.full_name}, this is Just4You Ladies Gym.`)} target="_blank" rel="noreferrer" style={styles.actionBtn("success")}>
                          WhatsApp
                        </a>
                      )}
                      {expiry && member.phone && (
                        <a href={whatsappLink(member.phone, membershipReminderMessage(member))} target="_blank" rel="noreferrer" style={styles.actionBtn("warning")}>
                          Renewal Msg
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {view === "add" && (
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Add New Member</h2>
            <p style={{ color: "#6d705f", marginBottom: 20 }}>Start with her account, then add membership and fitness details.</p>
            <div style={styles.card}>
              <section style={{ borderBottom: "1px solid #f1ebfb", paddingBottom: 8, marginBottom: 16 }}>
                <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>1. Account details</h3>
                <p style={{ margin: "0 0 12px", color: "#6d705f", fontSize: 12 }}>These details let her sign in to her own profile.</p>
                <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
                  <div><label style={styles.label} htmlFor="new-member-full-name">Full name *</label><input id="new-member-full-name" autoComplete="name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} style={styles.input} placeholder="Member’s full name" /></div>
                  <div><label style={styles.label} htmlFor="new-member-username">Username *</label><input id="new-member-username" autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} style={styles.input} placeholder="3–40 letters, numbers, . _ -" /></div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={styles.label} htmlFor="new-member-password">Temporary password *</label>
                    <div style={{ position: "relative" }}>
                      <input id="new-member-password" type={showNewMemberPassword ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={{ ...styles.input, paddingRight: 84 }} placeholder="At least 8 characters" />
                      <button type="button" onClick={() => setShowNewMemberPassword((value) => !value)} style={{ position: "absolute", right: 10, top: 8, border: 0, background: "transparent", color: "#5a743a", cursor: "pointer", fontWeight: 700 }}>{showNewMemberPassword ? "Hide" : "Show"}</button>
                    </div>
                    <small style={{ display: "block", marginTop: -8, marginBottom: 12, color: "#6d705f" }}>Share it privately. She can change it after signing in.</small>
                  </div>
                  <div><label style={styles.label} htmlFor="new-member-phone">Phone</label><input id="new-member-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={styles.input} placeholder="Optional contact number" /></div>
                </div>
              </section>

              <section style={{ borderBottom: "1px solid #f1ebfb", paddingBottom: 8, marginBottom: 16 }}>
                <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>2. Membership</h3>
                <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
                  <div><label style={styles.label} htmlFor="new-member-package">Package</label><select id="new-member-package" value={form.package_type} onChange={(e) => setForm({ ...form, package_type: e.target.value })} style={styles.input}><option value="">Select package</option><option value="Monthly">Monthly</option><option value="3 Months">3 Months</option><option value="Protein Package">Protein Package</option></select></div>
                  <div><label style={styles.label} htmlFor="new-member-fee">Monthly fee (₹)</label><input id="new-member-fee" type="number" min="0" step="1" inputMode="decimal" value={form.fee_amount} onChange={(e) => setForm({ ...form, fee_amount: e.target.value })} style={styles.input} placeholder="0" /></div>
                  <div><label style={styles.label} htmlFor="new-member-expiry">Membership expiry</label><input id="new-member-expiry" type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} style={styles.input} /></div>
                  <div><label style={styles.label} htmlFor="new-member-fee-status">Fee status</label><select id="new-member-fee-status" value={form.fee_status} onChange={(e) => setForm({ ...form, fee_status: e.target.value })} style={styles.input}><option value="unpaid">Unpaid</option><option value="paid">Paid</option></select></div>
                </div>
              </section>

              <section style={{ paddingBottom: 4 }}>
                <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>3. Fitness details <span style={{ color: "#6d705f", fontWeight: 400 }}>(optional)</span></h3>
                <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 16px" }}>
                  <div><label style={styles.label} htmlFor="new-member-age">Age</label><input id="new-member-age" type="number" min="12" max="100" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} style={styles.input} placeholder="Years" /></div>
                  <div><label style={styles.label} htmlFor="new-member-goal">Fitness goal</label><input id="new-member-goal" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} style={styles.input} placeholder="For example, strength or weight loss" /></div>
                  <div><label style={styles.label} htmlFor="new-member-height">Height (cm)</label><input id="new-member-height" type="number" min="50" max="250" step="0.1" value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} style={styles.input} /></div>
                  <div><label style={styles.label} htmlFor="new-member-weight">Weight (kg)</label><input id="new-member-weight" type="number" min="20" max="300" step="0.1" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} style={styles.input} /></div>
                </div>
              </section>
              {msg === "success" && <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, padding: "12px 14px", marginBottom: 14, color: "#16a34a", fontSize: 13 }}>Member added successfully.</div>}
              {msg.startsWith("error:") && <div style={{ background: "#fff0f0", border: "1px solid #fca5a5", borderRadius: 10, padding: "12px 14px", marginBottom: 14, color: "#dc2626", fontSize: 13 }}>{msg.replace("error:", "")}</div>}
              <button onClick={addMember} disabled={addingMember} style={{ ...styles.btn(true), width: "100%", padding: 15, fontSize: 15, opacity: addingMember ? 0.7 : 1, cursor: addingMember ? "wait" : "pointer" }}>{addingMember ? "Saving member…" : "Add member"}</button>
            </div>
          </div>
        )}

        {/* PAYMENTS VIEW */}
{view === "payments" && (
  <div>
    <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>💳 Payment Confirmations</h2>
    <p style={{ color: "#6d705f", marginBottom: 24 }}>Review and confirm member payments</p>
    <PaymentConfirmations members={members} onRefresh={fetchMembers} />
  </div>
)}

        {view === "renewals" && (
          <div>
            <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Renewal Queue</h2>
                <p style={{ color: "#6d705f", fontSize: 13 }}>Members whose memberships expire within 7 days are listed here.</p>
              </div>
            </div>

            <div className="t-four-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                ["Due Soon", renewalCounts.dueSoon, "#fffbeb", "#d97706", "dueSoon"],
                ["Urgent", renewalCounts.urgent, "#fef2f2", "#dc2626", "urgent"],
                ["Expired", renewalCounts.expired, "#fee2e2", "#b91c1c", "expired"],
                ["Reminded", renewalCounts.reminded, "#eff6ff", "#2563eb", "reminded"],
              ].map(([label, value, bg, color, filter]) => (
                <button key={label} onClick={() => setRenewalFilter(filter)} style={{ ...styles.card, marginBottom: 0, padding: 14, textAlign: "center", background: bg, cursor: "pointer", fontFamily: "inherit", outline: renewalFilter === filter ? `2px solid ${color}` : "none" }}>
                  <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6d705f", fontWeight: 700 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color }}>{value}</p>
                </button>
              ))}
            </div>

            <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[
                  ["All", "all"],
                  ["Expired", "expired"],
                  ["Urgent", "urgent"],
                  ["Due Soon", "dueSoon"],
                  ["Reminded", "reminded"],
                ].map(([label, value]) => (
                  <button key={value} onClick={() => setRenewalFilter(value)} style={styles.choiceBtn(renewalFilter === value)}>{label}</button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input placeholder="Search renewals" value={renewalSearch} onChange={(e) => setRenewalSearch(e.target.value)} style={{ ...styles.input, width: 180, marginBottom: 0 }} />
                <select value={renewalSort} onChange={(e) => setRenewalSort(e.target.value)} style={{ ...styles.input, width: 150, marginBottom: 0 }}>
                  <option value="overdue">Most Overdue</option>
                  <option value="nearest">Nearest Expiry</option>
                  <option value="name">Name A-Z</option>
                </select>
              </div>
            </div>

            {renewalQueue.length === 0 ? (
              <div style={{ ...styles.card, textAlign: "center", padding: 40 }}>
                <p style={{ color: "#6d705f", fontSize: 14 }}>No memberships need renewal follow-up right now.</p>
              </div>
            ) : filteredRenewalQueue.length === 0 ? (
              <div style={{ ...styles.card, textAlign: "center", padding: 40 }}>
                <p style={{ color: "#6d705f", fontSize: 14 }}>No renewals match this filter.</p>
              </div>
            ) : (
              filteredRenewalQueue.map((member) => {
                const reminder = renewalStatus[member.id];
                const urgency =
                  member.renewal_days < 0
                    ? { label: formatRenewalTiming(member.renewal_days), bg: "#fef2f2", color: "#dc2626" }
                    : member.renewal_days <= 3
                      ? { label: formatRenewalTiming(member.renewal_days), bg: "#fff7ed", color: "#d97706" }
                      : { label: formatRenewalTiming(member.renewal_days), bg: "#fffbeb", color: "#a16207" };

                return (
                  <div key={member.id} style={{ ...styles.card, marginBottom: 10, borderColor: member.renewal_days < 0 ? "#fca5a5" : member.renewal_days <= 3 ? "#fdba74" : "var(--trainer-border)", background: member.renewal_days < 0 ? "linear-gradient(90deg,#fff7f7,#fff)" : "#fff" }}>
                    <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
                          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#1e1030" }}>{member.full_name}</h3>
                          <span style={{ background: urgency.bg, color: urgency.color, padding: "5px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{urgency.label}</span>
                          {reminder?.status === "reminded" && (
                            <span style={{ background: "#eff6ff", color: "#2563eb", padding: "5px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
                              Reminded
                            </span>
                          )}
                          {reminder?.status === "renewed" && (
                            <span style={{ background: "#f0fdf4", color: "#16a34a", padding: "5px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
                              Renewed
                            </span>
                          )}
                        </div>
                        <p style={{ margin: "0 0 6px", color: "#6d705f", fontSize: 13 }}>@{member.username} • {member.phone || "No phone"} • Expiry: {member.expiry_date || "-"}</p>
                        <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>
                          {reminder?.updated_at ? `${reminder.status === "renewed" ? "Renewed" : "Reminder"} updated ${new Date(reminder.updated_at).toLocaleString("en-IN")}` : "No reminder action recorded yet."}
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        {member.phone && (
                          <a
                            href={whatsappLink(member.phone, membershipReminderMessage(member))}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => markRenewalReminder(member.id, "reminded")}
                            style={styles.actionBtn("warning")}
                          >
                            Send Reminder
                          </a>
                        )}
                        <button
                          onClick={() => markRenewalReminder(member.id, "reminded")}
                          style={styles.actionBtn("primary")}
                        >
                          Mark Reminded
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Mark ${member.full_name} as renewed?`)) {
                              markRenewalReminder(member.id, "renewed");
                            }
                          }}
                          style={styles.actionBtn("success")}
                        >
                          Mark Renewed
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {view === "payments" && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>UPI Payments</h2>
              <p style={{ color: "#6d705f", fontSize: 13 }}>Review member payment submissions and confirm them here.</p>
            </div>
            <PaymentConfirmations members={members} onRefresh={fetchMembers} />
          </div>
        )}

        {view === "finance" && (
          <div>
            <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Finance</h2>
                <p style={{ color: "#6d705f", fontSize: 13 }}>Review collected payments, submitted payments, and estimated membership dues for a month.</p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input type="month" value={financeMonth} onChange={(e) => setFinanceMonth(e.target.value)} style={{ ...styles.input, width: 150, marginBottom: 0 }} />
                <button onClick={() => setFinanceMonth(formatMonthInput(new Date()))} style={styles.choiceBtn(financeMonth === formatMonthInput(new Date()))}>This Month</button>
                <button onClick={() => setFinanceMonth(getPreviousMonthInput())} style={styles.choiceBtn(financeMonth === getPreviousMonthInput())}>Previous Month</button>
                <select value={financeSourceFilter} onChange={(e) => setFinanceSourceFilter(e.target.value)} style={{ ...styles.input, width: 130, marginBottom: 0 }}>
                  <option value="all">All Money</option>
                  <option value="membership">Gym Only</option>
                  <option value="tea">Tea Only</option>
                </select>
                {[
                  ["All", "all"],
                  ["Confirmed", "confirmed"],
                  ["Paid", "paid"],
                  ["Pending", "pending"],
                  ["Outstanding", "due"],
                  ["Rejected", "rejected"],
                ].map(([label, value]) => (
                  <button
                    key={value}
                    onClick={() => setFinanceFilter(value)}
                    style={styles.choiceBtn(financeFilter === value)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  onClick={() => {
                    fetchFinancePayments();
                    fetchTeaOrders();
                  }}
                  style={styles.actionBtn("neutral")}
                >
                  Refresh
                </button>
              </div>
            </div>

            <div className="t-four-grid" style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                ["Collected", `Rs. ${financeTotal.toLocaleString("en-IN")}`, "var(--trainer-soft)", "var(--trainer-primary)"],
                ["Gym collected", `Rs. ${financeGymTotal.toLocaleString("en-IN")}`, "#f3f7e9", "#5a743a"],
                ["Tea collected", `Rs. ${financeTeaTotal.toLocaleString("en-IN")}`, "#f0fdf4", "#16a34a"],
                ["Est. outstanding", `Rs. ${financeOutstandingTotal.toLocaleString("en-IN")}`, "#fff7ed", "#c2410c"],
                ["Awaiting confirmation", `Rs. ${financePendingTotal.toLocaleString("en-IN")}`, "#fffbeb", "#d97706"],
              ].map(([label, value, bg, color]) => (
                <div key={label} style={{ ...styles.card, marginBottom: 0, padding: 14, textAlign: "center", background: bg }}>
                  <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6d705f", fontWeight: 700 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 900, color }}>{value}</p>
                </div>
              ))}
            </div>
            <p style={{ margin: "-6px 0 14px", color: "#6d705f", fontSize: 11 }}>Outstanding is estimated from current unpaid member status and membership dates. Historical unpaid balances require a dated fee ledger.</p>

            {filteredFinanceRows.length === 0 ? (
              <div style={{ ...styles.card, textAlign: "center", padding: 40 }}>
                <p style={{ color: "#6d705f", fontSize: 14 }}>No finance records found for this filter.</p>
              </div>
            ) : (
              filteredFinanceRows.map((row) => {
                const linkedMember = row.memberId ? members.find((member) => member.id === row.memberId) : null;
                const paid = row.status === "paid" || row.status === "confirmed";
                const rejected = row.status === "rejected" || row.status === "cancelled";
                const statusTone = paid
                  ? { bg: "#f0fdf4", color: "#16a34a" }
                  : rejected
                    ? { bg: "#fef2f2", color: "#dc2626" }
                    : { bg: "#fffbeb", color: "#d97706" };
                return (
                  <div key={row.id} style={{ ...styles.card, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 5 }}>
                        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#1e1030" }}>{row.name}</h3>
                        <span style={{ background: row.type === "tea" ? "#f0fdf4" : "var(--trainer-soft)", color: row.type === "tea" ? "#16a34a" : "var(--trainer-primary)", padding: "4px 9px", borderRadius: 999, fontSize: 10, fontWeight: 800 }}>
                          {row.label}
                        </span>
                        <span style={{ background: statusTone.bg, color: statusTone.color, padding: "4px 9px", borderRadius: 999, fontSize: 10, fontWeight: 800, textTransform: "capitalize" }}>
                          {row.status}
                        </span>
                      </div>
                      <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>
                        {row.detail} • {row.method} • {row.date ? new Date(row.date).toLocaleString("en-IN") : "-"}
                      </p>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: paid ? "#16a34a" : rejected ? "#dc2626" : "#d97706" }}>Rs. {row.amount.toLocaleString("en-IN")}</p>
                      {linkedMember && <button onClick={() => openMember(linkedMember)} style={styles.actionBtn("neutral")}>View member</button>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {view === "teaorders" && (
          <div>
            <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Tea Orders</h2>
                <p style={{ color: "#6d705f", fontSize: 13 }}>Review order workflow, payment collection, and tea orders placed through the website.</p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input placeholder="Search tea orders" value={teaSearch} onChange={(e) => setTeaSearch(e.target.value)} style={{ ...styles.input, width: 180, marginBottom: 0 }} />
                <select value={teaStatusFilter} onChange={(e) => setTeaStatusFilter(e.target.value)} style={{ ...styles.input, width: 150, marginBottom: 0 }}>
                  <option value="all">All Statuses</option>
                  <option value="new">New</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="packed">Packed</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select value={teaPaymentFilter} onChange={(e) => setTeaPaymentFilter(e.target.value)} style={{ ...styles.input, width: 150, marginBottom: 0 }}>
                  <option value="all">All Payments</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                </select>
                <button onClick={printFilteredTeaOrders} disabled={filteredTeaOrders.length === 0} style={{ ...styles.actionBtn("primary"), opacity: filteredTeaOrders.length === 0 ? 0.55 : 1 }}>Print Filtered</button>
                <button onClick={fetchTeaOrders} style={styles.actionBtn("neutral")}>Refresh</button>
              </div>
            </div>

            <div className="t-four-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                ["Total", teaStats.total, "#f3f7e9", "#5a743a"],
                ["New", teaStats.new, "#eff6ff", "#2563eb"],
                ["Confirmed", teaStats.confirmed, "#fffbeb", "#d97706"],
                ["Delivered", teaStats.delivered, "#f0fdf4", "#16a34a"],
              ].map(([label, value, bg, color]) => (
                <div key={label} style={{ ...styles.card, marginBottom: 0, padding: 14, textAlign: "center", background: bg }}>
                  <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6d705f", fontWeight: 700 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color }}>{value}</p>
                </div>
              ))}
            </div>

            <div className="t-four-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                ["Revenue", `Rs. ${Number(teaStats.revenue || 0).toLocaleString("en-IN")}`, "#f8f6ed", "#5a743a"],
                ["UPI Orders", teaStats.upi, "#eff6ff", "#2563eb"],
                ["COD Orders", teaStats.cod, "#fff7ed", "#ea580c"],
                ["Filtered", filteredTeaOrders.length, "#fdf4ff", "#a855f7"],
              ].map(([label, value, bg, color]) => (
                <div key={label} style={{ ...styles.card, marginBottom: 0, padding: 14, textAlign: "center", background: bg }}>
                  <p style={{ margin: "0 0 4px", fontSize: 11, color: "#6d705f", fontWeight: 700 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 900, color }}>{value}</p>
                </div>
              ))}
            </div>

            {teaLoading ? (
              <p style={{ color: "#6d705f", textAlign: "center", padding: 40 }}>Loading tea orders...</p>
            ) : filteredTeaOrders.length === 0 ? (
              <div style={{ ...styles.card, textAlign: "center", padding: 40 }}>
                <p style={{ color: "#6d705f", fontSize: 14 }}>No tea orders found.</p>
              </div>
            ) : (
              filteredTeaOrders.map((order) => {
                const statusStyle = orderStatusStyle(order.status || "new");
                const paymentStatus = getTeaPaymentStatus(order);
                const paymentStyle = paymentStatus === "paid"
                  ? { bg: "#f0fdf4", color: "#16a34a" }
                  : { bg: "#fff7ed", color: "#ea580c" };
                const message = `Hi ${order.customer_name}, regarding your ${order.product_name} order from Just4You Ladies Gym.`;
                return (
                  <div key={order.id} style={{ ...styles.card, marginBottom: 10 }}>
                    <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                      <div>
                        <h3 style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 800, color: "#1e1030" }}>{order.product_name}</h3>
                        <p style={{ margin: "0 0 4px", color: "#6d705f", fontSize: 13 }}>{order.customer_name} • {order.phone}</p>
                        <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Qty: {order.quantity} • Total: Rs. {order.total_amount || 0}</p>
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <span style={{ background: statusStyle.bg, color: statusStyle.color, padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700, textTransform: "capitalize" }}>{order.status || "new"}</span>
                        <span style={{ background: paymentStyle.bg, color: paymentStyle.color, padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700, textTransform: "capitalize" }}>{paymentStatus}</span>
                        <div style={{ position: "relative" }}>
                          <button
                            aria-label="Tea order actions"
                            onClick={() => setOpenTeaMenuId((current) => (current === order.id ? null : order.id))}
                            style={{ width: 38, height: 34, borderRadius: 10, border: "1px solid var(--trainer-border)", background: "#fff", color: "var(--trainer-primary)", cursor: "pointer", fontSize: 20, fontWeight: 900, lineHeight: 1 }}
                          >
                            ...
                          </button>
                          {openTeaMenuId === order.id && (
                            <div style={{ position: "absolute", right: 0, top: 40, zIndex: 20, width: 220, background: "#fff", border: "1px solid var(--trainer-border)", borderRadius: 12, boxShadow: "0 18px 40px rgba(30,16,48,0.18)", padding: 10 }}>
                              <button onClick={() => { printTeaOrder(order); setOpenTeaMenuId(null); }} style={{ ...styles.actionBtn("primary"), width: "100%", marginBottom: 8 }}>Print</button>
                              <a href={whatsappLink(order.phone, message)} target="_blank" rel="noreferrer" onClick={() => setOpenTeaMenuId(null)} style={{ ...styles.actionBtn("success"), width: "100%", marginBottom: 8 }}>WhatsApp</a>
                              <p style={{ margin: "8px 0 6px", color: "var(--trainer-muted)", fontSize: 11, fontWeight: 800 }}>ORDER STATUS</p>
                              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                                {["new", "confirmed", "packed", "delivered", "cancelled"].map((status) => (
                                  <button
                                    key={status}
                                    onClick={() => {
                                      updateTeaOrderStatus(order.id, status);
                                      setOpenTeaMenuId(null);
                                    }}
                                    style={styles.choiceBtn((order.status || "new") === status)}
                                  >
                                    {status}
                                  </button>
                                ))}
                              </div>
                              <p style={{ margin: "10px 0 6px", color: "var(--trainer-muted)", fontSize: 11, fontWeight: 800 }}>PAYMENT</p>
                              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 8 }}>
                                {["paid", "pending"].map((status) => (
                                  <button
                                    key={status}
                                    onClick={() => {
                                      updateTeaPaymentStatus(order.id, status);
                                      setOpenTeaMenuId(null);
                                    }}
                                    style={styles.choiceBtn(paymentStatus === status)}
                                  >
                                    {status}
                                  </button>
                                ))}
                              </div>
                              <button onClick={() => { setOpenTeaMenuId(null); deleteTeaOrder(order); }} style={{ ...styles.actionBtn("danger"), width: "100%" }}>Delete</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      {[
                        ["Product ID", order.product_id || "-"],
                        ["Ordered On", order.ordered_on ? new Date(order.ordered_on).toLocaleString() : "-"],
                        ["Created", order.created_at ? new Date(order.created_at).toLocaleString() : "-"],
                        ["Address", order.address || "-"],
                        ["Payment Method", (order.payment_method || "upi").toUpperCase()],
                        ["COD Charge", `Rs. ${Number(order.cod_extra_charge || 0).toLocaleString("en-IN")}`],
                      ].map(([label, value]) => (
                        <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #f5f0ff" }}>
                          <span style={{ color: "#6d705f", fontSize: 12 }}>{label}</span>
                          <span style={{ color: "#1e1030", fontSize: 12, fontWeight: 600, textAlign: "right" }}>{value}</span>
                        </div>
                      ))}
                      {parseTeaNotes(order.notes).customerNotes && (
                        <div style={{ marginTop: 12, background: "#f7f5eb", borderRadius: 12, padding: 12, border: "1px solid #d8d4bf" }}>
                          <p style={{ margin: "0 0 4px", color: "#6d705f", fontSize: 11, fontWeight: 700 }}>CUSTOMER NOTES</p>
                          <p style={{ margin: 0, color: "#1e1030", fontSize: 13, lineHeight: 1.6 }}>{parseTeaNotes(order.notes).customerNotes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {view === "settings" && (
          <div>
            <div style={{ marginBottom: 18 }}>
              <h2 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 900, letterSpacing: "-0.02em" }}>{isOwner ? "Owner Settings" : "Trainer Settings"}</h2>
              <p style={{ margin: 0, color: "#6d705f", fontSize: 13 }}>{isOwner ? "Manage dashboard appearance, trainer access, and your session." : "Choose a dashboard theme or log out from this device."}</p>
            </div>

            <div style={styles.card}>
              <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 800, color: "var(--trainer-text)" }}>Colour Theme</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
                {Object.entries(TRAINER_THEMES).map(([key, theme]) => (
                  <button
                    key={key}
                    onClick={() => {
                      setTrainerThemeName(key);
                      localStorage.setItem("just4you_trainer_theme", key);
                    }}
                    style={{
                      border: trainerThemeName === key ? `2px solid ${theme.primary}` : "1px solid #d8d4bf",
                      background: "#fff",
                      borderRadius: 10,
                      padding: 10,
                      cursor: "pointer",
                      textAlign: "left",
                      fontFamily: "inherit",
                    }}
                  >
                    <span style={{ display: "flex", gap: 5, marginBottom: 8 }}>
                      {[theme.primary, theme.primaryMid, theme.primarySoft].map((color) => (
                        <span key={color} style={{ width: 18, height: 18, borderRadius: 6, background: color, border: "1px solid rgba(0,0,0,0.08)" }} />
                      ))}
                    </span>
                    <span style={{ color: theme.text, fontSize: 12, fontWeight: 800 }}>{theme.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {!isOwner && <div style={{ ...styles.sectionCard, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, flexWrap: "wrap", background: "linear-gradient(135deg,#fff7f7 0%,#ffffff 58%,#f3f7e9 100%)", border: "1px solid #f3d6df" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: "#fff0f0", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14 }}>OUT</div>
                <div><h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 800, color: "#1e1030" }}>Trainer Session</h3><p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Log out from this device when the dashboard is not in use.</p></div>
              </div>
              <button onClick={handleLogoutClick} style={{ ...styles.navBtn(false, true), minWidth: 120 }}>Logout</button>
            </div>}

            {isOwner && <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div style={styles.sectionCard}>
                <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>Signed-in account</h3>
                <div style={{ background: "#f7f5eb", border: "1px solid #d8d4bf", borderRadius: 12, padding: 14, marginBottom: 14 }}>
                  <label htmlFor="owner-username" style={{ display: "block", marginBottom: 6, color: "#6d705f", fontSize: 12, fontWeight: 700 }}>Username</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <input id="owner-username" autoComplete="username" value={ownerUsernameDraft} onChange={(event) => setOwnerUsernameDraft(event.target.value)} style={{ ...styles.input, flex: "1 1 180px", margin: 0 }} />
                    <button type="button" onClick={saveOwnerUsername} disabled={ownerUsernameSaving} style={{ ...styles.actionBtn("primary"), opacity: ownerUsernameSaving ? 0.65 : 1 }}>{ownerUsernameSaving ? "Saving…" : "Save username"}</button>
                  </div>
                  <div style={{ marginTop: 12 }}>{ownerPasswordInput("owner-username-current-password", "Current password to confirm", "username", ownerUsernamePassword, (event) => setOwnerUsernamePassword(event.target.value), "current-password")}</div>
                </div>
                <div style={{ paddingTop: 14, borderTop: "1px solid #d8d4bf" }}>
                  <h4 style={{ margin: "0 0 8px", fontSize: 14, color: "var(--trainer-text)" }}>Change password</h4>
                  <p style={{ margin: "0 0 12px", color: "#6d705f", fontSize: 12 }}>Your password is protected by Supabase Auth and is never shown here.</p>
                  <div style={{ display: "grid", gap: 8 }}>
                    {ownerPasswordInput("owner-current-password", "Current password", "current", ownerPasswordCurrent, (event) => setOwnerPasswordCurrent(event.target.value), "current-password")}
                    {ownerPasswordInput("owner-new-password", "New password", "next", ownerPasswordNext, (event) => setOwnerPasswordNext(event.target.value), "new-password", 8)}
                    {ownerPasswordInput("owner-confirm-password", "Confirm new password", "confirm", ownerPasswordConfirm, (event) => setOwnerPasswordConfirm(event.target.value), "new-password", 8)}
                  </div>
                  <button type="button" onClick={saveOwnerPassword} disabled={ownerPasswordSaving} style={{ ...styles.actionBtn("primary"), opacity: ownerPasswordSaving ? 0.65 : 1 }}>{ownerPasswordSaving ? "Updating…" : "Update password"}</button>
                </div>
                {ownerCredentialMessage && <div role={ownerCredentialMessage.startsWith("error:") ? "alert" : "status"} aria-live="polite" style={{ margin: "12px 0 0", padding: "11px 12px", borderRadius: 10, border: `1px solid ${ownerCredentialMessage.startsWith("error:") ? "#fecaca" : ownerCredentialMessage.startsWith("success:") ? "#bbf7d0" : "#bfdbfe"}`, background: ownerCredentialMessage.startsWith("error:") ? "#fef2f2" : ownerCredentialMessage.startsWith("success:") ? "#f0fdf4" : "#eff6ff", color: ownerCredentialMessage.startsWith("error:") ? "#b91c1c" : ownerCredentialMessage.startsWith("success:") ? "#166534" : "#1d4ed8", fontSize: 12, fontWeight: 700 }}>{ownerCredentialMessage.replace(/^(error|success|info):/, "")}</div>}
              </div>

              <div style={styles.sectionCard}>
                <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>Trainer accounts</h3>
                <p style={{ margin: 0, color: "#6d705f", fontSize: 13 }}>Create individual trainer accounts from the Trainers section. Login passwords are never stored or displayed in this dashboard.</p>
              </div>

              <div style={{ ...styles.sectionCard, gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, flexWrap: "wrap", background: "linear-gradient(135deg,#fff7f7 0%,#ffffff 58%,#f3f7e9 100%)", border: "1px solid #f3d6df" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: "#fff0f0", color: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14 }}>OUT</div>
                  <div>
                    <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 800, color: "#1e1030" }}>Trainer Session</h3>
                    <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Log out from this device when the dashboard is not in use.</p>
                  </div>
                </div>
                <button onClick={handleLogoutClick} style={{ ...styles.navBtn(false, true), minWidth: 120 }}>
                  Logout
                </button>
              </div>
            </div>}
          </div>
        )}

        {view === "detail" && selected && (() => {
          const bmi = calcBMI(selected.weight, selected.height);
          const category = bmi ? getBMICategory(parseFloat(bmi)) : null;
          const fee = getFeeStatus(selected);
          const expiry = getExpiryStatus(selected.expiry_date);
          const assessmentBMI = calcAssessmentBMI(assessmentForm.height, assessmentForm.weight);
          const assessmentBMICategory = getAssessmentBMICategory(assessmentBMI);
          const bodyFatStatus = getBodyFatStatus(assessmentForm.bodyFat);

          return (
            <div>
              <button onClick={() => setView("members")} style={{ ...styles.btn(false), marginBottom: 16 }}>Back</button>

              <div style={{ ...styles.card, background: "linear-gradient(135deg,var(--trainer-mid),var(--trainer-primary))", color: "#fff", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                {selectedPhoto && !selectedPhotoBroken ? (
                  <img src={selectedPhoto} alt={selected.full_name} onError={() => setSelectedPhotoBroken(true)} style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "3px solid rgba(255,255,255,0.3)" }} />
                ) : (
                  <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(255,255,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800 }}>
                    {selected.full_name[0].toUpperCase()}
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>{selected.full_name}</h2>
                  <p style={{ margin: "0 0 4px", opacity: 0.85, fontSize: 13 }}>@{selected.username} • {selected.phone || "No phone"}</p>
                  {selected.goal && <p style={{ margin: 0, opacity: 0.85, fontSize: 12 }}>{selected.goal}</p>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {selected.phone && (
                    <a href={whatsappLink(selected.phone, `Hi ${selected.full_name}, this is Just4You Ladies Gym.`)} target="_blank" rel="noreferrer" style={styles.actionBtn("success")}>
                      WhatsApp
                    </a>
                  )}
                  {selected.phone && expiry && (
                    <a href={whatsappLink(selected.phone, membershipReminderMessage(selected))} target="_blank" rel="noreferrer" style={styles.actionBtn("warning")}>
                      Send Renewal Reminder
                    </a>
                  )}
                  <button onClick={() => deleteMember(selected.id)} style={{ ...styles.actionBtn("danger"), background: "rgba(255,255,255,0.92)" }}>
                    Remove
                  </button>
                </div>
              </div>

              <div style={styles.card}>
                <div className="t-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div>
                    <h3 style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700 }}>Profile Photo</h3>
                    <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Use phone camera or gallery. Members can view this photo but cannot edit it.</p>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <label style={styles.actionBtn("primary")}>
                      Add / Change Photo
                      <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} style={{ display: "none" }} />
                    </label>
                    {selectedPhoto && <button onClick={clearPhoto} style={styles.actionBtn("danger")}>Remove Photo</button>}
                  </div>
                </div>
                {photoMsg === "success" && <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, padding: "10px 12px", marginBottom: 12, color: "#166534", fontSize: 13 }}>Member photo updated.</div>}
                {photoMsg === "removed" && <div style={{ background: "#fff7ed", border: "1px solid #fdba74", borderRadius: 10, padding: "10px 12px", marginBottom: 12, color: "#9a3412", fontSize: 13 }}>Member photo removed.</div>}
                {photoMsg.startsWith("error:") && <div style={{ background: "#fff0f0", border: "1px solid #fca5a5", borderRadius: 10, padding: "10px 12px", marginBottom: 12, color: "#dc2626", fontSize: 13 }}>{photoMsg.replace("error:", "")}</div>}
              </div>

              <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <div>
                  <div style={styles.card}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
                      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Member Info</h3>
                      {editingMember ? (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            onClick={() => {
                              setEditForm(createMemberEditForm(selected));
                              setEditingMember(false);
                              setEditMsg("");
                            }}
                            style={{ ...styles.btn(false), padding: "8px 12px" }}
                          >
                            Cancel
                          </button>
                          <button onClick={saveMemberEdits} style={{ ...styles.btn(true), padding: "8px 12px" }}>
                            Save
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setEditForm(createMemberEditForm(selected));
                            setEditMsg("");
                            setEditingMember(true);
                          }}
                          style={{ ...styles.btn(true), padding: "8px 12px" }}
                        >
                          Edit
                        </button>
                      )}
                    </div>
                    {editMsg === "success" && <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, padding: "10px 12px", marginBottom: 12, color: "#166534", fontSize: 13 }}>Member details updated.</div>}
                    {editMsg.startsWith("error:") && <div style={{ background: "#fff0f0", border: "1px solid #fca5a5", borderRadius: 10, padding: "10px 12px", marginBottom: 12, color: "#dc2626", fontSize: 13 }}>{editMsg.replace("error:", "")}</div>}
                    {editingMember ? (
                      <div style={{ display: "grid", gap: 10 }}>
                        {[["Full Name *", "full_name", "text"], ["Phone", "phone", "text"], ["Age", "age", "number"], ["Height (cm)", "height", "number"], ["Weight (kg)", "weight", "number"], ["Monthly Fee (Rs.)", "fee_amount", "number"], ["Membership Expiry", "expiry_date", "date"], ["Fitness Goal", "goal", "text"]].map(([label, key, type]) => (
                          <div key={key}>
                            <label style={styles.label}>{label}</label>
                            <input type={type} value={editForm[key]} onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })} style={{ ...styles.input, marginBottom: 0 }} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      [["Name", selected.full_name || "-"], ["Username", selected.username ? `@${selected.username}` : "-"], ["Age", selected.age ? `${selected.age} yrs` : "-"], ["Height", selected.height ? `${selected.height} cm` : "-"], ["Weight", selected.weight ? `${selected.weight} kg` : "-"], ["Joined", selected.join_date || "-"], ["Phone", selected.phone || "-"]].map(([label, value]) => (
                        <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #f5f0ff" }}>
                          <span style={{ color: "#6d705f", fontSize: 13 }}>{label}</span>
                          <span style={{ fontWeight: 600, fontSize: 13, textAlign: "right" }}>{value}</span>
                        </div>
                      ))
                    )}
                  </div>

                  {isOwner && <div style={{ ...styles.card, borderColor: "#fde68a", background: "#fffdf5" }}>
                    <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 700 }}>Reset member password</h3>
                    <p style={{ margin: "0 0 12px", color: "#6d705f", fontSize: 12 }}>Set a new password for @{selected.username}. Share it with her privately. Passwords are not saved in the member profile.</p>
                    <input type="password" autoComplete="new-password" value={resetMemberPassword} onChange={(event) => setResetMemberPassword(event.target.value)} placeholder="New password (8+ characters)" style={styles.input} />
                    {resetPasswordMessage === "success" && <p role="status" style={{ margin: "0 0 10px", color: "#166534", fontSize: 12 }}>Password reset. Share it with the member privately, then clear this field.</p>}
                    {resetPasswordMessage.startsWith("error:") && <p role="alert" style={{ margin: "0 0 10px", color: "#b91c1c", fontSize: 12 }}>{resetPasswordMessage.slice(6)}</p>}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button onClick={resetMemberLoginPassword} disabled={resetPasswordBusy} style={{ ...styles.actionBtn("warning"), opacity: resetPasswordBusy ? 0.6 : 1 }}>{resetPasswordBusy ? "Resetting…" : "Reset password"}</button>
                      <button onClick={() => { setResetMemberPassword(""); setResetPasswordMessage(""); }} style={styles.actionBtn("neutral")}>Clear</button>
                    </div>
                  </div>}

                  <div style={styles.card}>
                    <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>Package</h3>
                    <div style={{ display: "grid", gap: 8 }}>
                      {[["Monthly", "Rs. 1,500"], ["3 Months", "Rs. 3,600"], ["6 Months", "Rs. 6,000"], ["One Year", "Rs. 10,000"], ["Protein Shake", "Rs. 6,000"], ["Personal Trainer", "Rs. 5,000"]].map(([pkg, price]) => {
                        const style = getPackageStyle(pkg);
                        return (
                          <button
                            key={pkg}
                            onClick={() => updatePackage(pkg)}
                            style={{
                              padding: "11px 14px",
                              borderRadius: 10,
                              border: `2px solid ${selected.package_type === pkg ? style.color : "#d8d4bf"}`,
                              background: selected.package_type === pkg ? style.bg : "#fff",
                              color: selected.package_type === pkg ? style.color : "#6d705f",
                              fontWeight: 700,
                              cursor: "pointer",
                              fontSize: 13,
                              textAlign: "left",
                              display: "flex",
                              justifyContent: "space-between",
                            }}
                          >
                            <span>{pkg}</span>
                            <span>{price}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={styles.card}>
                    <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>Fee Management</h3>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                      <div>
                        <p style={{ margin: "0 0 2px", color: "#6d705f", fontSize: 12 }}>Monthly Fee</p>
                        <p style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Rs. {selected.fee_amount || 0}</p>
                      </div>
                      <span style={{ background: fee.bg, color: fee.color, padding: "5px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{fee.label}</span>
                    </div>
                    {selected.fee_paid_date && <p style={{ color: "#6d705f", fontSize: 11, marginBottom: 10 }}>Last paid: {selected.fee_paid_date}</p>}
                    <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                      <button onClick={() => updateFee("paid")} style={{ ...styles.actionBtn("success"), flex: 1 }}>Paid</button>
                      <button onClick={() => updateFee("unpaid")} style={{ ...styles.actionBtn("danger"), flex: 1 }}>Unpaid</button>
                    </div>
                    <label style={styles.label}>Membership Expiry</label>
                    <input type="date" defaultValue={selected.expiry_date || ""} onChange={(e) => updateExpiry(e.target.value)} style={{ ...styles.input, marginBottom: 8 }} />
                    {expiry && <span style={{ background: expiry.bg, color: expiry.color, padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{expiry.label}</span>}
                  </div>

                </div>

                <div>
                  <div style={styles.card}>
                    <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>BMI Tracker</h3>
                    {bmi && category ? (
                      <>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                          <span style={{ fontSize: 36, fontWeight: 900, color: category.color }}>{bmi}</span>
                          <span style={{ background: category.bg, color: category.color, padding: "5px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{category.label}</span>
                        </div>
                      </>
                    ) : (
                      <p style={{ color: "#6d705f", fontSize: 13, marginBottom: 14 }}>Add height and weight to calculate BMI.</p>
                    )}
                    <label style={styles.label}>Log New Weight (kg)</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input type="number" value={newWeight} onChange={(e) => setNewWeight(e.target.value)} placeholder="e.g. 58.5" style={{ ...styles.input, marginBottom: 0, flex: 1 }} />
                      <button onClick={addWeight} style={styles.btn(true)}>Log</button>
                    </div>
                  </div>

                  <div style={styles.card}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
                      <div>
                        <h3 style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700 }}>Assessment Sheet</h3>
                        <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>Trainer can update this. Members can only view it. Add a fresh record every month to keep a proper timeline.</p>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {assessmentForm.date && <span style={{ background: "#f3f7e9", color: "#5a743a", padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{assessmentForm.date}</span>}
                        <button onClick={startNewAssessment} style={{ ...styles.btn(false), padding: "8px 14px" }}>New Monthly Record</button>
                      </div>
                    </div>

                    <div style={{ background: "#f3f7e9", border: "1px solid #d8d4bf", borderRadius: 14, padding: 12, marginBottom: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: assessmentHistory.length ? 10 : 0 }}>
                        <p style={{ margin: 0, color: "#5a743a", fontSize: 12, fontWeight: 800 }}>Assessment History</p>
                        <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>{assessmentHistory.length} saved record{assessmentHistory.length === 1 ? "" : "s"}</p>
                      </div>
                      {assessmentHistory.length === 0 ? (
                        <p style={{ margin: 0, color: "#6d705f", fontSize: 12 }}>No previous assessments yet. Save the first one for this member.</p>
                      ) : (
                        <div style={{ display: "grid", gap: 8 }}>
                          {assessmentHistory.map((entry, index) => {
                            const active = entry.id === assessmentForm.id;
                            return (
                              <button
                                key={entry.id}
                                onClick={() => loadAssessmentRecord(entry)}
                                style={{
                                  width: "100%",
                                  textAlign: "left",
                                  borderRadius: 12,
                                  border: active ? "2px solid #9cb804" : "1px solid #d8d4bf",
                                  background: active ? "#f3f7e9" : "#fff",
                                  padding: "10px 12px",
                                  cursor: "pointer",
                                  transition: "all 0.2s ease",
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                                  <div>
                                    <p style={{ margin: "0 0 3px", color: "#1e1030", fontSize: 13, fontWeight: 800 }}>
                                      {entry.date || "Undated assessment"} {index === 0 ? "• Latest" : ""}
                                    </p>
                                    <p style={{ margin: 0, color: "#6d705f", fontSize: 11 }}>
                                      Weight {entry.weight || "-"} kg • Body Fat {entry.bodyFat || "-"}%
                                    </p>
                                  </div>
                                  <span style={{ background: active ? "#9cb804" : "#f3f7e9", color: active ? "#fff" : "#5a743a", padding: "4px 10px", borderRadius: 999, fontSize: 10, fontWeight: 700 }}>
                                    {active ? "Open" : "View"}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                      {ASSESSMENT_FIELDS.map((field) => (
                        <div key={field.key} style={field.type === "textarea" ? { gridColumn: "1 / -1" } : null}>
                          <label style={styles.label}>{field.label}</label>
                          {field.type === "textarea" ? (
                            <textarea
                              value={assessmentForm[field.key] || ""}
                              onChange={(e) => updateAssessmentField(field.key, e.target.value)}
                              style={{ ...styles.input, minHeight: 92, resize: "vertical", marginBottom: 0 }}
                              placeholder={field.label}
                            />
                          ) : (
                            <input
                              type={field.type}
                              step={field.step}
                              value={assessmentForm[field.key] || ""}
                              onChange={(e) => updateAssessmentField(field.key, e.target.value)}
                              style={{ ...styles.input, marginBottom: 0 }}
                              placeholder={field.label}
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="t-two-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                      {[
                        ["Assessment BMI", assessmentBMI || "-", assessmentBMICategory],
                        ["Body Fat Status", bodyFatStatus ? bodyFatStatus.label : "-", bodyFatStatus],
                      ].map(([label, value, status]) => (
                        <div key={label} style={{ background: "#f3f7e9", border: "1px solid #d8d4bf", borderRadius: 12, padding: 12 }}>
                          <p style={{ margin: "0 0 4px", color: "#6d705f", fontSize: 11, fontWeight: 700 }}>{label}</p>
                          <p style={{ margin: 0, color: "#1e1030", fontSize: 18, fontWeight: 800 }}>{value}</p>
                          {status && <span style={{ display: "inline-block", marginTop: 8, background: status.bg, color: status.color, padding: "3px 9px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>{status.label}</span>}
                        </div>
                      ))}
                    </div>

                    {assessmentMsg === "success" && <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, padding: "12px 14px", marginBottom: 12, color: "#166534", fontSize: 13 }}>Assessment saved for this member.</div>}
                    {assessmentMsg.startsWith("error:") && <div style={{ background: "#fff0f0", border: "1px solid #fca5a5", borderRadius: 10, padding: "12px 14px", marginBottom: 12, color: "#dc2626", fontSize: 13 }}>{assessmentMsg.replace("error:", "")}</div>}
                    <button onClick={saveAssessment} style={styles.btn(true)}>Save Assessment</button>
                  </div>

                  <div style={styles.card}>
                    <h3 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700 }}>Weight Log</h3>
                    {weightHistory.length === 0 ? (
                      <p style={{ color: "#6d705f", fontSize: 13 }}>No weight logged yet.</p>
                    ) : (
                      [...weightHistory].reverse().map((entry, index) => (
                        <div key={entry.id} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #f5f0ff" }}>
                          <span style={{ color: "#6d705f", fontSize: 12 }}>{entry.recorded_at}</span>
                          <span style={{ fontWeight: 700, color: index === 0 ? "#5a743a" : "#1e1030", fontSize: 12 }}>
                            {entry.weight} kg {index === 0 ? "latest" : ""}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
