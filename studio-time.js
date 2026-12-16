export const ZONES = [
  { id: 'Asia/Kolkata', city: 'Mumbai' },
  { id: 'UTC', city: 'UTC' },
  { id: 'Europe/London', city: 'London' },
  { id: 'Europe/Paris', city: 'Paris' },
  { id: 'Europe/Berlin', city: 'Berlin' },
  { id: 'Asia/Dubai', city: 'Dubai' },
  { id: 'Asia/Singapore', city: 'Singapore' },
  { id: 'Asia/Tokyo', city: 'Tokyo' },
  { id: 'Australia/Sydney', city: 'Sydney' },
  { id: 'Pacific/Auckland', city: 'Auckland' },
  { id: 'Europe/Moscow', city: 'Moscow' },
  { id: 'Africa/Johannesburg', city: 'Johannesburg' },
  { id: 'America/Sao_Paulo', city: 'Sao Paulo' },
  { id: 'America/New_York', city: 'New York' },
  { id: 'America/Chicago', city: 'Chicago' },
  { id: 'America/Denver', city: 'Denver' },
  { id: 'America/Los_Angeles', city: 'Los Angeles' },
  { id: 'America/Toronto', city: 'Toronto' },
  { id: 'America/Vancouver', city: 'Vancouver' },
];

const STORAGE = 'atharv-room-zone';
const params = new URLSearchParams(location.search);
let zone = localStorage.getItem(STORAGE);
if (!ZONES.some((item) => item.id === zone)) zone = 'Asia/Kolkata';

export function getZone() { return zone; }

export function zoneCity(id = zone) {
  return ZONES.find((item) => item.id === id)?.city || id;
}

export function setZone(id) {
  if (!ZONES.some((item) => item.id === id) || id === zone) return false;
  zone = id;
  localStorage.setItem(STORAGE, id);
  dispatchEvent(new CustomEvent('zone-change'));
  return true;
}

function partsOf(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  }).formatToParts(now);
  const n = (type) => parts.find((part) => part.type === type)?.value || '';
  return n;
}

// Current local time in the selected zone. ?hour= forces that zone's hour.
export function zoneNow(now = new Date()) {
  const n = partsOf(now, zone);
  const forced = params.get('hour');
  const h = forced !== null && forced !== '' ? ((Number(forced) % 24) + 24) % 24 : Number(n('hour'));
  const m = forced !== null && forced !== '' ? 0 : Number(n('minute'));
  const s = forced !== null && forced !== '' ? 0 : Number(n('second'));
  const ms = forced !== null && forced !== '' ? 0 : now.getMilliseconds();
  const h12 = h % 12 || 12;
  return {
    h, m, s, ms,
    hour: h + m / 60 + s / 3600 + ms / 3600000,
    h12,
    ap: h >= 12 ? 'PM' : 'AM',
    weekday: (n('weekday') || '').toUpperCase(),
    day: n('day'),
    month: n('month'),
    abbr: n('timeZoneName') || 'UTC',
    city: zoneCity(),
    zone,
  };
}

export function istNow(now = new Date()) { return zoneNow(now); }

