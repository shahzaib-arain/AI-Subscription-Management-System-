// Shared, live-typing validation helpers used across the auth screens so
// every field is checked the moment the user types, not only on submit.

export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  return /^03\d{9}$/.test(phone.replace(/\D/g, ""));
}

export function sanitizePakistaniPhone(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 11);
  if (digits.length > 0 && digits[0] !== "0") {
    return "";
  }
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function formatCnicInput(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export function isValidCnic(cnic: string): boolean {
  return /^\d{5}-\d{7}-\d$/.test(cnic.trim());
}

export function formatDobInput(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

export function isAtLeast18(dob: string): boolean {
  let y: number, m: number, d: number;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dob)) {
    [d, m, y] = dob.split("-").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    [y, m, d] = dob.split("-").map(Number);
  } else {
    return false;
  }
  const birth = new Date(y, m - 1, d);
  if (birth.getFullYear() !== y || birth.getMonth() !== m - 1 || birth.getDate() !== d) {
    return false;
  }
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() - (m - 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age--;
  }
  return age >= 18 && age <= 110;
}

export type PasswordStrengthLevel = 1 | 2 | 3;

export interface PasswordStrength {
  score: PasswordStrengthLevel;
  label: "Weak" | "Medium" | "Strong";
  color: string;
}

/**
 * Purely informational — never blocks submission. Any password long enough
 * to pass MIN_PASSWORD_LENGTH is accepted; this just tells the user how
 * guessable it is so they can choose to strengthen it themselves.
 */
export function getPasswordStrength(password: string): PasswordStrength {
  let points = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) points++;
  if (password.length >= 12) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password)) points++;
  if (/[^A-Za-z0-9]/.test(password)) points++;

  if (points <= 1) return { score: 1, label: "Weak", color: "#f52222" };
  if (points <= 3) return { score: 2, label: "Medium", color: "#ffd11a" };
  return { score: 3, label: "Strong", color: "#14ed9e" };
}
