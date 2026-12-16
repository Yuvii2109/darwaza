// Pure constants: no imports, safe for the browser, Node and Lambda.

export const HEADER_USER = 'x-darwaza-user'; // request header: the signed-in user's id
export const SESSION_STORAGE_KEY = 'darwaza.userId'; // the web app keeps the user id in sessionStorage under this key

export const BODY_MAX_BYTES = 2_048; // UTF-8 bytes of a request body
export const ACCOUNT_TTL_SECONDS = 86_400; // new accounts and their data expire after a day (demo hygiene)
export const SOCIETY_TZ_DEFAULT = 'Asia/Kolkata';
export const DEMO_IMPORTED_USER_ID = 'u_00000000000000a4'; // the fictional resident imported from the 2024 sheet

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u; // tested on NFC + trim of the value
export const USER_ID_RE = /^u_[0-9a-f]{16}$/;
export const PASS_ID_RE = /^p_[0-9a-f]{16}$/;
export const PAY_ID_RE = /^pay_[0-9a-f]{16}$/;
export const PHONE_RE = /^\+91 ?[6-9]\d{4} ?\d{5}$/;

export const DUES_HEADS = ['maintenance', 'corpus'] as const;
export type DuesHead = (typeof DUES_HEADS)[number];
export const GUEST_WHEN = ['today', 'tomorrow'] as const;
export type GuestWhen = (typeof GUEST_WHEN)[number];

export const ROUTE_KEYS = [
  'POST /api/app/signup',
  'POST /api/app/signin',
  'GET /api/app/me',
  'GET /api/app/guests/{id}/pass',
  'POST /api/app/dues/pay',
  'POST /api/app/guests/preapprove',
] as const;
export type DarwazaRouteKey = (typeof ROUTE_KEYS)[number];

// Every 4xx body is { code, message: ERROR_MESSAGES[code] }.
export const ERROR_MESSAGES = {
  BAD_JSON: 'The request body is not valid JSON',
  BAD_EMAIL: 'Enter a valid email address',
  BAD_NAME: 'Enter your name (1 to 60 characters)',
  DISPOSABLE_EMAIL: 'Disposable email addresses are not allowed',
  ALREADY_REGISTERED: 'This email is already registered',
  NO_SUCH_ID: 'No account with this email',
  NO_SESSION: 'Please sign in again',
  BAD_HEAD: 'Choose what you are paying for',
  BAD_AMOUNT: 'Enter a valid amount',
  BAD_PHONE: 'Enter a +91 mobile number',
  BAD_WHEN: 'Choose today or tomorrow',
  BAD_ID: 'That id is not valid',
  NO_SUCH_PASS: 'No such guest pass',
  NOT_FOUND: 'No such route',
  TOO_LARGE: 'The request body is too large',
} as const;
export type ErrorCode = keyof typeof ERROR_MESSAGES;

export const CRASH_MESSAGE = 'Something went wrong'; // the body of every 500: { message: CRASH_MESSAGE }
