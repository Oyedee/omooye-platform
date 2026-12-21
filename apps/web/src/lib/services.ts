/** Shipping routes, what we handle and our services, as given by the client (Dec 2026). */

export const shippingRoutes = [
  {
    method: 'Container',
    from: 'West Coast, California',
    time: '78 days',
    note: 'On average',
  },
  {
    method: 'Container',
    from: 'East Coast, Georgia',
    time: 'Under 40 days',
    note: null,
  },
  {
    method: 'RORO',
    from: 'All US coasts',
    time: 'Under 30 days',
    note: 'Roll-on, roll-off',
  },
] as const;

export const handlings = [
  'Cars',
  'Vans',
  'Buses',
  'Trucks',
  'Boats',
  'Heavy equipment and machinery',
] as const;

export const services = [
  {
    title: 'Auto sales',
    text: 'Domestic and export sales.',
  },
  {
    title: 'Nationwide pickup and delivery',
    text: 'Inland freight service.',
  },
  {
    title: 'Worldwide ocean freight',
    text: 'By container or RORO.',
  },
] as const;

export const shippingSummary =
  'We ship from the USA to Nigeria: by container from California or Georgia, or by RORO from any US coast.';
