import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function formatDate(date, fmt = 'dd MMM yyyy') {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

export function formatTime(date) {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d)
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatNumber(n) {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('en-IN').format(n)
}

export function getTodayISO() {
  return new Date().toISOString().split('T')[0]
}

export function getInitials(name = '') {
  return name
    .split(' ')
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export const CALL_STATUS_META = {
  not_called:     { label: 'Not Called',     color: 'text-text-muted',       bg: 'bg-bg-elevated',       dot: 'bg-text-muted'       },
  interested:     { label: 'Interested',     color: 'text-accent-green',     bg: 'bg-accent-green/10',   dot: 'bg-accent-green'     },
  not_interested: { label: 'Not Interested', color: 'text-accent-red',       bg: 'bg-accent-red/10',     dot: 'bg-accent-red'       },
  callback:       { label: 'Call Back',      color: 'text-accent-amber',     bg: 'bg-accent-amber/10',   dot: 'bg-accent-amber'     },
  no_response:    { label: 'No Response',    color: 'text-text-secondary',   bg: 'bg-bg-card',           dot: 'bg-text-secondary'   },
  order_placed:   { label: 'Order Placed',   color: 'text-accent-cyan',      bg: 'bg-accent-cyan/10',    dot: 'bg-accent-cyan'      },
  busy:           { label: 'Busy',           color: 'text-accent-purple',    bg: 'bg-accent-purple/10',  dot: 'bg-accent-purple'    },
}

export const ROLE_META = {
  super_admin:  { label: 'Super Admin',  color: 'text-accent-amber' },
  admin:        { label: 'Admin',        color: 'text-accent-blue'  },
  team_leader:  { label: 'Team Leader',  color: 'text-accent-cyan'  },
  staff:        { label: 'Staff',        color: 'text-text-secondary'},
}

export const PARTY_CATEGORY_META = {
  A: { label: 'A – Premium',  color: 'text-accent-cyan'   },
  B: { label: 'B – High',     color: 'text-accent-green'  },
  C: { label: 'C – Medium',   color: 'text-accent-amber'  },
  D: { label: 'D – Low',      color: 'text-text-secondary'},
}
