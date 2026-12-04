export type UserRole = 'admin' | 'manager' | 'viewer';
export type UserStatus = 'active' | 'invited';
export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type Priority = 'low' | 'medium' | 'high';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';
export type TaskStatus = 'backlog' | 'in_progress' | 'in_review' | 'done';
export type CurrencyCode = 'USD' | 'EUR' | 'PLN';
export type LanguageCode = 'en' | 'pl';
export type DashboardRange = '7d' | '30d' | '90d' | 'all';

export interface NotificationPreferences {
  emailAlerts: boolean;
  invoiceReminders: boolean;
  weeklyDigest: boolean;
  securityAlerts: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle: string;
  status: UserStatus;
  avatarColor: string;
  notifications: NotificationPreferences;
  createdAt: string;
}

export interface Order {
  id: string;
  customer: string;
  title: string;
  status: OrderStatus;
  priority: Priority;
  amount: number;
  createdAt: string;
  dueDate: string;
  assigneeId: string;
  notes: string;
}

export interface OrdersListResponse {
  data: Order[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  orderId?: string;
  customer: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  items: InvoiceLineItem[];
  discountPercent: number;
  taxPercent: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  notes: string;
}

export interface TaskComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string;
  orderId?: string;
  dueDate: string;
  comments: TaskComment[];
  createdAt: string;
}

export interface WorkspaceSettings {
  companyName: string;
  currency: CurrencyCode;
  defaultTaxRate: number;
  compactMode: boolean;
  language: LanguageCode;
}

export interface DashboardSummary {
  range: DashboardRange;
  kpis: {
    totalRevenue: number;
    activeOrders: number;
    pendingInvoicesCount: number;
    pendingInvoicesAmount: number;
    completionRate: number;
    totalOrders: number;
  };
  revenueByMonth: Array<{
    month: string;
    revenue: number;
    orders: number;
  }>;
  ordersByStatus: Array<{
    status: OrderStatus;
    count: number;
  }>;
}

export interface SettingsResponse {
  profile: User | null;
  notifications: NotificationPreferences | null;
  workspace: WorkspaceSettings;
}
