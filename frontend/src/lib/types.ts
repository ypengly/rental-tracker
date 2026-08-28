export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
}

export interface Property {
  id: number;
  name: string;
  address: string | null;
  description: string | null;
  createdAt: string;
  roomCount?: number;
  occupiedCount?: number;
}

export interface PropertyDetail extends Property {
  rooms: RoomSummary[];
}

export interface RoomSummary {
  id: number;
  roomNumber: string;
  floor: string | null;
  monthlyRent: number;
  status: RoomStatus;
  tenant: { id: number; fullName: string } | null;
}

export type RoomStatus = 'Available' | 'Occupied' | 'Maintenance';

export interface Room {
  id: number;
  propertyId: number;
  propertyName: string;
  roomNumber: string;
  floor: string | null;
  monthlyRent: number;
  status: RoomStatus;
  tenant: { id: number; fullName: string } | null;
}

export type TenantStatus = 'Active' | 'Inactive';

export interface Tenant {
  id: number;
  fullName: string;
  phone: string | null;
  email: string | null;
  referenceNo: string | null;
  monthlyRent: number;
  moveInDate: string | null;
  leaseEndDate: string | null;
  status: TenantStatus;
  property: { id: number; name: string };
  room: { id: number; roomNumber: string } | null;
}

export interface TenantDetail extends Tenant {
  payments: PaymentHistoryItem[];
}

export interface PaymentHistoryItem {
  id: number;
  amount: number;
  paymentMonth: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  note: string | null;
}

export type PaymentMethod = 'Cash' | 'ABA' | 'Bank Transfer' | 'Other';
export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue';
export type SyncStatus = 'synced' | 'pending' | 'failed';

export interface Payment {
  id: number;
  amount: number;
  paymentMonth: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  note: string | null;
  syncStatus: SyncStatus;
  tenant?: { id: number; fullName: string };
  property?: { id: number; name: string };
  room?: { id: number; roomNumber: string };
}

export interface DashboardData {
  stats: {
    totalProperties: number;
    totalRooms: number;
    occupiedRooms: number;
    availableRooms: number;
    totalTenants: number;
    unpaidRent: number;
  };
  rentSummary: {
    month: string;
    expected: number;
    collected: number;
    outstanding: number;
  };
  recentPayments: {
    id: number;
    tenantName: string;
    roomNumber: string | null;
    amount: number;
    status: PaymentStatus;
    paymentDate: string;
  }[];
  chart: { month: string; expected: number; collected: number }[];
}

export interface GoogleStatus {
  connected: boolean;
  spreadsheetId?: string;
  spreadsheetName?: string;
  lastSyncedAt?: string | null;
  spreadsheetUrl?: string;
}

export interface SyncLog {
  id: number;
  syncType: string;
  status: 'success' | 'failed' | 'in_progress';
  startedAt: string;
  completedAt: string | null;
  errorMessage: string | null;
}
