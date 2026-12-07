import type { DeviceIdentity } from '../types';

const USER_NAME_KEY = 'tapbite_user_name';
const DEVICE_ID_KEY = 'tapbite_device_id';
const RESTOCK_MODE_KEY = 'tapbite_restock_mode';
const ADMIN_AUTH_KEY = 'tapbite_admin_unlocked';

// Legacy fallback keys for seamless migration
const LEGACY_USER_NAME_KEY = 'snackvault_user_name';
const LEGACY_DEVICE_ID_KEY = 'snackvault_device_id';
const LEGACY_RESTOCK_MODE_KEY = 'snackvault_restock_mode';
const LEGACY_ADMIN_AUTH_KEY = 'snackvault_admin_unlocked';

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateDeviceId(): string {
  let deviceId =
    localStorage.getItem(DEVICE_ID_KEY) || localStorage.getItem(LEGACY_DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = generateUUID();
  }
  localStorage.setItem(DEVICE_ID_KEY, deviceId);
  return deviceId;
}

export function getDeviceIdentity(): DeviceIdentity | null {
  const userName = (
    localStorage.getItem(USER_NAME_KEY) || localStorage.getItem(LEGACY_USER_NAME_KEY)
  )?.trim();
  const deviceId = (
    localStorage.getItem(DEVICE_ID_KEY) || localStorage.getItem(LEGACY_DEVICE_ID_KEY)
  )?.trim();
  if (!userName || !deviceId) {
    return null;
  }
  localStorage.setItem(USER_NAME_KEY, userName);
  localStorage.setItem(DEVICE_ID_KEY, deviceId);
  return { userName, deviceId };
}

export function saveDeviceIdentity(userName: string): DeviceIdentity {
  const cleanName = userName.trim();
  const deviceId = getOrCreateDeviceId();
  localStorage.setItem(USER_NAME_KEY, cleanName);
  return { userName: cleanName, deviceId };
}

export function clearUserNameOnly(): void {
  localStorage.removeItem(USER_NAME_KEY);
  localStorage.removeItem(LEGACY_USER_NAME_KEY);
}

export function getStoredRestockMode(): boolean {
  return (
    localStorage.getItem(RESTOCK_MODE_KEY) === 'true' ||
    localStorage.getItem(LEGACY_RESTOCK_MODE_KEY) === 'true'
  );
}

export function setStoredRestockMode(enabled: boolean): void {
  localStorage.setItem(RESTOCK_MODE_KEY, enabled ? 'true' : 'false');
}

export function isAdminSessionUnlocked(): boolean {
  return (
    sessionStorage.getItem(ADMIN_AUTH_KEY) === 'true' ||
    sessionStorage.getItem(LEGACY_ADMIN_AUTH_KEY) === 'true'
  );
}

export function setAdminSessionUnlocked(unlocked: boolean): void {
  if (unlocked) {
    sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
  } else {
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
    sessionStorage.removeItem(LEGACY_ADMIN_AUTH_KEY);
  }
}
