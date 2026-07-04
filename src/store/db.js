// localStorage-backed data layer + factory defaults.

const KEY = 'glf_react_v1'

export const DEFAULTS = {
  shop: {
    name: 'Sri Lakshmi Gold Finance',
    address: '123 Main Bazaar Road, Chennai',
    phone: '+91 98765 43210',
    license: 'GL/2026/001',
  },
  settings: {
    interestRate: 2, // % per month, same for every loan
    ltv: 75, // default loan-to-value %
  },
  goldRates: {
    // price per gram, updated daily by staff
    '24': 7000,
    '22.5': 6560,
    '22': 6420,
    '18': 5250,
  },
  rateUpdated: '',
  auth: { user: 'admin', pass: 'admin123' },
  loans: [],
  seq: 1,
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...structuredClone(DEFAULTS), ...JSON.parse(raw) }
  } catch (e) {
    /* ignore */
  }
  return structuredClone(DEFAULTS)
}

export function persist(data) {
  localStorage.setItem(KEY, JSON.stringify(data))
}

export function loanNo(seq) {
  return 'GL-' + String(seq).padStart(4, '0')
}
