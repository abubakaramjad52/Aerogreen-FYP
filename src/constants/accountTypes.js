import { ROUTES } from './routes';

export const publicTypes = [
  ['farmer', 'Farmer', 'Map fields, compare crops and manage tasks.'],
  ['home_gardener', 'Home Gardener', 'Browse plant guides and check leaf health.'],
  ['agri_buyer', 'Agri Buyer', 'Browse the crop catalog and market coverage.'],
];
export const roleNames = Object.fromEntries([...publicTypes, ['admin','Administrator'], ['agronomist','Agronomist']]);
export function currentRole(user) {
  return ['admin','farmer','home_gardener','agri_buyer','agronomist']
    .find(key => user?.roles?.includes(key)) || 'unassigned';
}
export function destinations(role) {
  if (role === 'home_gardener') return [
    [ROUTES.KITCHEN_GARDENING,'Kitchen gardening','Find care guides and planting information.'],
    [ROUTES.CROP_DOCTOR_STACK,'Crop Doctor','Review a plant photo in demonstration mode.'],
    [ROUTES.WEATHER,'Weather','Check local conditions and the seven-day outlook.'],
  ];
  if (role === 'agri_buyer') return [
    [ROUTES.MANDI_RATES,'Mandi coverage','View planned markets. Live prices are pending.'],
  ];
  return [];
}
