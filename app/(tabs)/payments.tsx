import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowDownLeft,
  Wallet,
  Clock3,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  FileText,
} from "lucide-react-native";
import * as Print from "expo-print";
import { useAppTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

type Payment = {
  id: string;
  name: string;
  invoiceNumber: string;
  project: string;
  amount: number;
  gst: number | null;
  received: number;
  date: string;
  type: string;
};

const formatCurrency = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;

const formatDate = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const parseAmount = (value: string) => {
  const parsed = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });

export default function PaymentsScreen() {
  const { colors: theme, isDark } = useAppTheme();
  const { profile, session } = useAuth();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [projectName, setProjectName] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [gstInput, setGstInput] = useState("");
  const [receivedInput, setReceivedInput] = useState("");
  const [paymentType, setPaymentType] = useState("Customer payment");

  const canManage = profile?.role === "owner" || profile?.role === "accountant";

  const C = {
    bg: theme.background,
    card: theme.surface,
    border: theme.border,
    text: theme.text,
    muted: theme.textSecondary,
    green: theme.green,
    purple: theme.primary,
    orange: theme.orange,
    red: theme.red,
    hero: isDark ? "#292451" : "#EEE9FF",
    heroBorder: isDark ? "#51477C" : "#D8CEFF",
    heroText: isDark ? "#C7C0E8" : "#6553A6",
    iconBg: isDark ? "#173B37" : "#E2F7F0",
    input: isDark ? "#191E32" : "#F7F7FB",
    pendingBg: isDark ? "#49301F" : "#FFF0E3",
  };

  const s = createStyles(C);

  const loadPayments = useCallback(async () => {
    if (!profile?.company_id) {
      setPayments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("payments")
      .select(
        "id, customer_name, invoice_number, project_label, amount, gst_amount, received_amount, transaction_date, payment_type",
      )
      .eq("company_id", profile.company_id)
      .order("transaction_date", { ascending: false });

    if (error) {
      setLoadError(error.message);
      setPayments([]);
    } else {
      setPayments(
        (data ?? []).map((item) => ({
          id: item.id,
          name: item.customer_name ?? "",
          invoiceNumber: item.invoice_number ?? "",
          project: item.project_label ?? "General payment",
          amount: Number(item.amount ?? 0),
          gst: item.gst_amount == null ? null : Number(item.gst_amount),
          received: Number(item.received_amount ?? 0),
          date: item.transaction_date ? formatDate(item.transaction_date) : "—",
          type: item.payment_type ?? "Customer payment",
        })),
      );
    }

    setLoading(false);
  }, [profile?.company_id]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const totals = useMemo(
    () =>
      payments.reduce(
        (result, payment) => {
          result.received += payment.received;
          result.pending += Math.max(
            payment.amount + (payment.gst ?? 0) - payment.received,
            0,
          );
          return result;
        },
        { received: 0, pending: 0 },
      ),
    [payments],
  );

  const resetForm = () => {
    setCustomerName("");
    setInvoiceNumber("");
    setProjectName("");
    setAmountInput("");
    setGstInput("");
    setReceivedInput("");
    setPaymentType("Customer payment");
    setEditingId(null);
    setShowForm(false);
  };

  const openAddForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (payment: Payment) => {
    setEditingId(payment.id);
    setCustomerName(payment.name);
    setInvoiceNumber(payment.invoiceNumber);
    setProjectName(payment.project);
    setAmountInput(String(payment.amount));
    setGstInput(payment.gst === null ? "" : String(payment.gst));
    setReceivedInput(String(payment.received));
    setPaymentType(payment.type);
    setShowForm(true);
  };

  const savePayment = async () => {
    if (!profile?.company_id || !session?.user.id) {
      Alert.alert("Account unavailable", "Please sign in again.");
      return;
    }

    const name = customerName.trim();
    const amount = parseAmount(amountInput);
    const gst = gstInput.trim() === "" ? 0 : parseAmount(gstInput);
    const received = parseAmount(receivedInput);
    const total = amount + gst;

    if (!name || amount <= 0) {
      Alert.alert(
        "Missing information",
        "Enter a customer name and a valid amount.",
      );
      return;
    }

    if (received > total) {
      Alert.alert(
        "Check received amount",
        "Received amount cannot exceed the total including GST.",
      );
      return;
    }

    setSaving(true);

    const values = {
      customer_name: name,
      invoice_number: invoiceNumber.trim() || null,
      project_label: projectName.trim() || "General payment",
      amount,
      gst_amount: gst,
      received_amount: received,
      payment_type: paymentType.trim() || "Customer payment",
      transaction_date: new Date().toISOString(),
    };

    const result = editingId
      ? await supabase
          .from("payments")
          .update(values)
          .eq("id", editingId)
          .eq("company_id", profile.company_id)
      : await supabase.from("payments").insert({
          ...values,
          company_id: profile.company_id,
          created_by: session.user.id,
        });

    setSaving(false);

    if (result.error) {
      Alert.alert("Could not save payment", result.error.message);
      return;
    }

    resetForm();
    await loadPayments();
  };

  const deletePayment = (payment: Payment) => {
    Alert.alert(
      "Delete transaction?",
      `Delete the payment record for ${payment.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase
              .from("payments")
              .delete()
              .eq("id", payment.id)
              .eq("company_id", profile?.company_id);

            if (error) {
              Alert.alert("Could not delete payment", error.message);
              return;
            }

            await loadPayments();
          },
        },
      ],
    );
  };

  const exportPaymentsPDF = async () => {
    if (exporting) return;

    if (loading) {
      Alert.alert("Please wait", "Payments are still loading.");
      return;
    }

    if (loadError) {
      Alert.alert("Cannot export", "Please reload your payments first.");
      return;
    }

    if (payments.length === 0) {
      Alert.alert(
        "No payments available",
        "Add payment records before exporting.",
      );
      return;
    }

    setExporting(true);

    try {
      const rows = payments
        .map((payment) => {
          const total = payment.amount + (payment.gst ?? 0);
          const pending = Math.max(total - payment.received, 0);

          return `
            <tr>
              <td>${escapeHtml(payment.name)}</td>
              <td>${escapeHtml(payment.invoiceNumber || "—")}</td>
              <td>${escapeHtml(payment.project)}</td>
              <td>${escapeHtml(payment.date)}</td>
              <td>${escapeHtml(payment.type)}</td>
              <td class="number">${escapeHtml(formatCurrency(total))}</td>
              <td class="number">${escapeHtml(formatCurrency(payment.received))}</td>
              <td class="number">${escapeHtml(formatCurrency(pending))}</td>
            </tr>
          `;
        })
        .join("");

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <style>
            * { box-sizing: border-box; }
            body {
              font-family: Arial, sans-serif;
              padding: 24px;
              color: #202638;
            }
            h1 { font-size: 24px; margin-bottom: 5px; }
            h2 { font-size: 16px; margin-top: 28px; }
            .subtitle { color: #687386; font-size: 11px; }
            .summary {
              display: flex;
              gap: 12px;
              margin: 24px 0;
            }
            .summary-card {
              flex: 1;
              padding: 13px;
              background: #f2f3f8;
              border-radius: 8px;
            }
            .label { font-size: 10px; color: #687386; }
            .value {
              font-size: 17px;
              font-weight: bold;
              margin-top: 7px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 15px;
            }
            th, td {
              padding: 9px 6px;
              border-bottom: 1px solid #e3e6ec;
              text-align: left;
              font-size: 9px;
            }
            th { background: #f0f2f5; }
            .number { text-align: right; white-space: nowrap; }
            .footer {
              margin-top: 28px;
              font-size: 10px;
              color: #687386;
            }
            @media print {
              body { padding: 10px; }
            }
          </style>
        </head>
        <body>
          <h1>YAAZA — Payments Report</h1>
          <p class="subtitle">
            Generated on ${escapeHtml(new Date().toLocaleDateString("en-IN"))}
          </p>

          <div class="summary">
            <div class="summary-card">
              <div class="label">Total received</div>
              <div class="value">${escapeHtml(
                formatCurrency(totals.received),
              )}</div>
            </div>
            <div class="summary-card">
              <div class="label">Total pending</div>
              <div class="value">${escapeHtml(
                formatCurrency(totals.pending),
              )}</div>
            </div>
            <div class="summary-card">
              <div class="label">Transactions</div>
              <div class="value">${payments.length}</div>
            </div>
          </div>

          <h2>Payment transactions</h2>

          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Invoice</th>
                <th>Project</th>
                <th>Date</th>
                <th>Type</th>
                <th class="number">Total</th>
                <th class="number">Received</th>
                <th class="number">Pending</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>

          <p class="footer">
            YAAZA Business Management — Payments Statement
          </p>
        </body>
        </html>
      `;

      await Print.printAsync({ html });
    } catch (error) {
      console.error("Payments PDF export error:", error);

      Alert.alert(
        "PDF export failed",
        error instanceof Error
          ? error.message
          : "Unable to generate the payments report.",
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
        <Text style={s.eyebrow}>FINANCE</Text>
        <Text style={s.title}>Payments</Text>
        <Text style={s.subtitle}>
          Record customer payments and keep track of outstanding amounts.
        </Text>

        <View style={s.hero}>
          <View style={s.heroTop}>
            <Wallet color={C.purple} size={21} />
            <Text style={s.heroLabel}>TOTAL RECEIVED</Text>
          </View>
          <Text style={s.amount}>{formatCurrency(totals.received)}</Text>
          <Text style={s.heroCaption}>All recorded payments</Text>
        </View>

        <View style={s.stats}>
          <View style={s.stat}>
            <Text style={s.statValue}>{payments.length}</Text>
            <Text style={s.muted}>Transactions</Text>
          </View>
          <View style={s.stat}>
            <Text style={[s.statValue, { color: C.orange }]}>
              {formatCurrency(totals.pending)}
            </Text>
            <Text style={s.muted}>Total pending</Text>
          </View>
        </View>

        {canManage && (
          <Pressable style={s.addButton} onPress={openAddForm}>
            <Plus size={18} color="#FFFFFF" />
            <Text style={s.addButtonText}>Add payment</Text>
          </Pressable>
        )}

        <Pressable
          style={[s.exportButton, exporting && { opacity: 0.6 }]}
          onPress={() => void exportPaymentsPDF()}
          disabled={exporting || loading}
        >
          {exporting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <FileText size={18} color="#FFFFFF" />
          )}
          <Text style={s.exportButtonText}>
            {exporting ? "Preparing report..." : "Export Payments PDF"}
          </Text>
        </Pressable>

        {!canManage && (
          <Text style={[s.muted, { marginTop: 14 }]}>
            Only Owners and Accountants can manage payment records.
          </Text>
        )}

        {showForm && canManage && (
          <View style={s.formCard}>
            <View style={s.formHeader}>
              <Text style={s.formTitle}>
                {editingId ? "Edit transaction" : "New payment"}
              </Text>
              <Pressable onPress={resetForm} hitSlop={8}>
                <X size={20} color={C.muted} />
              </Pressable>
            </View>

            <Text style={s.fieldLabel}>Customer / person name *</Text>
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Enter name"
              placeholderTextColor={C.muted}
              style={s.input}
            />

            <Text style={s.fieldLabel}>Invoice number (optional)</Text>
            <TextInput
              value={invoiceNumber}
              onChangeText={setInvoiceNumber}
              placeholder="e.g. INV-2026-001"
              placeholderTextColor={C.muted}
              style={s.input}
            />

            <Text style={s.fieldLabel}>Project / description (optional)</Text>
            <TextInput
              value={projectName}
              onChangeText={setProjectName}
              placeholder="e.g. Modular kitchen · YZ-102"
              placeholderTextColor={C.muted}
              style={s.input}
            />

            <Text style={s.fieldLabel}>Amount (₹) *</Text>
            <TextInput
              value={amountInput}
              onChangeText={setAmountInput}
              placeholder="Enter total amount before GST"
              placeholderTextColor={C.muted}
              keyboardType="decimal-pad"
              style={s.input}
            />

            <Text style={s.fieldLabel}>GST amount (₹) — optional</Text>
            <TextInput
              value={gstInput}
              onChangeText={setGstInput}
              placeholder="Leave blank if not applicable"
              placeholderTextColor={C.muted}
              keyboardType="decimal-pad"
              style={s.input}
            />

            <Text style={s.fieldLabel}>Amount received (₹)</Text>
            <TextInput
              value={receivedInput}
              onChangeText={setReceivedInput}
              placeholder="Enter amount received (0 if unpaid)"
              placeholderTextColor={C.muted}
              keyboardType="decimal-pad"
              style={s.input}
            />

            <Text style={s.fieldLabel}>Payment type (optional)</Text>
            <TextInput
              value={paymentType}
              onChangeText={setPaymentType}
              placeholder="Advance, milestone, final payment..."
              placeholderTextColor={C.muted}
              style={s.input}
            />

            <View style={s.calculationBox}>
              <View style={s.calculationRow}>
                <Text style={s.calculationLabel}>Total including GST</Text>
                <Text style={s.calculationValue}>
                  {formatCurrency(
                    parseAmount(amountInput) + parseAmount(gstInput),
                  )}
                </Text>
              </View>
              <View style={s.calculationRow}>
                <Text style={s.calculationLabel}>Pending amount</Text>
                <Text style={[s.calculationValue, { color: C.orange }]}>
                  {formatCurrency(
                    Math.max(
                      parseAmount(amountInput) +
                        parseAmount(gstInput) -
                        parseAmount(receivedInput),
                      0,
                    ),
                  )}
                </Text>
              </View>
            </View>

            <Pressable
              style={s.saveButton}
              onPress={() => void savePayment()}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Check size={17} color="#FFFFFF" />
              )}
              <Text style={s.saveButtonText}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add transaction"}
              </Text>
            </Pressable>
          </View>
        )}

        <Text style={s.section}>Payment transactions</Text>

        {loading ? (
          <ActivityIndicator color={C.purple} style={{ marginTop: 24 }} />
        ) : loadError ? (
          <View style={s.emptyState}>
            <Text style={s.emptyTitle}>Could not load payments</Text>
            <Text style={s.muted}>{loadError}</Text>
            <Pressable onPress={() => void loadPayments()}>
              <Text style={[s.addButtonText, { color: C.purple }]}>
                Try again
              </Text>
            </Pressable>
          </View>
        ) : payments.length === 0 ? (
          <View style={s.emptyState}>
            <Wallet size={27} color={C.muted} />
            <Text style={s.emptyTitle}>No transactions yet</Text>
            <Text style={s.muted}>Add a payment to get started.</Text>
          </View>
        ) : (
          payments.map((payment) => {
            const total = payment.amount + (payment.gst ?? 0);
            const pending = Math.max(total - payment.received, 0);

            return (
              <View key={payment.id} style={s.card}>
                <View style={s.row}>
                  <View style={s.icon}>
                    <ArrowDownLeft color={C.green} size={20} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{payment.name}</Text>
                    <Text style={s.muted}>
                      {payment.project}
                      {payment.invoiceNumber
                        ? ` · ${payment.invoiceNumber}`
                        : ""}
                    </Text>
                  </View>

                  {canManage && (
                    <View style={s.actions}>
                      <Pressable
                        onPress={() => openEditForm(payment)}
                        hitSlop={7}
                        style={s.actionButton}
                      >
                        <Pencil size={15} color={C.purple} />
                      </Pressable>

                      <Pressable
                        onPress={() => deletePayment(payment)}
                        hitSlop={7}
                        style={s.actionButton}
                      >
                        <Trash2 size={15} color={C.red} />
                      </Pressable>
                    </View>
                  )}
                </View>

                <View style={s.transactionAmounts}>
                  <View style={s.amountColumn}>
                    <Text style={s.amountCaption}>Total amount</Text>
                    <Text style={s.amountValue}>{formatCurrency(total)}</Text>
                  </View>

                  <View style={s.amountColumn}>
                    <Text style={s.amountCaption}>Received / income</Text>
                    <Text style={[s.amountValue, { color: C.green }]}>
                      {formatCurrency(payment.received)}
                    </Text>
                  </View>

                  <View style={s.amountColumn}>
                    <Text style={s.amountCaption}>Pending</Text>
                    <Text
                      style={[
                        s.amountValue,
                        {
                          color: pending > 0 ? C.orange : C.green,
                        },
                      ]}
                    >
                      {formatCurrency(pending)}
                    </Text>
                  </View>
                </View>

                <View style={s.bottom}>
                  <Text style={s.type}>{payment.type}</Text>
                  <View style={s.date}>
                    <Clock3 size={11} color={C.muted} />
                    <Text style={s.muted}>{payment.date}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(C: {
  bg: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  green: string;
  purple: string;
  orange: string;
  red: string;
  hero: string;
  heroBorder: string;
  heroText: string;
  iconBg: string;
  input: string;
  pendingBg: string;
}) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: C.bg,
    },
    content: {
      padding: 20,
      paddingBottom: 35,
    },
    eyebrow: {
      color: C.purple,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 2,
      marginTop: 12,
    },
    title: {
      color: C.text,
      fontSize: 28,
      fontWeight: "900",
      marginTop: 8,
    },
    subtitle: {
      color: C.muted,
      fontSize: 12,
      marginTop: 6,
      marginBottom: 22,
      lineHeight: 17,
    },
    hero: {
      backgroundColor: C.hero,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: C.heroBorder,
    },
    heroTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    heroLabel: {
      color: C.heroText,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1,
    },
    amount: {
      color: C.text,
      fontSize: 32,
      fontWeight: "900",
      marginTop: 16,
    },
    heroCaption: {
      color: C.heroText,
      fontSize: 11,
      marginTop: 6,
    },
    stats: {
      flexDirection: "row",
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 17,
      marginTop: 13,
      borderWidth: 1,
      borderColor: C.border,
    },
    stat: {
      flex: 1,
    },
    statValue: {
      color: C.text,
      fontSize: 20,
      fontWeight: "900",
      marginBottom: 5,
    },
    muted: {
      color: C.muted,
      fontSize: 10,
    },
    addButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: C.purple,
      borderRadius: 14,
      paddingVertical: 13,
      marginTop: 14,
    },
    addButtonText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "800",
    },
    exportButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      backgroundColor: C.green,
      borderRadius: 14,
      paddingVertical: 13,
      marginTop: 10,
    },
    exportButtonText: {
      color: "#071A16",
      fontSize: 12,
      fontWeight: "900",
    },
    formCard: {
      backgroundColor: C.card,
      borderRadius: 17,
      padding: 16,
      borderWidth: 1,
      borderColor: C.border,
      marginTop: 13,
    },
    formHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    formTitle: {
      color: C.text,
      fontSize: 15,
      fontWeight: "800",
    },
    fieldLabel: {
      color: C.text,
      fontSize: 11,
      fontWeight: "700",
      marginBottom: 7,
      marginTop: 11,
    },
    input: {
      color: C.text,
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 12,
    },
    calculationBox: {
      backgroundColor: C.input,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.border,
      padding: 12,
      marginTop: 15,
      gap: 10,
    },
    calculationRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    calculationLabel: {
      color: C.muted,
      fontSize: 11,
    },
    calculationValue: {
      color: C.text,
      fontSize: 12,
      fontWeight: "800",
    },
    saveButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: C.green,
      borderRadius: 12,
      paddingVertical: 12,
      marginTop: 16,
    },
    saveButtonText: {
      color: "#071A16",
      fontSize: 12,
      fontWeight: "900",
    },
    section: {
      color: C.text,
      fontSize: 16,
      fontWeight: "800",
      marginTop: 26,
      marginBottom: 13,
    },
    card: {
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 14,
      marginBottom: 11,
      borderWidth: 1,
      borderColor: C.border,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    icon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: C.iconBg,
      alignItems: "center",
      justifyContent: "center",
    },
    name: {
      color: C.text,
      fontSize: 12,
      fontWeight: "800",
      marginBottom: 5,
    },
    actions: {
      flexDirection: "row",
      gap: 5,
    },
    actionButton: {
      width: 29,
      height: 29,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.input,
    },
    transactionAmounts: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 7,
      marginTop: 15,
      paddingVertical: 11,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: C.border,
    },
    amountColumn: {
      flex: 1,
    },
    amountCaption: {
      color: C.muted,
      fontSize: 9,
      marginBottom: 5,
    },
    amountValue: {
      color: C.text,
      fontSize: 11,
      fontWeight: "900",
    },
    bottom: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 11,
    },
    type: {
      color: C.muted,
      fontSize: 10,
    },
    date: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.card,
      borderRadius: 16,
      padding: 28,
      borderWidth: 1,
      borderColor: C.border,
      gap: 9,
    },
    emptyTitle: {
      color: C.text,
      fontSize: 13,
      fontWeight: "800",
    },
  });
}
