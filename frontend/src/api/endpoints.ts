import { api } from './client';
import type {
  User, Property, PropertyDetail, Room, Tenant, TenantDetail, Payment,
  DashboardData, GoogleStatus, SyncLog, RoomStatus, TenantStatus, PaymentMethod, PaymentStatus,
} from '../lib/types';

// ---- Auth ----
export async function login(email: string, password: string) {
  const res = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
  return res.data;
}
export async function register(fullName: string, email: string, password: string, phone?: string) {
  const res = await api.post<{ token: string; user: User }>('/auth/register', { fullName, email, password, phone });
  return res.data;
}
export async function fetchMe() {
  const res = await api.get<User>('/auth/me');
  return res.data;
}

// ---- Dashboard ----
export async function fetchDashboard() {
  const res = await api.get<DashboardData>('/dashboard');
  return res.data;
}

// ---- Properties ----
export async function fetchProperties() {
  const res = await api.get<Property[]>('/properties');
  return res.data;
}
export async function fetchProperty(id: number) {
  const res = await api.get<PropertyDetail>(`/properties/${id}`);
  return res.data;
}
export async function createProperty(data: { name: string; address?: string; description?: string }) {
  const res = await api.post<Property>('/properties', data);
  return res.data;
}
export async function updateProperty(id: number, data: Partial<{ name: string; address: string; description: string }>) {
  const res = await api.put<Property>(`/properties/${id}`, data);
  return res.data;
}
export async function deleteProperty(id: number) {
  await api.delete(`/properties/${id}`);
}

// ---- Rooms ----
export async function fetchRooms(propertyId?: number) {
  const res = await api.get<Room[]>('/rooms', { params: propertyId ? { propertyId } : {} });
  return res.data;
}
export async function createRoom(data: { propertyId: number; roomNumber: string; floor?: string; monthlyRent: number; status?: RoomStatus }) {
  const res = await api.post<Room>('/rooms', data);
  return res.data;
}
export async function updateRoom(id: number, data: Partial<{ roomNumber: string; floor: string; monthlyRent: number; status: RoomStatus }>) {
  const res = await api.put<Room>(`/rooms/${id}`, data);
  return res.data;
}
export async function deleteRoom(id: number) {
  await api.delete(`/rooms/${id}`);
}

// ---- Tenants ----
export async function fetchTenants() {
  const res = await api.get<Tenant[]>('/tenants');
  return res.data;
}
export async function fetchTenant(id: number) {
  const res = await api.get<TenantDetail>(`/tenants/${id}`);
  return res.data;
}
export interface TenantInput {
  fullName: string;
  phone?: string;
  email?: string;
  referenceNo?: string;
  propertyId: number;
  roomId?: number | null;
  monthlyRent: number;
  moveInDate?: string;
  leaseEndDate?: string;
  status?: TenantStatus;
}
export async function createTenant(data: TenantInput) {
  const res = await api.post<Tenant>('/tenants', data);
  return res.data;
}
export async function updateTenant(id: number, data: Partial<TenantInput>) {
  const res = await api.put<Tenant>(`/tenants/${id}`, data);
  return res.data;
}
export async function deleteTenant(id: number) {
  await api.delete(`/tenants/${id}`);
}

// ---- Payments ----
export async function fetchPayments(filters?: { tenantId?: number; propertyId?: number; status?: PaymentStatus }) {
  const res = await api.get<Payment[]>('/payments', { params: filters });
  return res.data;
}
export interface PaymentInput {
  tenantId: number;
  paymentMonth: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  status?: PaymentStatus;
  note?: string;
}
export async function createPayment(data: PaymentInput) {
  const res = await api.post<{ payment: Payment; sync: { attempted: boolean; success: boolean; error?: string } }>('/payments', data);
  return res.data;
}
export async function updatePayment(id: number, data: Partial<PaymentInput>) {
  const res = await api.put<Payment>(`/payments/${id}`, data);
  return res.data;
}
export async function deletePayment(id: number) {
  await api.delete(`/payments/${id}`);
}
export async function retryPaymentSync(id: number) {
  const res = await api.post<{ success: boolean }>(`/payments/${id}/retry-sync`);
  return res.data;
}

// ---- Google Sheets ----
export async function fetchGoogleStatus() {
  const res = await api.get<GoogleStatus>('/google/status');
  return res.data;
}
export async function getGoogleConnectUrl() {
  const res = await api.get<{ url: string }>('/google/connect');
  return res.data;
}
export async function syncNow() {
  const res = await api.post<{ success: boolean; syncedAt: string }>('/google/sync');
  return res.data;
}
export async function disconnectGoogle() {
  await api.post('/google/disconnect');
}
export async function fetchSyncLogs() {
  const res = await api.get<SyncLog[]>('/google/logs');
  return res.data;
}

// ---- Settings ----
export async function updateSettings(data: Partial<{ fullName: string; phone: string; email: string }>) {
  const res = await api.put<User>('/settings', data);
  return res.data;
}
