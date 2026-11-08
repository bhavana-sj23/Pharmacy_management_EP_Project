import React, { useState, useEffect } from 'react';
import { userApi } from '../services/api';
import { UserCheck, Shield, CheckCircle, XCircle } from 'lucide-react';

export const StaffPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersRes, rolesRes] = await Promise.all([
          userApi.listUsers(),
          userApi.listRoles(),
        ]);
        setUsers(usersRes.items);
        setRoles(rolesRes.roles);
      } catch (err) {
        console.error('Failed to load staff list', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Staff & Roles</h1>
          <p className="hidden sm:block text-sm text-slate-500 mt-0.5">
            Manage pharmacy personnel, role assignments, counter permissions, and branch scoping.
          </p>
        </div>
      </div>

      {/* Staff Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2 font-bold text-slate-800">
            <UserCheck className="w-5 h-5 text-sky-600" />
            <span>Active Staff Directory ({users.length})</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-700 text-xs uppercase font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Staff Member</th>
                <th className="px-6 py-3">Username / Email</th>
                <th className="px-6 py-3">Assigned Role</th>
                <th className="px-6 py-3">Counter Branch</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Loading staff directory...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                      {u.full_name}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <div className="font-mono text-xs text-slate-700 font-semibold">{u.username}</div>
                      <div className="text-xs text-slate-400">{u.email}</div>
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                        {u.role?.display_name || u.role?.name}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-xs text-slate-600">
                      {u.branch ? `${u.branch.name} (${u.branch.code})` : 'Main Counter (HQ)'}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      {u.is_active ? (
                        <span className="inline-flex items-center space-x-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          <span>Disabled</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Roles & System Permissions Overview */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center space-x-2 font-bold text-slate-800 border-b border-slate-100 pb-3">
          <Shield className="w-5 h-5 text-indigo-600" />
          <span>Configured Healthcare RBAC Roles ({roles.length})</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900">{r.display_name}</span>
                <span className="text-[10px] font-mono font-bold uppercase bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-600">
                  {r.name}
                </span>
              </div>
              <p className="text-xs text-slate-600">{r.description}</p>
              <div className="pt-2 border-t border-slate-200/60 text-[11px] text-slate-500 font-medium">
                {r.name === 'owner' ? 'All Permissions (System Owner)' : `${r.permissions?.length || 0} Permissions Configured`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
