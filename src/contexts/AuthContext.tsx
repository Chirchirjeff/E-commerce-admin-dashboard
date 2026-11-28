'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';

interface Admin {
  id: string;
  name: string;
  email: string;
  role: string;
  roleId: string;
}

interface AuthContextType {
  admin: Admin | null;
  permissions: string[];
  loading: boolean;
  login: (email: string, password: string) => Promise<{
    success: boolean;
    error?: string;
    /** Seconds remaining on an account lockout (0 / undefined when none). */
    retryAfterSeconds?: number;
  }>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasAllPermissions: (permissions: string[]) => boolean;
}

export function getDefaultRoute(permissions: string[]): string {
  if (permissions.includes('can_view_all') || permissions.includes('can_view_dashboard')) {
    return '/';
  }
  if (permissions.includes('can_verify_clients')) {
    return '/kyc/clients';
  }
  if (permissions.includes('can_verify_vendors')) {
    return '/kyc/vendors';
  }
  if (permissions.includes('can_manage_roles')) {
    return '/roles';
  }
  if (permissions.includes('can_manage_admins')) {
    return '/admins';
  }
  if (permissions.includes('can_view_reports')) {
    return '/reports';
  }
  return '/unauthorized';
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchProfile = useCallback(async () => {
    try {
      const response = await apiClient.get('/auth/admin/me');
      setAdmin(response.data.admin);
      setPermissions(response.data.permissions || []);
    } catch {
      // Clear invalid token — likely expired or revoked
      sessionStorage.removeItem('access_token');
      document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax;';
      setAdmin(null);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Check if user is logged in on mount
  useEffect(() => {
    const token = sessionStorage.getItem('access_token');
    if (token) {
      // Synchronize session cookie with sessionStorage on mount so middleware works on page refresh
      document.cookie = `access_token=${token}; path=/; SameSite=Lax;`;
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, [fetchProfile]);

  const login = async (email: string, password: string) => {
    try {
      const response = await apiClient.post('/auth/admin/login', {
        email: email.trim().toLowerCase(),
        password,
      });

      const { access_token, admin, permissions } = response.data;

      if (!access_token) {
        return {
          success: false,
          error: 'Invalid server response',
        };
      }

      // Store token first
      sessionStorage.setItem('access_token', access_token);

      // Session cookie for Next.js middleware / server requests.
      document.cookie = `access_token=${access_token}; path=/; SameSite=Lax;`;

      // Update state
      setAdmin(admin);
      setPermissions(permissions || []);
      setLoading(false);

      return { success: true };
    } catch (error: any) {
      const data = error.response?.data;
      // Backend attaches retryAfterSeconds when the account is locked out.
      const retryAfterSeconds: number | undefined =
        typeof data?.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0
          ? data.retryAfterSeconds
          : undefined;

      let message = data?.message || 'Login failed. Please try again.';

      // Throttler rejections (429) carry Retry-After info differently.
      if (error.response?.status === 429) {
        const retryHeader = Number(error.response?.headers?.['retry-after']);
        message = 'Too many attempts. Please wait before trying again.';
        return {
          success: false,
          error: message,
          retryAfterSeconds: retryHeader > 0 ? retryHeader : 60,
        };
      }

      return {
        success: false,
        error: message,
        ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      };
    }
  };

  const logout = () => {
    console.log('🔐 Logging out...');
    sessionStorage.removeItem('access_token');
    document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax;';
    setAdmin(null);
    setPermissions([]);
    setLoading(false);
    router.push('/login');
  };

  const hasPermission = (permission: string) => {
    return permissions.includes(permission);
  };

  const hasAnyPermission = (requiredPermissions: string[]) => {
    return requiredPermissions.some(p => permissions.includes(p));
  };

  const hasAllPermissions = (requiredPermissions: string[]) => {
    return requiredPermissions.every(p => permissions.includes(p));
  };

  return (
    <AuthContext.Provider value={{
      admin,
      permissions,
      loading,
      login,
      logout,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}