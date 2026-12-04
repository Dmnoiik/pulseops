import type {
  DashboardRange,
  DashboardSummary,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  NotificationPreferences,
  Order,
  OrdersListResponse,
  OrderStatus,
  Priority,
  SettingsResponse,
  Task,
  TaskStatus,
  User,
  UserRole,
  WorkspaceSettings,
} from '../types';

const TOKEN_STORAGE_KEY = 'pulseops_token';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') ?? '';
  const body = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message =
      (body && typeof body.error === 'string' && body.error) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return body as T;
}

export interface OrdersQueryParams {
  search?: string;
  status?: string;
  priority?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface OrderInput {
  customer: string;
  title: string;
  status: OrderStatus;
  priority: Priority;
  amount: number;
  dueDate: string;
  assigneeId: string;
  notes: string;
}

export interface InvoiceInput {
  customer: string;
  orderId?: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  items: InvoiceLineItem[];
  discountPercent: number;
  taxPercent: number;
  notes: string;
}

export interface TaskInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string;
  orderId?: string;
  dueDate: string;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (payload: { name: string; email: string; password: string; jobTitle?: string }) =>
      request<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    logout: () =>
      request<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
      }),
    me: () => request<{ user: User }>('/api/auth/me'),
  },

  dashboard: {
    summary: (range: DashboardRange) =>
      request<DashboardSummary>(`/api/dashboard/summary${toQueryString({ range })}`),
  },

  orders: {
    list: (params: OrdersQueryParams) =>
      request<OrdersListResponse>(
        `/api/orders${toQueryString({
          search: params.search,
          status: params.status,
          priority: params.priority,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          limit: params.limit,
        })}`,
      ),
    get: (id: string) => request<{ data: Order }>(`/api/orders/${encodeURIComponent(id)}`),
    create: (payload: OrderInput) =>
      request<{ data: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<OrderInput>) =>
      request<{ data: Order }>(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  invoices: {
    list: (params: { status?: string; search?: string }) =>
      request<{ data: Invoice[] }>(
        `/api/invoices${toQueryString({ status: params.status, search: params.search })}`,
      ),
    create: (payload: InvoiceInput) =>
      request<{ data: Invoice }>('/api/invoices', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<InvoiceInput>) =>
      request<{ data: Invoice }>(`/api/invoices/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/invoices/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  tasks: {
    list: (params: { assigneeId?: string; priority?: string; search?: string }) =>
      request<{ data: Task[] }>(
        `/api/tasks${toQueryString({
          assigneeId: params.assigneeId,
          priority: params.priority,
          search: params.search,
        })}`,
      ),
    create: (payload: TaskInput) =>
      request<{ data: Task }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<TaskInput> & { stage?: TaskStatus }) =>
      request<{ data: Task }>(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    addComment: (id: string, text: string) =>
      request<{ data: Task }>(`/api/tasks/${encodeURIComponent(id)}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      }),
  },

  team: {
    list: () => request<{ data: User[] }>('/api/team'),
    invite: (payload: { name: string; email: string; role: UserRole; jobTitle?: string }) =>
      request<{ data: User }>('/api/team/invite', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: { role?: UserRole; jobTitle?: string; status?: 'active' | 'invited' }) =>
      request<{ data: User }>(`/api/team/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/team/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  settings: {
    get: () => request<SettingsResponse>('/api/settings'),
    updateProfile: (payload: { name: string; email: string; jobTitle: string }) =>
      request<{ user: User }>('/api/settings/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    updateNotifications: (payload: NotificationPreferences) =>
      request<{ notifications: NotificationPreferences; user: User }>('/api/settings/notifications', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    updateWorkspace: (payload: Partial<WorkspaceSettings>) =>
      request<{ workspace: WorkspaceSettings }>('/api/settings/workspace', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    resetDemoData: () =>
      request<{ reset: boolean; workspace: WorkspaceSettings; user?: User }>('/api/settings/reset', {
        method: 'POST',
      }),
  },
};
