import { BASE_CENTER, offsetLatLng } from './geo';
import { DemoDatabase, Profile, TrustedContact, UserSettings } from './types';

export const DEMO_PASSWORD = 'demo1234';

const ashaStart = { lat: BASE_CENTER.lat, lng: BASE_CENTER.lng };
const raviStart = offsetLatLng(BASE_CENTER.lat, BASE_CENTER.lng, 42, 43); // ~60 m from Asha
const nehaStart = offsetLatLng(BASE_CENTER.lat, BASE_CENTER.lng, 1414, 1414); // ~2000 m (2 km) from Asha

const priyaStart = offsetLatLng(BASE_CENTER.lat, BASE_CENTER.lng, -190, 210); // ~283 m away
const kiranStart = offsetLatLng(BASE_CENTER.lat, BASE_CENTER.lng, 320, -260); // ~412 m away
const meeraStart = offsetLatLng(BASE_CENTER.lat, BASE_CENTER.lng, -480, -440); // ~651 m away

export const DEMO_PROFILES: Profile[] = [
  {
    id: 'user-asha',
    name: 'Asha',
    email: 'asha@safecircle.demo',
    password: DEMO_PASSWORD,
    role: 'user',
    phoneLabel: 'Primary User · Hubballi Demo',
    startLat: ashaStart.lat,
    startLng: ashaStart.lng,
  },
  {
    id: 'user-ravi',
    name: 'Ravi',
    email: 'ravi@safecircle.demo',
    password: DEMO_PASSWORD,
    role: 'user',
    phoneLabel: 'Primary User · 60 m from Asha',
    startLat: raviStart.lat,
    startLng: raviStart.lng,
  },
  {
    id: 'user-neha',
    name: 'Neha',
    email: 'neha@safecircle.demo',
    password: DEMO_PASSWORD,
    role: 'user',
    phoneLabel: 'Primary User · 2 km from Asha',
    startLat: nehaStart.lat,
    startLng: nehaStart.lng,
  },
  {
    id: 'resp-priya',
    name: 'Priya',
    email: 'priya@safecircle.demo',
    password: DEMO_PASSWORD,
    role: 'responder',
    phoneLabel: 'Trusted Responder · Circle Lead',
    startLat: priyaStart.lat,
    startLng: priyaStart.lng,
  },
  {
    id: 'resp-kiran',
    name: 'Kiran',
    email: 'kiran@safecircle.demo',
    password: DEMO_PASSWORD,
    role: 'responder',
    phoneLabel: 'Trusted Responder · Neighborhood',
    startLat: kiranStart.lat,
    startLng: kiranStart.lng,
  },
  {
    id: 'resp-meera',
    name: 'Meera',
    email: 'meera@safecircle.demo',
    password: DEMO_PASSWORD,
    role: 'responder',
    phoneLabel: 'Trusted Responder · Escalation Backup',
    startLat: meeraStart.lat,
    startLng: meeraStart.lng,
  },
];

export const DEFAULT_SEED_TIMESTAMP = '2026-12-12T12:00:00.000Z';

export function createInitialDemoDatabase(
  now: string = DEFAULT_SEED_TIMESTAMP
): DemoDatabase {

  const trusted_contacts: TrustedContact[] = [
    // Asha: primary Priya, secondary Meera
    {
      id: 'tc-asha-priya',
      user_id: 'user-asha',
      contact_id: 'resp-priya',
      tier: 'primary',
      created_at: now,
    },
    {
      id: 'tc-asha-meera',
      user_id: 'user-asha',
      contact_id: 'resp-meera',
      tier: 'secondary',
      created_at: now,
    },
    // Ravi: primary Priya and Kiran, secondary Meera
    {
      id: 'tc-ravi-priya',
      user_id: 'user-ravi',
      contact_id: 'resp-priya',
      tier: 'primary',
      created_at: now,
    },
    {
      id: 'tc-ravi-kiran',
      user_id: 'user-ravi',
      contact_id: 'resp-kiran',
      tier: 'primary',
      created_at: now,
    },
    {
      id: 'tc-ravi-meera',
      user_id: 'user-ravi',
      contact_id: 'resp-meera',
      tier: 'secondary',
      created_at: now,
    },
    // Neha: primary Kiran, secondary Meera
    {
      id: 'tc-neha-kiran',
      user_id: 'user-neha',
      contact_id: 'resp-kiran',
      tier: 'primary',
      created_at: now,
    },
    {
      id: 'tc-neha-meera',
      user_id: 'user-neha',
      contact_id: 'resp-meera',
      tier: 'secondary',
      created_at: now,
    },
  ];

  const settings: UserSettings[] = DEMO_PROFILES.map((p) => ({
    user_id: p.id,
    escalation_window_sec: 30,
    grouping_radius_m: 150,
    grouping_window_sec: 300,
    location_mode: 'simulated',
  }));

  return {
    version: 1,
    profiles: DEMO_PROFILES,
    trusted_contacts,
    incidents: [],
    alerts: [],
    alert_recipients: [],
    location_updates: [],
    responder_status: [],
    notifications: [],
    settings,
    event_log: [
      {
        id: 'evt-seed-init',
        user_id: 'user-asha',
        actor_id: 'user-asha',
        alert_id: null,
        incident_id: null,
        event_type: 'demo_reset',
        summary: 'SafeCircle demo environment initialized with 6 accounts.',
        created_at: now,
      },
    ],
  };
}
