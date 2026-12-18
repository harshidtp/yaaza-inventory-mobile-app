import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Receipt,
  Clock3,
  CheckCircle2,
  XCircle,
  Plus,
  Pencil,
  Trash2,
  X,
  Users,
  Wallet,
  FileDown,
} from "lucide-react-native";
import * as Print from "expo-print";

import { useAppTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
type ExpenseStatus = "Pending" | "Approved" | "Rejected";

type Expense = {
  id: string;
  title: string;
  project: string;
  amount: number;
  status: ExpenseStatus;
  date: string;
  receipt: string;
  createdBy: string;
};

type Worker = {
  id: string;
  full_name: string;
  phone: string;
};

type WorkerPayment = {
  id: string;
  worker_id: string;
  worker_name: string;
  description: string;
  amount_due: number;
  due_date: string;
  paid: number;
  pending: number;
};

type WorkerTransaction = {
  id: string;
  worker_payment_id: string;
  worker_name: string;
  description: string;
  amount: number;
  payment_date: string;
  reference: string;
};

const todayISO = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const formatINR = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDate = (value: string) => {
  if (!value) return "—";
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character] ?? character,
  );

export default function ExpensesScreen() {
  const { colors: theme, isDark } = useAppTheme();
  const { profile, session } = useAuth();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [workerPayments, setWorkerPayments] = useState<WorkerPayment[]>([]);
  const [workerTransactions, setWorkerTransactions] = useState<
    WorkerTransaction[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [workerModalVisible, setWorkerModalVisible] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [project, setProject] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [receipt, setReceipt] = useState("");
  const [status, setStatus] = useState<ExpenseStatus>("Pending");

  const [workerName, setWorkerName] = useState("");
  const [workerPhone, setWorkerPhone] = useState("");

  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(
    null,
  );
  const [paymentDescription, setPaymentDescription] = useState("");
  const [paymentDue, setPaymentDue] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paymentReference, setPaymentReference] = useState("");

  const role = profile?.role;
  const canReview =
    role === "owner" || role === "accountant" || role === "manager";

  const C = {
    bg: theme.background,
    card: theme.surface,
    border: theme.border,
    text: theme.text,
    muted: theme.textSecondary,
    orange: theme.orange,
    green: theme.green,
    blue: theme.blue,
    red: theme.red,
    iconBg: isDark ? "#3A2D20" : "#FFF0E3",
    input: isDark ? "#171C2B" : "#F5F6FA",
  };

  const s = createStyles(C);

  const loadExpenses = useCallback(async () => {
    if (!profile?.company_id) {
      setExpenses([]);
      setWorkers([]);
      setWorkerPayments([]);
      setWorkerTransactions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    const companyId = profile.company_id;

    const [
      expensesResult,
      workersResult,
      obligationsResult,
      transactionsResult,
    ] = await Promise.all([
      supabase
        .from("expenses")
        .select(
          "id, title, project_label, amount, status, expense_date, receipt_reference, created_by",
        )
        .eq("company_id", companyId)
        .order("expense_date", { ascending: false }),

      supabase
        .from("workers")
        .select("id, full_name, phone")
        .eq("company_id", companyId)
        .eq("is_active", true)
        .order("full_name"),

      supabase
        .from("worker_payments")
        .select("id, worker_id, description, amount_due, due_date")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),

      supabase
        .from("worker_payment_transactions")
        .select("id, worker_payment_id, amount, payment_date, reference")
        .eq("company_id", companyId)
        .order("payment_date", { ascending: false }),
    ]);

    const firstError =
      expensesResult.error ||
      workersResult.error ||
      obligationsResult.error ||
      transactionsResult.error;

    if (firstError) {
      setLoadError(firstError.message);
      setLoading(false);
      return;
    }

    const loadedExpenses: Expense[] = (expensesResult.data ?? []).map(
      (item) => ({
        id: item.id,
        title: item.title,
        project: item.project_label ?? "General expense",
        amount: Number(item.amount ?? 0),
        status: item.status as ExpenseStatus,
        date: item.expense_date ?? "",
        receipt: item.receipt_reference ?? "",
        createdBy: item.created_by ?? "",
      }),
    );

    const loadedWorkers: Worker[] = (workersResult.data ?? []).map((item) => ({
      id: item.id,
      full_name: item.full_name,
      phone: item.phone ?? "",
    }));

    const workerNames = new Map(
      loadedWorkers.map((worker) => [worker.id, worker.full_name]),
    );

    const transactionRows = transactionsResult.data ?? [];

    const loadedTransactions: WorkerTransaction[] = transactionRows.map(
      (item) => {
        const obligation = (obligationsResult.data ?? []).find(
          (payment) => payment.id === item.worker_payment_id,
        );

        return {
          id: item.id,
          worker_payment_id: item.worker_payment_id,
          worker_name: workerNames.get(obligation?.worker_id ?? "") ?? "Worker",
          description: obligation?.description ?? "Worker payment",
          amount: Number(item.amount ?? 0),
          payment_date: item.payment_date ?? "",
          reference: item.reference ?? "",
        };
      },
    );

    const loadedPayments: WorkerPayment[] = (obligationsResult.data ?? []).map(
      (item) => {
        const paid = transactionRows
          .filter((transaction) => transaction.worker_payment_id === item.id)
          .reduce(
            (sum, transaction) => sum + Number(transaction.amount ?? 0),
            0,
          );

        const due = Number(item.amount_due ?? 0);

        return {
          id: item.id,
          worker_id: item.worker_id,
          worker_name: workerNames.get(item.worker_id) ?? "Worker",
          description: item.description ?? "Worker payment",
          amount_due: due,
          due_date: item.due_date ?? "",
          paid,
          pending: Math.max(due - paid, 0),
        };
      },
    );

    setExpenses(loadedExpenses);
    setWorkers(loadedWorkers);
    setWorkerPayments(loadedPayments);
    setWorkerTransactions(loadedTransactions);
    setLoading(false);
  }, [profile?.company_id]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const totals = useMemo(
    () => ({
      amount: expenses.reduce((sum, item) => sum + item.amount, 0),
      pending: expenses.filter((item) => item.status === "Pending").length,
      approved: expenses.filter((item) => item.status === "Approved").length,
      rejected: expenses.filter((item) => item.status === "Rejected").length,
    }),
    [expenses],
  );

  const payroll = useMemo(
    () => ({
      due: workerPayments.reduce((sum, item) => sum + item.amount_due, 0),
      paid: workerPayments.reduce((sum, item) => sum + item.paid, 0),
      pending: workerPayments.reduce((sum, item) => sum + item.pending, 0),
    }),
    [workerPayments],
  );

  const resetForm = () => {
    setTitle("");
    setProject("");
    setAmount("");
    setDate(todayISO());
    setReceipt("");
    setStatus("Pending");
    setEditingId(null);
  };

  const closeForm = () => {
    setModalVisible(false);
    resetForm();
  };

  const openAdd = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEdit = (expense: Expense) => {
    if (!canReview) return;
    setEditingId(expense.id);
    setTitle(expense.title);
    setProject(expense.project);
    setAmount(String(expense.amount));
    setDate(expense.date);
    setReceipt(expense.receipt);
    setStatus(expense.status);
    setModalVisible(true);
  };

  const saveExpense = async () => {
    if (!profile?.company_id || !session?.user.id) {
      Alert.alert("Account unavailable", "Please sign in again.");
      return;
    }

    const parsedAmount = Number(amount.replace(/,/g, "").trim());

    if (!title.trim()) {
      Alert.alert("Expense name required", "Please enter an expense name.");
      return;
    }

    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      Alert.alert(
        "Invalid amount",
        "Please enter an amount greater than zero.",
      );
      return;
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ||
      Number.isNaN(new Date(`${date.trim()}T00:00:00`).getTime())
    ) {
      Alert.alert("Invalid date", "Enter the date in YYYY-MM-DD format.");
      return;
    }

    if (!editingId && !canReview && status !== "Pending") {
      Alert.alert(
        "Approval required",
        "New expenses must be submitted as Pending.",
      );
      return;
    }

    if (editingId && !canReview) {
      Alert.alert(
        "Permission required",
        "Only Owners, Accountants and Managers can edit expenses.",
      );
      return;
    }

    setSaving(true);

    const values = {
      title: title.trim(),
      project_label: project.trim() || "General expense",
      amount: parsedAmount,
      expense_date: date.trim(),
      receipt_reference: receipt.trim() || null,
      ...(canReview ? { status } : {}),
    };

    const result = editingId
      ? await supabase
          .from("expenses")
          .update(values)
          .eq("id", editingId)
          .eq("company_id", profile.company_id)
      : await supabase.from("expenses").insert({
          ...values,
          status: "Pending",
          company_id: profile.company_id,
          created_by: session.user.id,
        });

    setSaving(false);

    if (result.error) {
      Alert.alert("Could not save expense", result.error.message);
      return;
    }

    closeForm();
    await loadExpenses();
  };

  const deleteExpense = (expense: Expense) => {
    if (!canReview) return;

    Alert.alert("Delete expense?", `Delete "${expense.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase
            .from("expenses")
            .delete()
            .eq("id", expense.id)
            .eq("company_id", profile?.company_id);

          if (error) {
            Alert.alert("Could not delete expense", error.message);
            return;
          }

          await loadExpenses();
        },
      },
    ]);
  };

  const saveWorker = async () => {
    if (!profile?.company_id) return;

    if (!canReview) {
      Alert.alert(
        "Permission required",
        "Only authorised staff can add workers.",
      );
      return;
    }

    if (!workerName.trim()) {
      Alert.alert("Worker name required", "Enter the worker's name.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.from("workers").insert({
      company_id: profile.company_id,
      full_name: workerName.trim(),
      phone: workerPhone.trim() || null,
      is_active: true,
    });

    setSaving(false);

    if (error) {
      Alert.alert("Could not add worker", error.message);
      return;
    }

    setWorkerName("");
    setWorkerPhone("");
    setWorkerModalVisible(false);
    await loadExpenses();
  };

  const openNewWorkerPayment = () => {
    if (workers.length === 0) {
      Alert.alert("No workers yet", "Add a worker before recording a payment.");
      return;
    }

    setSelectedPaymentId(null);
    setSelectedWorkerId(workers[0].id);
    setPaymentDescription("");
    setPaymentDue("");
    setPaymentAmount("");
    setPaymentDate(todayISO());
    setPaymentReference("");
    setPaymentModalVisible(true);
  };

  const openInstallment = (payment: WorkerPayment) => {
    setSelectedPaymentId(payment.id);
    setSelectedWorkerId(payment.worker_id);
    setPaymentDescription(payment.description);
    setPaymentDue("");
    setPaymentAmount("");
    setPaymentDate(todayISO());
    setPaymentReference("");
    setPaymentModalVisible(true);
  };

  const saveWorkerPayment = async () => {
    if (!profile?.company_id || !session?.user.id) {
      Alert.alert("Account unavailable", "Please sign in again.");
      return;
    }

    if (!canReview) {
      Alert.alert(
        "Permission required",
        "Only authorised staff can record worker payments.",
      );
      return;
    }

    const paidAmount = Number(paymentAmount.replace(/,/g, "").trim());

    if (!Number.isFinite(paidAmount) || paidAmount <= 0) {
      Alert.alert("Invalid payment", "Enter an amount greater than zero.");
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate.trim())) {
      Alert.alert("Invalid date", "Enter the date in YYYY-MM-DD format.");
      return;
    }

    setSaving(true);

    let paymentId = selectedPaymentId;

    if (!paymentId) {
      const dueAmount = Number(paymentDue.replace(/,/g, "").trim());

      if (!selectedWorkerId || !Number.isFinite(dueAmount) || dueAmount <= 0) {
        setSaving(false);
        Alert.alert(
          "Invalid amount",
          "Enter the total amount agreed with the worker.",
        );
        return;
      }

      if (paidAmount > dueAmount) {
        setSaving(false);
        Alert.alert(
          "Payment too high",
          "The initial payment cannot exceed the agreed amount.",
        );
        return;
      }

      const { data, error } = await supabase
        .from("worker_payments")
        .insert({
          company_id: profile.company_id,
          worker_id: selectedWorkerId,
          description: paymentDescription.trim() || "Worker payment",
          amount_due: dueAmount,
          due_date: paymentDate.trim(),
          created_by: session.user.id,
        })
        .select("id")
        .single();

      if (error || !data) {
        setSaving(false);
        Alert.alert(
          "Could not create worker payment",
          error?.message ?? "No payment record returned.",
        );
        return;
      }

      paymentId = data.id;
    }

    const { error: transactionError } = await supabase
      .from("worker_payment_transactions")
      .insert({
        company_id: profile.company_id,
        worker_payment_id: paymentId,
        amount: paidAmount,
        payment_date: paymentDate.trim(),
        reference: paymentReference.trim() || null,
        created_by: session.user.id,
      });

    setSaving(false);

    if (transactionError) {
      Alert.alert(
        "Payment record not saved",
        `The payment obligation may already have been created. Please retry the payment separately.\n\n${transactionError.message}`,
      );
      await loadExpenses();
      return;
    }

    setPaymentModalVisible(false);
    await loadExpenses();
  };

  const exportPDF = async () => {
    if (exporting) return;

    setExporting(true);

    try {
      const expenseRows = expenses
        .map(
          (item) => `
      <tr>
        <td>${escapeHtml(item.title)}</td>
        <td>${escapeHtml(item.project)}</td>
        <td>${escapeHtml(formatDate(item.date))}</td>
        <td>${escapeHtml(item.status)}</td>
        <td>${escapeHtml(formatINR(item.amount))}</td>
      </tr>
    `,
        )
        .join("");

      const workerRows = workerTransactions
        .map(
          (item) => `
      <tr>
        <td>${escapeHtml(item.worker_name)}</td>
        <td>${escapeHtml(item.description)}</td>
        <td>${escapeHtml(formatDate(item.payment_date))}</td>
        <td>${escapeHtml(item.reference || "—")}</td>
        <td>${escapeHtml(formatINR(item.amount))}</td>
      </tr>
    `,
        )
        .join("");

      const workerBalanceRows = workerPayments
        .map(
          (item) => `
      <tr>
        <td>${escapeHtml(item.worker_name)}</td>
        <td>${escapeHtml(item.description)}</td>
        <td>${escapeHtml(formatINR(item.amount_due))}</td>
        <td>${escapeHtml(formatINR(item.paid))}</td>
        <td>${escapeHtml(formatINR(item.pending))}</td>
      </tr>
    `,
        )
        .join("");

      const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 26px;
            color: #202638;
          }
          h1 { margin-bottom: 4px; }
          h2 { margin-top: 30px; font-size: 17px; }
          p { color: #687386; font-size: 12px; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
          }
          th, td {
            padding: 9px 7px;
            border-bottom: 1px solid #e3e6ec;
            text-align: left;
            font-size: 10px;
          }
          th { background: #f0f2f5; }
        </style>
      </head>
      <body>
        <h1>YAAZA — Expenses Report</h1>
        <p>Generated: ${escapeHtml(formatDate(todayISO()))}</p>

        <h2>Expense Summary</h2>
        <p>General expenses: ${escapeHtml(formatINR(totals.amount))}</p>
        <p>Worker payments made: ${escapeHtml(formatINR(payroll.paid))}</p>
        <p>Outstanding worker payments: ${escapeHtml(formatINR(payroll.pending))}</p>

        <h2>General Expenses</h2>
        <table>
          <tr>
            <th>Expense</th><th>Category</th><th>Date</th>
            <th>Status</th><th>Amount</th>
          </tr>
          ${expenseRows || "<tr><td colspan='5'>No expenses recorded.</td></tr>"}
        </table>

        <h2>Worker Payment History</h2>
        <table>
          <tr>
            <th>Worker</th><th>Description</th><th>Date</th>
            <th>Reference</th><th>Paid</th>
          </tr>
          ${workerRows || "<tr><td colspan='5'>No worker payments recorded.</td></tr>"}
        </table>

        <h2>Outstanding Worker Balances</h2>
        <table>
          <tr>
            <th>Worker</th><th>Description</th><th>Agreed</th>
            <th>Paid</th><th>Pending</th>
          </tr>
          ${workerBalanceRows || "<tr><td colspan='5'>No worker payments recorded.</td></tr>"}
        </table>
      </body>
      </html>
    `;

      await Print.printAsync({ html });
    } catch (error) {
      console.error("PDF export error:", error);

      Alert.alert(
        "PDF export failed",
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.eyebrow}>FINANCE MANAGEMENT</Text>
        <Text style={s.title}>Expenses</Text>
        <Text style={s.subtitle}>
          Track spending, receipts, workers and payments.
        </Text>

        <View style={s.totalCard}>
          <View style={s.totalIcon}>
            <Receipt color={C.orange} size={22} />
          </View>
          <Text style={s.muted}>TOTAL GENERAL EXPENSES</Text>
          <Text style={s.total}>{formatINR(totals.amount)}</Text>
          <Text style={s.totalHint}>Across all recorded general expenses</Text>
        </View>

        <View style={s.stats}>
          <View style={s.stat}>
            <Text style={[s.statNumber, { color: C.orange }]}>
              {String(totals.pending).padStart(2, "0")}
            </Text>
            <Text style={s.muted}>Pending</Text>
          </View>
          <View style={s.stat}>
            <Text style={[s.statNumber, { color: C.green }]}>
              {String(totals.approved).padStart(2, "0")}
            </Text>
            <Text style={s.muted}>Approved</Text>
          </View>
          <View style={s.stat}>
            <Text style={[s.statNumber, { color: C.red }]}>
              {String(totals.rejected).padStart(2, "0")}
            </Text>
            <Text style={s.muted}>Rejected</Text>
          </View>
        </View>

        <View style={s.sectionHeader}>
          <View>
            <Text style={s.section}>Recent submissions</Text>
            <Text style={s.sectionHint}>
              {expenses.length} expenses recorded
            </Text>
          </View>
          <Pressable style={s.addButton} onPress={openAdd}>
            <Plus size={16} color="#FFFFFF" />
            <Text style={s.addButtonText}>Add expense</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={C.orange} style={{ marginTop: 24 }} />
        ) : loadError ? (
          <View style={s.emptyState}>
            <Text style={s.emptyTitle}>Could not load expenses</Text>
            <Text style={s.muted}>{loadError}</Text>
            <Pressable onPress={() => void loadExpenses()}>
              <Text style={[s.addButtonText, { color: C.orange }]}>
                Try again
              </Text>
            </Pressable>
          </View>
        ) : expenses.length === 0 ? (
          <View style={s.emptyState}>
            <Receipt color={C.muted} size={28} />
            <Text style={s.emptyTitle}>No expenses yet</Text>
            <Text style={s.muted}>
              Add your first expense to start tracking spending.
            </Text>
          </View>
        ) : (
          expenses.map((e) => {
            const color =
              e.status === "Approved"
                ? C.green
                : e.status === "Pending"
                  ? C.orange
                  : C.red;
            const StatusIcon =
              e.status === "Approved"
                ? CheckCircle2
                : e.status === "Pending"
                  ? Clock3
                  : XCircle;

            return (
              <View key={e.id} style={s.card}>
                <View style={s.row}>
                  <View style={s.receiptIcon}>
                    <Receipt color={C.orange} size={19} />
                  </View>
                  <View style={s.expenseInfo}>
                    <Text style={s.name}>{e.title}</Text>
                    <Text style={s.muted}>{e.project}</Text>
                  </View>
                  <Text style={s.amount}>{formatINR(e.amount)}</Text>
                </View>

                <View style={s.bottom}>
                  <View style={s.status}>
                    <StatusIcon size={13} color={color} />
                    <Text style={{ color, fontSize: 10, fontWeight: "700" }}>
                      {e.status}
                    </Text>
                  </View>
                  <Text style={s.muted}>{formatDate(e.date)}</Text>
                </View>

                {e.receipt ? (
                  <Text style={s.receiptReference}>Receipt: {e.receipt}</Text>
                ) : null}

                {canReview && (
                  <View style={s.actions}>
                    <Pressable
                      style={s.actionButton}
                      onPress={() => openEdit(e)}
                    >
                      <Pencil size={13} color={C.blue} />
                      <Text style={[s.actionText, { color: C.blue }]}>
                        Edit
                      </Text>
                    </Pressable>
                    <Pressable
                      style={s.actionButton}
                      onPress={() => deleteExpense(e)}
                    >
                      <Trash2 size={13} color={C.red} />
                      <Text style={[s.actionText, { color: C.red }]}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}

        <View style={s.sectionHeader}>
          <View>
            <Text style={s.section}>Workers</Text>
            <Text style={s.sectionHint}>{workers.length} active workers</Text>
          </View>
          {canReview && (
            <Pressable
              style={s.addButton}
              onPress={() => setWorkerModalVisible(true)}
            >
              <Plus size={16} color="#FFFFFF" />
              <Text style={s.addButtonText}>Add worker</Text>
            </Pressable>
          )}
        </View>

        {workers.length === 0 ? (
          <View style={s.emptyState}>
            <Users color={C.muted} size={27} />
            <Text style={s.emptyTitle}>No workers added</Text>
            <Text style={s.muted}>
              Add workers to start tracking their payments.
            </Text>
          </View>
        ) : (
          workers.map((worker) => {
            const workerTotal = workerPayments
              .filter((item) => item.worker_id === worker.id)
              .reduce((sum, item) => sum + item.amount_due, 0);

            const workerPaid = workerPayments
              .filter((item) => item.worker_id === worker.id)
              .reduce((sum, item) => sum + item.paid, 0);

            return (
              <View key={worker.id} style={s.card}>
                <View style={s.row}>
                  <View style={s.workerIcon}>
                    <Users color={C.blue} size={19} />
                  </View>
                  <View style={s.expenseInfo}>
                    <Text style={s.name}>{worker.full_name}</Text>
                    <Text style={s.muted}>
                      {worker.phone || "No phone number"}
                    </Text>
                  </View>
                </View>
                <View style={s.workerStats}>
                  <View>
                    <Text style={s.muted}>Agreed</Text>
                    <Text style={s.workerAmount}>{formatINR(workerTotal)}</Text>
                  </View>
                  <View>
                    <Text style={s.muted}>Paid</Text>
                    <Text style={[s.workerAmount, { color: C.green }]}>
                      {formatINR(workerPaid)}
                    </Text>
                  </View>
                  <View>
                    <Text style={s.muted}>Pending</Text>
                    <Text style={[s.workerAmount, { color: C.orange }]}>
                      {formatINR(Math.max(workerTotal - workerPaid, 0))}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={s.sectionHeader}>
          <View>
            <Text style={s.section}>Worker payments</Text>
            <Text style={s.sectionHint}>
              Agreed amounts and outstanding balances
            </Text>
          </View>
          {canReview && (
            <Pressable style={s.addButton} onPress={openNewWorkerPayment}>
              <Plus size={16} color="#FFFFFF" />
              <Text style={s.addButtonText}>Record</Text>
            </Pressable>
          )}
        </View>

        <View style={s.payrollCard}>
          <View style={s.payrollRow}>
            <View>
              <Text style={s.muted}>TOTAL AGREED</Text>
              <Text style={s.payrollValue}>{formatINR(payroll.due)}</Text>
            </View>
            <View>
              <Text style={s.muted}>TOTAL PAID</Text>
              <Text style={[s.payrollValue, { color: C.green }]}>
                {formatINR(payroll.paid)}
              </Text>
            </View>
          </View>
          <View style={s.payrollDivider} />
          <Text style={s.muted}>OUTSTANDING WORKER PAYMENTS</Text>
          <Text style={[s.total, { color: C.orange }]}>
            {formatINR(payroll.pending)}
          </Text>
        </View>

        {workerPayments.map((item) => (
          <View key={item.id} style={s.card}>
            <View style={s.row}>
              <View style={s.receiptIcon}>
                <Wallet color={C.orange} size={19} />
              </View>
              <View style={s.expenseInfo}>
                <Text style={s.name}>{item.worker_name}</Text>
                <Text style={s.muted}>{item.description}</Text>
              </View>
              <Text style={s.amount}>{formatINR(item.amount_due)}</Text>
            </View>

            <View style={s.workerStats}>
              <View>
                <Text style={s.muted}>Paid</Text>
                <Text style={[s.workerAmount, { color: C.green }]}>
                  {formatINR(item.paid)}
                </Text>
              </View>
              <View>
                <Text style={s.muted}>Pending</Text>
                <Text style={[s.workerAmount, { color: C.orange }]}>
                  {formatINR(item.pending)}
                </Text>
              </View>
              <View>
                <Text style={s.muted}>Due date</Text>
                <Text style={s.workerAmount}>{formatDate(item.due_date)}</Text>
              </View>
            </View>

            {canReview && item.pending > 0 && (
              <Pressable
                style={s.recordPaymentButton}
                onPress={() => openInstallment(item)}
              >
                <Plus size={14} color={C.green} />
                <Text style={[s.actionText, { color: C.green }]}>
                  Record payment
                </Text>
              </Pressable>
            )}
          </View>
        ))}

        <View style={s.sectionHeader}>
          <View>
            <Text style={s.section}>Payment history</Text>
            <Text style={s.sectionHint}>
              {workerTransactions.length} worker transactions
            </Text>
          </View>
        </View>

        {workerTransactions.map((transaction) => (
          <View key={transaction.id} style={s.card}>
            <View style={s.row}>
              <View style={s.receiptIcon}>
                <Wallet color={C.green} size={19} />
              </View>
              <View style={s.expenseInfo}>
                <Text style={s.name}>{transaction.worker_name}</Text>
                <Text style={s.muted}>{transaction.description}</Text>
              </View>
              <Text style={[s.amount, { color: C.green }]}>
                - {formatINR(transaction.amount)}
              </Text>
            </View>
            <View style={s.bottom}>
              <Text style={s.muted}>
                {formatDate(transaction.payment_date)}
              </Text>
              <Text style={s.muted}>
                {transaction.reference || "No reference"}
              </Text>
            </View>
          </View>
        ))}

        <Pressable
          style={[s.exportButton, exporting && { opacity: 0.6 }]}
          onPress={() => void exportPDF()}
          disabled={exporting}
        >
          {exporting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <FileDown size={18} color="#FFFFFF" />
          )}
          <Text style={s.exportButtonText}>
            {exporting ? "Preparing PDF..." : "Export expenses PDF"}
          </Text>
        </Pressable>
      </ScrollView>

      {/* GENERAL EXPENSE MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeForm}
      >
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalTitle}>
                  {editingId ? "Edit expense" : "Add expense"}
                </Text>
                <Text style={s.modalSubtitle}>
                  Enter the expense details below.
                </Text>
              </View>
              <Pressable style={s.closeButton} onPress={closeForm}>
                <X size={19} color={C.text} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={s.fieldLabel}>Expense name *</Text>
              <TextInput
                style={s.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Transport and delivery"
                placeholderTextColor={C.muted}
              />

              <Text style={s.fieldLabel}>Project / category</Text>
              <TextInput
                style={s.input}
                value={project}
                onChangeText={setProject}
                placeholder="e.g. Modular Kitchen · YZ-102"
                placeholderTextColor={C.muted}
              />

              <Text style={s.fieldLabel}>Amount (₹) *</Text>
              <TextInput
                style={s.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                placeholderTextColor={C.muted}
                keyboardType="decimal-pad"
              />

              <Text style={s.fieldLabel}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={s.input}
                value={date}
                onChangeText={setDate}
                placeholder="2026-12-17"
                placeholderTextColor={C.muted}
              />

              <Text style={s.fieldLabel}>Receipt reference (optional)</Text>
              <TextInput
                style={s.input}
                value={receipt}
                onChangeText={setReceipt}
                placeholder="Enter receipt / bill number"
                placeholderTextColor={C.muted}
              />

              {canReview && (
                <>
                  <Text style={s.fieldLabel}>Approval status</Text>
                  <View style={s.statusOptions}>
                    {(
                      ["Pending", "Approved", "Rejected"] as ExpenseStatus[]
                    ).map((item) => {
                      const selected = status === item;
                      const itemColor =
                        item === "Approved"
                          ? C.green
                          : item === "Pending"
                            ? C.orange
                            : C.red;

                      return (
                        <Pressable
                          key={item}
                          onPress={() => setStatus(item)}
                          style={[
                            s.statusOption,
                            selected && {
                              borderColor: itemColor,
                              backgroundColor: isDark ? "#252A38" : "#F7F7FA",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              s.statusOptionText,
                              { color: selected ? itemColor : C.muted },
                            ]}
                          >
                            {item}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {!canReview && (
                <Text style={[s.muted, { marginTop: 12 }]}>
                  Your expense will be submitted as Pending for approval.
                </Text>
              )}

              <Pressable
                style={s.saveButton}
                onPress={saveExpense}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={s.saveButtonText}>
                    {editingId ? "Save changes" : "Add expense"}
                  </Text>
                )}
              </Pressable>
              <Pressable style={s.cancelButton} onPress={closeForm}>
                <Text style={s.cancelButtonText}>Cancel</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ADD WORKER MODAL */}
      <Modal
        visible={workerModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setWorkerModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalTitle}>Add worker</Text>
                <Text style={s.modalSubtitle}>Enter worker details.</Text>
              </View>
              <Pressable
                style={s.closeButton}
                onPress={() => setWorkerModalVisible(false)}
              >
                <X size={19} color={C.text} />
              </Pressable>
            </View>

            <Text style={s.fieldLabel}>Worker name *</Text>
            <TextInput
              style={s.input}
              value={workerName}
              onChangeText={setWorkerName}
              placeholder="Enter full name"
              placeholderTextColor={C.muted}
            />

            <Text style={s.fieldLabel}>Phone number (optional)</Text>
            <TextInput
              style={s.input}
              value={workerPhone}
              onChangeText={setWorkerPhone}
              placeholder="Enter phone number"
              placeholderTextColor={C.muted}
              keyboardType="phone-pad"
            />

            <Pressable
              style={s.saveButton}
              onPress={saveWorker}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={s.saveButtonText}>Save worker</Text>
              )}
            </Pressable>
            <Pressable
              style={s.cancelButton}
              onPress={() => setWorkerModalVisible(false)}
            >
              <Text style={s.cancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* WORKER PAYMENT MODAL */}
      <Modal
        visible={paymentModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPaymentModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={s.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalTitle}>
                  {selectedPaymentId ? "Record payment" : "New worker payment"}
                </Text>
                <Text style={s.modalSubtitle}>
                  {selectedPaymentId
                    ? "Record an instalment against the outstanding amount."
                    : "Enter the agreed amount and any initial payment."}
                </Text>
              </View>
              <Pressable
                style={s.closeButton}
                onPress={() => setPaymentModalVisible(false)}
              >
                <X size={19} color={C.text} />
              </Pressable>
            </View>

            {!selectedPaymentId && (
              <>
                <Text style={s.fieldLabel}>Select worker *</Text>
                <View style={s.workerPicker}>
                  {workers.map((worker) => (
                    <Pressable
                      key={worker.id}
                      onPress={() => setSelectedWorkerId(worker.id)}
                      style={[
                        s.workerChoice,
                        selectedWorkerId === worker.id &&
                          s.workerChoiceSelected,
                      ]}
                    >
                      <Text
                        style={[
                          s.workerChoiceText,
                          selectedWorkerId === worker.id && { color: C.orange },
                        ]}
                      >
                        {worker.full_name}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={s.fieldLabel}>Description</Text>
                <TextInput
                  style={s.input}
                  value={paymentDescription}
                  onChangeText={setPaymentDescription}
                  placeholder="e.g. Kitchen installation work"
                  placeholderTextColor={C.muted}
                />

                <Text style={s.fieldLabel}>Total agreed amount (₹) *</Text>
                <TextInput
                  style={s.input}
                  value={paymentDue}
                  onChangeText={setPaymentDue}
                  placeholder="0.00"
                  placeholderTextColor={C.muted}
                  keyboardType="decimal-pad"
                />
              </>
            )}

            <Text style={s.fieldLabel}>
              {selectedPaymentId
                ? "Payment amount (₹) *"
                : "Initial amount paid (₹) *"}
            </Text>
            <TextInput
              style={s.input}
              value={paymentAmount}
              onChangeText={setPaymentAmount}
              placeholder="0.00"
              placeholderTextColor={C.muted}
              keyboardType="decimal-pad"
            />

            <Text style={s.fieldLabel}>Payment date (YYYY-MM-DD)</Text>
            <TextInput
              style={s.input}
              value={paymentDate}
              onChangeText={setPaymentDate}
              placeholder="2026-12-18"
              placeholderTextColor={C.muted}
            />

            <Text style={s.fieldLabel}>Payment reference (optional)</Text>
            <TextInput
              style={s.input}
              value={paymentReference}
              onChangeText={setPaymentReference}
              placeholder="Transaction ID / cash reference"
              placeholderTextColor={C.muted}
            />

            <Pressable
              style={s.saveButton}
              onPress={saveWorkerPayment}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={s.saveButtonText}>Save payment</Text>
              )}
            </Pressable>
            <Pressable
              style={s.cancelButton}
              onPress={() => setPaymentModalVisible(false)}
            >
              <Text style={s.cancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(C: {
  bg: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  orange: string;
  green: string;
  blue: string;
  red: string;
  iconBg: string;
  input: string;
}) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: C.bg },
    content: { padding: 20, paddingBottom: 35 },
    eyebrow: {
      color: C.orange,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 2,
      marginTop: 12,
    },
    title: { color: C.text, fontSize: 28, fontWeight: "900", marginTop: 8 },
    subtitle: { color: C.muted, fontSize: 12, marginTop: 6, marginBottom: 22 },
    totalCard: {
      backgroundColor: C.card,
      borderRadius: 18,
      padding: 19,
      borderWidth: 1,
      borderColor: C.border,
    },
    totalIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: C.iconBg,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 17,
    },
    muted: { color: C.muted, fontSize: 10 },
    total: { color: C.text, fontSize: 30, fontWeight: "900", marginTop: 7 },
    totalHint: { color: C.muted, fontSize: 10, marginTop: 5 },
    stats: {
      flexDirection: "row",
      justifyContent: "space-between",
      backgroundColor: C.card,
      padding: 17,
      borderRadius: 16,
      marginTop: 12,
      borderWidth: 1,
      borderColor: C.border,
    },
    stat: { alignItems: "center", flex: 1 },
    statNumber: { fontSize: 21, fontWeight: "900", marginBottom: 5 },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 27,
      marginBottom: 13,
      gap: 10,
    },
    section: { color: C.text, fontSize: 16, fontWeight: "800" },
    sectionHint: { color: C.muted, fontSize: 10, marginTop: 4 },
    addButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: C.orange,
      borderRadius: 11,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },
    addButtonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
    card: {
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 15,
      marginBottom: 11,
      borderWidth: 1,
      borderColor: C.border,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 11 },
    receiptIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: C.iconBg,
      alignItems: "center",
      justifyContent: "center",
    },
    workerIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: C.input,
      alignItems: "center",
      justifyContent: "center",
    },
    expenseInfo: { flex: 1 },
    name: { color: C.text, fontSize: 12, fontWeight: "800", marginBottom: 5 },
    amount: { color: C.text, fontSize: 12, fontWeight: "800" },
    bottom: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 14,
      paddingTop: 11,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },
    status: { flexDirection: "row", alignItems: "center", gap: 5 },
    receiptReference: { color: C.muted, fontSize: 10, marginTop: 9 },
    actions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 16,
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },
    actionButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingVertical: 3,
    },
    actionText: { fontSize: 10, fontWeight: "700" },
    emptyState: {
      alignItems: "center",
      padding: 28,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.card,
      gap: 9,
    },
    emptyTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
    workerStats: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 14,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: C.border,
      gap: 8,
    },
    workerAmount: {
      color: C.text,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 5,
    },
    payrollCard: {
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 17,
      borderWidth: 1,
      borderColor: C.border,
    },
    payrollRow: { flexDirection: "row", justifyContent: "space-between" },
    payrollValue: {
      color: C.text,
      fontSize: 17,
      fontWeight: "900",
      marginTop: 7,
    },
    payrollDivider: {
      height: 1,
      backgroundColor: C.border,
      marginVertical: 16,
    },
    recordPaymentButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 13,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },
    exportButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: C.orange,
      padding: 15,
      borderRadius: 13,
      marginTop: 20,
    },
    exportButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
    modalOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.58)",
    },
    modalCard: {
      maxHeight: "92%",
      backgroundColor: C.card,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: 28,
      borderWidth: 1,
      borderColor: C.border,
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    modalTitle: { color: C.text, fontSize: 20, fontWeight: "900" },
    modalSubtitle: { color: C.muted, fontSize: 11, marginTop: 5 },
    closeButton: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: C.input,
      alignItems: "center",
      justifyContent: "center",
    },
    fieldLabel: {
      color: C.text,
      fontSize: 11,
      fontWeight: "700",
      marginBottom: 7,
      marginTop: 12,
    },
    input: {
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 11,
      paddingHorizontal: 13,
      paddingVertical: 12,
      color: C.text,
      fontSize: 12,
    },
    statusOptions: { flexDirection: "row", gap: 8 },
    statusOption: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 11,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.input,
    },
    statusOptionText: { fontSize: 10, fontWeight: "800" },
    saveButton: {
      backgroundColor: C.orange,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 22,
    },
    saveButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
    cancelButton: { paddingVertical: 13, alignItems: "center" },
    cancelButtonText: { color: C.muted, fontSize: 11, fontWeight: "700" },
    workerPicker: { gap: 8 },
    workerChoice: {
      padding: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.input,
    },
    workerChoiceSelected: { borderColor: C.orange },
    workerChoiceText: { color: C.text, fontSize: 12, fontWeight: "700" },
  });
}
