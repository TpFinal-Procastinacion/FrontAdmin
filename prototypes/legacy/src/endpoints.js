import { apiFetch } from "./api.js";
import { getClientTimezone } from "./config.js";

// ---------- Auth ----------
export const login = (username, password) =>
  apiFetch("/api/admin/auth/login", {
    method: "POST",
    auth: false,
    body: { username, password, timezone: getClientTimezone() },
  });

export const me = () => apiFetch("/api/admin/auth/me");

// ---------- Analytics ----------
export const usersTotal = () => apiFetch("/api/admin/analytics/users/total");

export const usersActive = (period, periodKey) =>
  apiFetch("/api/admin/analytics/users/active", {
    query: { period, period_key: periodKey },
  });

export const screenTimeByAgeRange = (minAge, maxAge) =>
  apiFetch("/api/admin/analytics/screen-time/age-range", {
    query: { min_age: minAge, max_age: maxAge },
  });

export const topFiveApps = () => apiFetch("/api/admin/analytics/apps/top5");

export const challengesSummary = () => apiFetch("/api/admin/analytics/challenges/summary");

export const tasksSummary = (status) =>
  apiFetch("/api/admin/analytics/tasks/summary", { query: { status } });

export const tasksByStatus = (status) =>
  apiFetch("/api/admin/analytics/tasks/by-status", { query: { status } });

export const usersByDevice = () => apiFetch("/api/admin/analytics/devices");

export const usersByRegistrationPeriod = (period) =>
  apiFetch("/api/admin/analytics/registration-period", { query: { period } });

export const averageUserAge = () => apiFetch("/api/admin/analytics/age/average");

export const usersByGender = () => apiFetch("/api/admin/analytics/gender");

export const usersByCountry = (country) =>
  apiFetch("/api/admin/analytics/country", { query: { country } });

// ---------- Admins (superadmin) ----------
export const listAdmins = () => apiFetch("/api/admin/admins");

export const createAdmin = (username, password, role) =>
  apiFetch("/api/admin/admins", { method: "POST", body: { username, password, role } });

export const updateAdmin = (id, { password, role }) =>
  apiFetch(`/api/admin/admins/${id}`, { method: "PUT", body: { password, role } });

export const deleteAdmin = (id) => apiFetch(`/api/admin/admins/${id}`, { method: "DELETE" });
