import type {
  ApiErrorResponse,
  Category,
  Product,
  Batch,
  ExpirySummary,
  Supplier,
  PurchaseOrder,
  GRN,
  SalesInvoice,
  CashRegisterSession,
  Customer,
  Doctor,
  Prescription,
  SafetyWarning,
  ControlledDrugRegisterEntry,
  SalesAnalytics,
  HsnGstSummaryItem,
  TopMover,
  StockTransfer,
} from '../types';

const BASE_URL = import.meta.env.VITE_API_URL || '';

class ApiClient {
  private getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    const token = localStorage.getItem('access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    if (!res.ok) {
      let errorData: ApiErrorResponse = {
        error: {
          code: 'HTTP_ERROR',
          message: `Request failed with status ${res.status}: ${res.statusText}`,
        },
      };
      try {
        const json = await res.json();
        if (json.error) {
          errorData = json;
        }
      } catch {
        // Fallback to text response if json parse fails
      }

      if (res.status === 401 && !window.location.pathname.includes('/login')) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('auth_user');
        window.location.href = '/login';
      }

      throw errorData;
    }

    return res.json() as Promise<T>;
  }

  async get<T>(path: string): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'GET',
      headers: this.getHeaders(),
    });
    return this.handleResponse<T>(res);
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
    return this.handleResponse<T>(res);
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
    return this.handleResponse<T>(res);
  }

  async delete<T>(path: string): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    });
    return this.handleResponse<T>(res);
  }
}

export const api = new ApiClient();

// Auth APIs
export const authApi = {
  login: (credentials: { username?: string; email?: string; password: string }) =>
    api.post<{ access_token: string; refresh_token: string; user: any }>('/api/v1/auth/login', credentials),
  me: () =>
    api.get<{ user: any }>('/api/v1/auth/me'),
  logout: () =>
    api.post<{ message: string }>('/api/v1/auth/logout'),
};

// Organization & Branches
export const orgApi = {
  getOrganization: () =>
    api.get<{ organization: any }>('/api/v1/organization'),
  updateOrganization: (data: any) =>
    api.put<{ organization: any }>('/api/v1/organization', data),
  getBranches: () =>
    api.get<{ branches: any[] }>('/api/v1/organization/branches'),
  getSettings: () =>
    api.get<{ settings: Record<string, string> }>('/api/v1/organization/settings'),
  updateSettings: (settings: Record<string, string>) =>
    api.post<{ settings: Record<string, string> }>('/api/v1/organization/settings', settings),
};

// Users & RBAC
export const userApi = {
  listUsers: (page = 1, perPage = 50) =>
    api.get<{ items: any[]; total: number; page: number; pages: number }>(`/api/v1/users?page=${page}&per_page=${perPage}`),
  listRoles: () =>
    api.get<{ roles: any[]; permissions: any[] }>('/api/v1/users/roles'),
};

// Audit Logs
export const auditApi = {
  listLogs: (page = 1, perPage = 50, action?: string) => {
    let url = `/api/v1/audit-logs?page=${page}&per_page=${perPage}`;
    if (action) url += `&action=${encodeURIComponent(action)}`;
    return api.get<{ items: any[]; total: number; page: number; pages: number }>(url);
  },
};

// --- Phase 2: Inventory & Products ---
export const inventoryApi = {
  listCategories: () =>
    api.get<{ categories: Category[] }>('/api/v1/inventory/categories'),
  createCategory: (data: Partial<Category>) =>
    api.post<{ category: Category }>('/api/v1/inventory/categories', data),
  listProducts: (params?: { query?: string; is_medicine?: boolean; category_id?: string; page?: number; per_page?: number }) => {
    const q = new URLSearchParams();
    if (params?.query) q.set('query', params.query);
    if (params?.is_medicine !== undefined) q.set('is_medicine', String(params.is_medicine));
    if (params?.category_id) q.set('category_id', params.category_id);
    if (params?.page) q.set('page', String(params.page));
    if (params?.per_page) q.set('per_page', String(params.per_page));
    return api.get<{ items: Product[]; total: number; page: number; pages: number }>(`/api/v1/inventory/products?${q.toString()}`);
  },
  getProduct: (id: string) =>
    api.get<{ product: Product }>(`/api/v1/inventory/products/${id}`),
  getByBarcode: (barcode: string) =>
    api.get<{ product: Product }>(`/api/v1/inventory/products/barcode/${barcode}`),
  getLowStock: () =>
    api.get<{ items: Product[]; count: number }>('/api/v1/inventory/products/low-stock'),
  createProduct: (data: Partial<Product>) =>
    api.post<{ product: Product }>('/api/v1/inventory/products', data),
  updateProduct: (id: string, data: Partial<Product>) =>
    api.put<{ product: Product }>(`/api/v1/inventory/products/${id}`, data),
};

// --- Phase 2: Batches & FEFO ---
export const batchApi = {
  getFefoBatches: (productId: string, branchId?: string) => {
    const q = branchId ? `?branch_id=${branchId}` : '';
    return api.get<{ batches: Batch[] }>(`/api/v1/batches/products/${productId}/fefo${q}`);
  },
  getExpirySummary: (branchId?: string) => {
    const q = branchId ? `?branch_id=${branchId}` : '';
    return api.get<ExpirySummary>(`/api/v1/batches/expiry-summary${q}`);
  },
  adjustStock: (batchId: string, data: { quantity_delta: number; reason: string; branch_id?: string }) =>
    api.post<{ batch: Batch }>(`/api/v1/batches/${batchId}/adjust`, data),
};

// --- Phase 2: Suppliers ---
export const supplierApi = {
  listSuppliers: (query?: string, page = 1, perPage = 50) => {
    const q = new URLSearchParams();
    if (query) q.set('query', query);
    q.set('page', String(page));
    q.set('per_page', String(perPage));
    return api.get<{ items: Supplier[]; total: number; page: number; pages: number }>(`/api/v1/suppliers?${q.toString()}`);
  },
  getSupplier: (id: string) =>
    api.get<{ supplier: Supplier }>(`/api/v1/suppliers/${id}`),
  createSupplier: (data: Partial<Supplier>) =>
    api.post<{ supplier: Supplier }>('/api/v1/suppliers', data),
  updateSupplier: (id: string, data: Partial<Supplier>) =>
    api.put<{ supplier: Supplier }>(`/api/v1/suppliers/${id}`, data),
};

// --- Phase 2: Purchases (PO & GRN) ---
export const purchaseApi = {
  listOrders: (branchId?: string, page = 1, perPage = 50) => {
    const q = new URLSearchParams();
    if (branchId) q.set('branch_id', branchId);
    q.set('page', String(page));
    q.set('per_page', String(perPage));
    return api.get<{ items: PurchaseOrder[]; total: number; page: number; pages: number }>(`/api/v1/purchases/orders?${q.toString()}`);
  },
  createOrder: (data: Partial<PurchaseOrder>) =>
    api.post<{ purchase_order: PurchaseOrder }>('/api/v1/purchases/orders', data),
  getOrder: (id: string) =>
    api.get<{ purchase_order: PurchaseOrder }>(`/api/v1/purchases/orders/${id}`),
  updateOrderStatus: (id: string, status: string) =>
    api.put<{ purchase_order: PurchaseOrder }>(`/api/v1/purchases/orders/${id}/status`, { status }),

  listGrns: (branchId?: string, page = 1, perPage = 50) => {
    const q = new URLSearchParams();
    if (branchId) q.set('branch_id', branchId);
    q.set('page', String(page));
    q.set('per_page', String(perPage));
    return api.get<{ items: GRN[]; total: number; page: number; pages: number }>(`/api/v1/purchases/grn?${q.toString()}`);
  },
  createGrn: (data: Partial<GRN>) =>
    api.post<{ grn: GRN }>('/api/v1/purchases/grn', data),
  getGrn: (id: string) =>
    api.get<{ grn: GRN }>(`/api/v1/purchases/grn/${id}`),
  confirmGrn: (id: string) =>
    api.post<{ grn: GRN }>(`/api/v1/purchases/grn/${id}/confirm`),
  postGrn: (id: string) =>
    api.post<{ grn: GRN }>(`/api/v1/purchases/grn/${id}/post`),
};

// --- Phase 3: POS & Billing ---
export const posApi = {
  getNetworkHost: () =>
    api.get<{ lan_ip: string; default_port: number }>('/api/v1/pos/network-host'),

  checkout: (data: {
    customer_name?: string;
    customer_phone?: string;
    doctor_name?: string;
    payment_mode: string;
    payment_reference?: string;
    payments?: Array<{ payment_mode: string; amount: string; reference_number?: string }>;
    discount_amount?: string;
    notes?: string;
    items: Array<{
      product_id: string;
      batch_id?: string;
      quantity: number;
      unit_price?: string;
      discount_pct?: string;
      free_quantity?: number;
    }>;
  }) => api.post<{ invoice: SalesInvoice }>('/api/v1/pos/checkout', data),

  listInvoices: (params?: { page?: number; per_page?: number; query?: string; payment_mode?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.per_page) q.set('per_page', String(params.per_page));
    if (params?.query) q.set('query', params.query);
    if (params?.payment_mode) q.set('payment_mode', params.payment_mode);
    if (params?.status) q.set('status', params.status);
    return api.get<{ items: SalesInvoice[]; total: number; page: number; pages: number }>(`/api/v1/pos/invoices?${q.toString()}`);
  },

  getInvoice: (id: string) =>
    api.get<{ invoice: SalesInvoice }>(`/api/v1/pos/invoices/${id}`),

  processReturn: (invoiceId: string, data?: { reason?: string; items?: Array<{ item_id: string; return_qty: number }> }) =>
    api.post<{ credit_note: SalesInvoice }>(`/api/v1/pos/invoices/${invoiceId}/return`, data || {}),

  holdBill: (data: {
    customer_name?: string;
    customer_phone?: string;
    notes?: string;
    items: Array<{
      product_id: string;
      batch_id?: string;
      batch_number?: string;
      quantity: number;
      unit_price?: string;
    }>;
  }) => api.post<{ held_invoice: SalesInvoice }>('/api/v1/pos/hold', data),

  listHeldBills: () =>
    api.get<{ held_invoices: SalesInvoice[] }>('/api/v1/pos/held'),

  deleteHeldBill: (id: string) =>
    api.delete<{ message: string }>(`/api/v1/pos/held/${id}`),

  getCurrentRegister: () =>
    api.get<{ session: CashRegisterSession | null }>('/api/v1/pos/cash-register/current'),

  openRegister: (data: { opening_balance: string; notes?: string }) =>
    api.post<{ session: CashRegisterSession }>('/api/v1/pos/cash-register/open', data),

  closeRegister: (data: { closing_balance: string; notes?: string; session_id?: string }) =>
    api.post<{ session: CashRegisterSession }>('/api/v1/pos/cash-register/close', data),
};

export const customersApi = {
  listCustomers: (params?: { query?: string; page?: number; per_page?: number }) => {
    const q = new URLSearchParams();
    if (params?.query) q.set('query', params.query);
    if (params?.page) q.set('page', String(params.page));
    if (params?.per_page) q.set('per_page', String(params.per_page));
    return api.get<{ items: Customer[]; total: number; page: number; pages: number }>(`/api/v1/customers?${q.toString()}`);
  },

  getCustomer: (id: string) =>
    api.get<{ customer: Customer }>(`/api/v1/customers/${id}`),

  createCustomer: (data: Partial<Customer>) =>
    api.post<{ customer: Customer }>('/api/v1/customers', data),

  recordRepayment: (customerId: string, data: { amount: string; payment_mode?: string; reference_number?: string; notes?: string }) =>
    api.post<{ customer: Customer; new_balance: string }>(`/api/v1/customers/${customerId}/repay`, data),

  listDoctors: (query?: string) => {
    const q = new URLSearchParams();
    if (query) q.set('query', query);
    return api.get<{ doctors: Doctor[] }>(`/api/v1/customers/doctors?${q.toString()}`);
  },

  createDoctor: (data: Partial<Doctor>) =>
    api.post<{ doctor: Doctor }>('/api/v1/customers/doctors', data),
};

export const prescriptionsApi = {
  listPrescriptions: (customerId?: string) => {
    const q = new URLSearchParams();
    if (customerId) q.set('customer_id', customerId);
    return api.get<{ prescriptions: Prescription[] }>(`/api/v1/prescriptions?${q.toString()}`);
  },

  getPrescription: (id: string) =>
    api.get<{ prescription: Prescription }>(`/api/v1/prescriptions/${id}`),

  createPrescription: (data: {
    customer_id: string;
    doctor_id?: string;
    rx_date?: string;
    validity_date?: string;
    diagnosis?: string;
    attachment_url?: string;
    is_repeatable?: boolean;
    total_refills?: number;
    notes?: string;
    items: Array<{
      product_id?: string;
      medicine_name: string;
      dosage?: string;
      frequency?: string;
      duration?: string;
      instructions?: string;
    }>;
  }) => api.post<{ prescription: Prescription }>('/api/v1/prescriptions', data),

  checkSafety: (customerId: string, productIds: string[]) =>
    api.post<{ warnings: SafetyWarning[] }>('/api/v1/prescriptions/check-safety', {
      customer_id: customerId,
      product_ids: productIds,
    }),

  listControlledRegister: (params?: { schedule_type?: string; from_date?: string; to_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.schedule_type) q.set('schedule_type', params.schedule_type);
    if (params?.from_date) q.set('from_date', params.from_date);
    if (params?.to_date) q.set('to_date', params.to_date);
    return api.get<{ entries: ControlledDrugRegisterEntry[] }>(`/api/v1/prescriptions/controlled-register?${q.toString()}`);
  },
};

export const reportsApi = {
  getSalesAnalytics: (params?: { from_date?: string; to_date?: string; branch_id?: string }) => {
    const q = new URLSearchParams();
    if (params?.from_date) q.set('from_date', params.from_date);
    if (params?.to_date) q.set('to_date', params.to_date);
    if (params?.branch_id) q.set('branch_id', params.branch_id);
    return api.get<SalesAnalytics>(`/api/v1/reports/sales?${q.toString()}`);
  },

  getHsnGstSummary: (params?: { from_date?: string; to_date?: string; branch_id?: string }) => {
    const q = new URLSearchParams();
    if (params?.from_date) q.set('from_date', params.from_date);
    if (params?.to_date) q.set('to_date', params.to_date);
    if (params?.branch_id) q.set('branch_id', params.branch_id);
    return api.get<{ items: HsnGstSummaryItem[] }>(`/api/v1/reports/gst-summary?${q.toString()}`);
  },

  getTopMovers: (params?: { limit?: number; branch_id?: string }) => {
    const q = new URLSearchParams();
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.branch_id) q.set('branch_id', params.branch_id);
    return api.get<{ items: TopMover[] }>(`/api/v1/reports/top-movers?${q.toString()}`);
  },

  getDeadStockReport: (params?: { lookback_days?: number; slow_threshold?: number; branch_id?: string }) => {
    const q = new URLSearchParams();
    if (params?.lookback_days) q.set('lookback_days', String(params.lookback_days));
    if (params?.slow_threshold !== undefined) q.set('slow_threshold', String(params.slow_threshold));
    if (params?.branch_id) q.set('branch_id', params.branch_id);
    return api.get<import('../types').DeadStockReport>(`/api/v1/reports/dead-stock?${q.toString()}`);
  },

  exportSalesCsvUrl: (params?: { from_date?: string; to_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.from_date) q.set('from_date', params.from_date);
    if (params?.to_date) q.set('to_date', params.to_date);
    return `/api/v1/reports/export/sales-csv?${q.toString()}`;
  },

  exportSalesCsv: async (params?: { from_date?: string; to_date?: string }): Promise<Blob> => {
    const q = new URLSearchParams();
    if (params?.from_date) q.set('from_date', params.from_date);
    if (params?.to_date) q.set('to_date', params.to_date);
    const queryStr = q.toString();
    const url = `${BASE_URL}/api/v1/reports/export/sales-csv${queryStr ? `?${queryStr}` : ''}`;
    const token = localStorage.getItem('access_token');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(url, { headers });
    if (!res.ok) {
      let message = `Failed to export CSV (${res.status})`;
      try {
        const json = await res.json();
        message = json.error?.message || json.msg || message;
      } catch {
        // Fallback to status message
      }
      if (res.status === 401 && !window.location.pathname.includes('/login')) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('auth_user');
        window.location.href = '/login';
      }
      throw new Error(message);
    }
    return res.blob();
  },

  exportBackup: () =>
    api.get<Record<string, unknown>>('/api/v1/reports/export/backup'),
};

export const transfersApi = {
  listTransfers: (branchId?: string) => {
    const q = new URLSearchParams();
    if (branchId) q.set('branch_id', branchId);
    return api.get<{ transfers: StockTransfer[] }>(`/api/v1/transfers?${q.toString()}`);
  },

  createTransfer: (data: {
    source_branch_id: string;
    destination_branch_id: string;
    notes?: string;
    items: Array<{
      batch_id: string;
      quantity: number;
    }>;
  }) => api.post<{ transfer: StockTransfer }>('/api/v1/transfers', data),

  dispatchTransfer: (id: string) =>
    api.post<{ transfer: StockTransfer }>(`/api/v1/transfers/${id}/dispatch`, {}),

  receiveTransfer: (id: string) =>
    api.post<{ transfer: StockTransfer }>(`/api/v1/transfers/${id}/receive`, {}),
};

// ---------------------------------------------------------------------------
// Analytics API – AI Demand Forecast & Expiry Risk
// ---------------------------------------------------------------------------
export const analyticsApi = {
  getDemandForecast: (branchId?: string, runoutDays = 5) => {
    const q = new URLSearchParams();
    if (branchId) q.set('branch_id', branchId);
    q.set('runout_days', String(runoutDays));
    return api.get<{ alerts: import('../types').DemandAlert[]; count: number }>(
      `/api/v1/analytics/demand-forecast?${q.toString()}`
    );
  },

  getExpiryRisks: (branchId?: string, warningDays = 90) => {
    const q = new URLSearchParams();
    if (branchId) q.set('branch_id', branchId);
    q.set('warning_days', String(warningDays));
    return api.get<{ risks: import('../types').ExpiryRisk[]; count: number }>(
      `/api/v1/analytics/expiry-risk?${q.toString()}`
    );
  },

  autoGeneratePO: (data: {
    product_id: string;
    supplier_id: string;
    qty: number;
    branch_id?: string;
  }) =>
    api.post<{ purchase_order: unknown; message: string }>(
      '/api/v1/analytics/auto-generate-po',
      data
    ),

  getSeasonalSurge: (branchId?: string, season: 'monsoon' | 'winter' = 'monsoon', limit = 10) => {
    const q = new URLSearchParams();
    if (branchId) q.set('branch_id', branchId);
    q.set('season', season);
    q.set('limit', String(limit));
    return api.get<{ items: import('../types').SeasonalSurgeItem[]; count: number; season: string }>(
      `/api/v1/analytics/seasonal-surge?${q.toString()}`
    );
  },

  getRebalanceRecommendations: (warningDays = 90) =>
    api.get<{ recommendations: import('../types').RebalanceRecommendation[]; count: number }>(
      `/api/v1/analytics/rebalance-recommendations?warning_days=${warningDays}`
    ),

  autoCreateTransfer: (data: {
    source_branch_id: string;
    destination_branch_id: string;
    batch_id: string;
    quantity: number;
  }) =>
    api.post<{ transfer: StockTransfer; message: string }>(
      '/api/v1/analytics/auto-transfer',
      data
    ),

  chat: (
    message: string,
    branchId?: string,
    history?: { role: 'user' | 'assistant'; text: string }[]
  ) =>
    api.post<import('../types').ChatResponse>('/api/v1/analytics/chat', {
      message,
      branch_id: branchId,
      history,
    }),

  scanDocument: (
    documentType: 'prescription' | 'bill',
    imageBase64: string,
    mimeType = 'image/jpeg'
  ) =>
    api.post<import('../types').ScanDocumentResponse>('/api/v1/analytics/scan-document', {
      document_type: documentType,
      image_base64: imageBase64,
      mime_type: mimeType,
    }),

  getSupplierRecommendations: (productId?: string) => {
    const q = new URLSearchParams();
    if (productId) q.set('product_id', productId);
    const qs = q.toString();
    return api.get<import('../types').SupplierRecommendationsResponse>(
      `/api/v1/analytics/supplier-recommendations${qs ? `?${qs}` : ''}`
    );
  },
};
