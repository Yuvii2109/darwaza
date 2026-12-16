// Every fixed UI string of the Darwaza web app. Server error texts come from ERROR_MESSAGES.

export const COPY = {
  appName: 'Darwaza',
  tagline: 'A tiny housing-society app for gate passes and society dues.',

  // Landing
  landingSignIn: 'Sign in',
  landingSignUp: 'Sign up',

  // Sign in and sign up
  signInTitle: 'Sign in',
  signUpTitle: 'Sign up',
  demoBanner: 'Demo app: use a made-up email, for example test.user@example.com.',
  emailLabel: 'Email',
  nameLabel: 'Name',
  signInButton: 'Sign in',
  signingIn: 'Signing in…',
  signUpButton: 'Sign up',
  signingUp: 'Signing up…',

  // Home
  homeTitle: 'Home',
  welcome: 'Welcome',
  flatPrefix: 'Flat',
  vehiclesTitle: 'Vehicles',
  noVehicles: 'No vehicles on record.',
  slotPrefix: 'slot',
  payDuesLink: 'Pay dues',
  homeGuestLink: 'Pre-approve a guest',
  signOut: 'Sign out',
  homeSignIn: 'Sign in',
  backHome: 'Back to home',
  loading: 'Loading…',

  // Pay dues
  payDuesTitle: 'Pay society dues',
  whatForLabel: 'What for',
  headMaintenance: 'Maintenance',
  headCorpus: 'Corpus fund',
  amountLabel: 'Amount',
  rupee: '₹',
  payButton: 'Pay',
  paying: 'Paying…',
  paidPrefix: 'Payment saved: ₹',

  // Pre-approve a guest
  guestTitle: 'Pre-approve a guest',
  guestNameLabel: 'Guest name',
  phoneLabel: 'Phone',
  phoneHint: 'Format: +91 and 10 digits',
  whenLabel: 'When',
  today: 'Today',
  tomorrow: 'Tomorrow',
  preapproveButton: 'Pre-approve',
  saving: 'Saving…',

  // Guest pass
  passTitle: 'Guest pass',
  guestPrefix: 'Guest: ',
  validOnPrefix: 'Valid on ',
  passPrefix: 'Pass ',
  showQr: 'Show QR',
  loadingShort: 'Loading…',
  qrNote: 'QR image not drawn in the demo; this is the token it would encode.',

  // Unknown route
  notFound: 'Page not found.',
  goToStart: 'Go to the start',

  // Errors made in the browser (codes the server never sends)
  networkError: 'Could not reach the server. Try again.',
  rateLimited: 'Too many requests right now. Try again in a minute.',
  httpError: 'Something went wrong. Try again.',
  crashError: 'Something went wrong.',
} as const;

/** `Welcome, <first word of the trimmed name>`, or `Welcome` for an empty name. */
export function welcomeText(name: string): string {
  const first = name.trim().split(/\s+/u)[0] ?? '';
  return first === '' ? COPY.welcome : `${COPY.welcome}, ${first}`;
}

export function flatText(flat: string): string {
  return `${COPY.flatPrefix} ${flat}`;
}

export function vehicleText(type: string, slot: string): string {
  return `${type}, ${COPY.slotPrefix} ${slot}`;
}
