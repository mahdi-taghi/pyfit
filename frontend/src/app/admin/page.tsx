"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { adminApi, AdminUser, AiQuotas, CreateUserData, UpdateUserData } from "@/utils/api";
import { Card, Button, LoadingSpinner, BackgroundGradient } from "@/components/ui";

const defaultAiQuotas: AiQuotas = {
  workout_plan: 1,
  ocr_landingai: 1,
  ocr_llm: 1,
  text_plan: 1,
};

const aiQuotaLabels: Array<{ key: keyof AiQuotas; label: string }> = [
  { key: "workout_plan", label: "Create with AI" },
  { key: "ocr_landingai", label: "LandingAI OCR" },
  { key: "ocr_llm", label: "AI Vision Import" },
  { key: "text_plan", label: "AI Text Import" },
];

const emptyFormData = (): CreateUserData => ({
  username: "",
  email: "",
  password: "",
  first_name: "",
  last_name: "",
  role: "user",
  ai_quotas: { ...defaultAiQuotas },
});

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return fallback;
};

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [formData, setFormData] = useState<CreateUserData>(emptyFormData());

  const loadUsers = useCallback(async () => {
    try {
      const userList = await adminApi.listUsers();
      setUsers(userList);
      setLoading(false);
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to load users"));
      setLoading(false);
    }
  }, []);

  const checkAdminPermission = useCallback(async () => {
    try {
      const permission = await adminApi.checkPermission();
      if (permission.is_admin || permission.is_superuser) {
        setIsAdmin(true);
        loadUsers();
      } else {
        setError("Access denied. Admin privileges required.");
        setLoading(false);
      }
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to check admin permission"));
      setLoading(false);
    }
  }, [loadUsers]);

  useEffect(() => {
    void Promise.resolve().then(checkAdminPermission);
  }, [checkAdminPermission]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      await adminApi.createUser(formData);
      setShowCreateModal(false);
      setFormData(emptyFormData());
      loadUsers();
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to create user"));
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setError("");

    try {
      const updateData: UpdateUserData = {
        username: formData.username || undefined,
        email: formData.email || undefined,
        password: formData.password || undefined,
        first_name: formData.first_name || undefined,
        last_name: formData.last_name || undefined,
        role: formData.role || undefined,
        ai_quotas: formData.ai_quotas,
      };
      await adminApi.updateUser(editingUser.id, updateData);
      setEditingUser(null);
      setFormData(emptyFormData());
      loadUsers();
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to update user"));
    }
  };

  const handleDeleteUser = async (userId: number) => {
    if (!confirm("Are you sure you want to delete this user?")) return;

    try {
      await adminApi.deleteUser(userId);
      loadUsers();
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to delete user"));
    }
  };

  const openEditModal = (user: AdminUser) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      email: user.email,
      password: "",
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      ai_quotas: { ...defaultAiQuotas, ...(user.ai_quotas || {}) },
    });
  };

  const updateAiQuota = (key: keyof AiQuotas, value: string) => {
    const numericValue = Math.max(0, Number(value || 0));
    setFormData({
      ...formData,
      ai_quotas: {
        ...(formData.ai_quotas || defaultAiQuotas),
        [key]: Number.isFinite(numericValue) ? numericValue : 0,
      },
    });
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case "coach":
        return "text-green-400";
      case "trainer":
        return "text-blue-400";
      default:
        return "text-gray-400";
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "coach":
        return "Coach";
      case "trainer":
        return "Trainer";
      default:
        return "User";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1116]">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1116]">
        <BackgroundGradient variant="fixed" />
        <Card className="max-w-md w-full mx-4">
          <div className="p-6">
            <h1 className="text-2xl font-bold text-foreground mb-4">Access Denied</h1>
            <p className="text-gray-400 mb-6">{error || "Admin privileges required"}</p>
            <Button onClick={() => router.push("/app")} variant="primary">
              Go Back
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1116] pb-24">
      <BackgroundGradient variant="fixed" />
      <div className="relative container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Admin Panel</h1>
            <p className="text-gray-400">Manage users and roles</p>
          </div>
          <Button
            onClick={() => {
              setShowCreateModal(true);
              setEditingUser(null);
              setFormData(emptyFormData());
            }}
            variant="primary"
          >
            + Create User
          </Button>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400">
            {error}
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#1a1d24]">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Username</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Email</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Name</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Role</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">AI Usage</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1d24]">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-[#1a1d24]/50">
                    <td className="px-4 py-3 text-foreground">{user.username}</td>
                    <td className="px-4 py-3 text-gray-400">{user.email || "-"}</td>
                    <td className="px-4 py-3 text-gray-400">
                      {user.first_name || user.last_name
                        ? `${user.first_name} ${user.last_name}`.trim()
                        : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold ${getRoleColor(user.role)}`}>
                        {getRoleLabel(user.role)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400">
                      <div className="space-y-1 text-xs">
                        {aiQuotaLabels.map(({ key, label }) => (
                          <div key={key}>
                            {label}: {user.ai_usage?.[key] ?? 0}/{user.ai_quotas?.[key] ?? 1}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 rounded text-xs font-semibold ${
                          user.is_active
                            ? "bg-green-500/20 text-green-400"
                            : "bg-red-500/20 text-red-400"
                        }`}
                      >
                        {user.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openEditModal(user)}
                          className="text-blue-400 hover:text-blue-300 text-sm font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="text-red-400 hover:text-red-300 text-sm font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <div className="p-8 text-center text-gray-400">No users found</div>
            )}
          </div>
        </Card>

        {/* Create/Edit Modal */}
        {(showCreateModal || editingUser) && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <Card className="max-w-md w-full">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-foreground mb-4">
                  {editingUser ? "Edit User" : "Create User"}
                </h2>
                <form onSubmit={editingUser ? handleUpdateUser : handleCreateUser}>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-1">
                        Username *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-1">
                        Password {editingUser ? "(leave blank to keep current)" : "*"}
                      </label>
                      <input
                        type="password"
                        required={!editingUser}
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">
                          First Name
                        </label>
                        <input
                          type="text"
                          value={formData.first_name}
                          onChange={(e) =>
                            setFormData({ ...formData, first_name: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">
                          Last Name
                        </label>
                        <input
                          type="text"
                          value={formData.last_name}
                          onChange={(e) =>
                            setFormData({ ...formData, last_name: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-1">Role *</label>
                      <select
                        required
                        value={formData.role}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            role: e.target.value as "coach" | "trainer" | "user",
                          })
                        }
                        className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                      >
                        <option value="user">Regular User</option>
                        <option value="coach">Coach</option>
                        <option value="trainer">Trainer</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        AI Request Limits
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {aiQuotaLabels.map(({ key, label }) => (
                          <div key={key}>
                            <label className="block text-xs text-gray-400 mb-1">{label}</label>
                            <input
                              type="number"
                              min={0}
                              value={(formData.ai_quotas || defaultAiQuotas)[key]}
                              onChange={(e) => updateAiQuota(key, e.target.value)}
                              className="w-full px-3 py-2 bg-[#1a1d24] border border-[#2a2d35] rounded-lg text-foreground focus:outline-none focus:border-primary"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <Button type="submit" variant="primary" className="flex-1">
                      {editingUser ? "Update" : "Create"}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setShowCreateModal(false);
                        setEditingUser(null);
                        setFormData(emptyFormData());
                      }}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
