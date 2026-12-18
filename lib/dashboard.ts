
import { supabase } from "@/lib/supabase";

export type DashboardData = {
  totalCollections: number;
  netBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  activeProjects: number;
  pendingApprovals: number;
  pendingAmount: number;
  pendingWorkerPayments: number;
  recentPayments: {
    id: string;
    customer_name: string | null;
    project_label: string | null;
    received_amount: number;
    transaction_date: string;
  }[];
  recentExpenses: {
    id: string;
    title: string;
    project_label: string | null;
    amount: number;
    status: string;
    expense_date: string;
  }[];
  latestProject: {
    id: string;
    name: string;
    project_code: string | null;
    customer_name: string | null;
    progress: number | null;
    due_date: string | null;
  } | null;
};

export async function getDashboardData(
  companyId: string,
): Promise<DashboardData> {
  const now = new Date();

  const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1,
  ).toISOString().slice(0, 10);

  const nextMonthStart = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1,
  ).toISOString().slice(0, 10);

  const [
    paymentsResult,
    monthlyPaymentsResult,
    expensesResult,
    monthlyExpensesResult,
    workerTransactionsResult,
    monthlyWorkerTransactionsResult,
    workerObligationsResult,
    projectsResult,
  ] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, customer_name, project_label, amount, gst_amount, received_amount, transaction_date",
      )
      .eq("company_id", companyId),

    supabase
      .from("payments")
      .select("received_amount")
      .eq("company_id", companyId)
      .gte("transaction_date", monthStart)
      .lt("transaction_date", nextMonthStart),

    supabase
      .from("expenses")
      .select("id, title, project_label, amount, status, expense_date")
      .eq("company_id", companyId)
      .order("expense_date", { ascending: false }),

    supabase
      .from("expenses")
      .select("amount")
      .eq("company_id", companyId)
      .eq("status", "Approved")
      .gte("expense_date", monthStart)
      .lt("expense_date", nextMonthStart),

    supabase
      .from("worker_payment_transactions")
      .select("amount, payment_date")
      .eq("company_id", companyId),

    supabase
      .from("worker_payment_transactions")
      .select("amount")
      .eq("company_id", companyId)
      .gte("payment_date", monthStart)
      .lt("payment_date", nextMonthStart),

    supabase
      .from("worker_payments")
      .select("id, amount_due")
      .eq("company_id", companyId),

    supabase
      .from("projects")
      .select(
        "id, name, project_code, customer_name, status, progress, due_date",
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false }),
  ]);

  const results = [
    paymentsResult,
    monthlyPaymentsResult,
    expensesResult,
    monthlyExpensesResult,
    workerTransactionsResult,
    monthlyWorkerTransactionsResult,
    workerObligationsResult,
    projectsResult,
  ];

  const failedQuery = results.find((result) => result.error);

  if (failedQuery?.error) {
    throw new Error(failedQuery.error.message);
  }

  const payments = paymentsResult.data ?? [];
  const monthlyPayments = monthlyPaymentsResult.data ?? [];
  const expenses = expensesResult.data ?? [];
  console.log(
  "[Dashboard] Expenses:",
  expenses.map((expense) => ({
    title: expense.title,
    amount: expense.amount,
    status: expense.status,
    date: expense.expense_date,
  })),
);
const monthlyExpenseRows = monthlyExpensesResult.data ?? [];
  const workerTransactions = workerTransactionsResult.data ?? [];
  const monthlyWorkerTransactions =
    monthlyWorkerTransactionsResult.data ?? [];
  const obligations = workerObligationsResult.data ?? [];
  const projects = projectsResult.data ?? [];

  // All customer payments actually received.
  const totalCollections = payments.reduce(
    (sum, payment) =>
      sum + Number(payment.received_amount ?? 0),
    0,
  );

  // Customer income received during this month.
  const monthlyIncome = monthlyPayments.reduce(
    (sum, payment) =>
      sum + Number(payment.received_amount ?? 0),
    0,
  );

  // Approved expenses across all time.
  const totalApprovedExpenses = expenses.reduce(
    (sum, expense) =>
      expense.status?.toLowerCase() === "approved"
        ? sum + Number(expense.amount ?? 0)
        : sum,
    0,
  );

  // Approved expenses during this month.
const approvedExpensesThisMonth = expenses.reduce(
  (sum, expense) => {
    const isApproved =
      expense.status?.trim().toLowerCase() === "approved";

    const isThisMonth =
      expense.expense_date >= monthStart &&
      expense.expense_date < nextMonthStart;

    if (!isApproved || !isThisMonth) return sum;

    return sum + Number(expense.amount ?? 0);
  },
  0,
);
  // Actual worker payments made across all time.
  const totalWorkerPaid = workerTransactions.reduce(
    (sum, transaction) =>
      sum + Number(transaction.amount ?? 0),
    0,
  );

  // Actual worker payments made during this month.
  const workerExpensesThisMonth =
    monthlyWorkerTransactions.reduce(
      (sum, transaction) =>
        sum + Number(transaction.amount ?? 0),
      0,
    );

  // Net business balance = received income - actual outflows.
  const netBalance =
    totalCollections - totalApprovedExpenses - totalWorkerPaid;

  const monthlyExpenses =
    approvedExpensesThisMonth + workerExpensesThisMonth;

  const pendingApprovals = expenses.filter(
    (expense) =>
      expense.status?.toLowerCase() === "pending",
  ).length;

  // Outstanding customer balance, including GST.
  const pendingAmount = payments.reduce(
    (sum, payment) => {
      const invoiceTotal =
        Number(payment.amount ?? 0) +
        Number(payment.gst_amount ?? 0);

      return (
        sum +
        Math.max(
          invoiceTotal - Number(payment.received_amount ?? 0),
          0,
        )
      );
    },
    0,
  );

  const totalWorkerDue = obligations.reduce(
    (sum, obligation) =>
      sum + Number(obligation.amount_due ?? 0),
    0,
  );

  const pendingWorkerPayments = Math.max(
    0,
    totalWorkerDue - totalWorkerPaid,
  );

  const activeProjects = projects.filter(
    (project) =>
      !["completed", "cancelled"].includes(
        project.status?.toLowerCase() ?? "",
      ),
  );

  return {
    totalCollections,
    netBalance,
    monthlyIncome,
    monthlyExpenses,
    activeProjects: activeProjects.length,
    pendingApprovals,
    pendingAmount,
    pendingWorkerPayments,

    recentPayments: [...payments]
      .sort(
        (a, b) =>
          new Date(b.transaction_date).getTime() -
          new Date(a.transaction_date).getTime(),
      )
      .slice(0, 5)
      .map((payment) => ({
        id: payment.id,
        customer_name: payment.customer_name,
        project_label: payment.project_label,
        received_amount: Number(payment.received_amount ?? 0),
        transaction_date: payment.transaction_date,
      })),

    recentExpenses: expenses.slice(0, 5).map((expense) => ({
      id: expense.id,
      title: expense.title,
      project_label: expense.project_label,
      amount: Number(expense.amount ?? 0),
      status: expense.status,
      expense_date: expense.expense_date,
    })),

    latestProject: activeProjects[0]
      ? {
          id: activeProjects[0].id,
          name: activeProjects[0].name,
          project_code: activeProjects[0].project_code,
          customer_name: activeProjects[0].customer_name,
          progress: activeProjects[0].progress,
          due_date: activeProjects[0].due_date,
        }
      : null,
  };
}
