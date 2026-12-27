import { switchGarden } from './planCache';
import api from './apiClient';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const alarms = NativeModules.GardenReminders;
let session = null,
  generation = 0;
const key = (id) => 'ag:checks:' + id;
export const supported = Platform.OS === 'android' && !!alarms;
export async function reminderHour(id) {
  const value = await AsyncStorage.getItem(key(id));
  return value == null ? -1 : Number(value);
}
async function permission() {
  if (!supported) throw Error('Install the Android build with garden reminders.');
  if (Number(Platform.Version) >= 33) {
    const name = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (
      !(await PermissionsAndroid.check(name)) &&
      (await PermissionsAndroid.request(name)) !== PermissionsAndroid.RESULTS.GRANTED
    )
      throw Error('Enable notifications for AeroGreen in Android settings.');
  }
}
export async function testNotice() {
  await permission();
  if (!(await alarms.test()))
    throw Error('Check the Garden checks channel in Android notification settings.');
}
export async function syncReminders() {
  if (!supported || !session) return;
  const user = session,
    seq = ++generation;
  const hour = await reminderHour(user);
  if (seq !== generation) return;
  const rows = hour < 0 ? [] : (await api.get('/gardens/growth/reminders')).data;
  if (seq !== generation || session !== user) return;
  const enabled = await alarms.schedule(hour, JSON.stringify(rows));
  if (!enabled) throw Error('Enable Garden checks in Android notification settings.');
  return rows.length;
}
export async function sessionChanged(id) {
  switchGarden(id);
  if (!supported) return;
  const previous = session;
  session = id || null;
  ++generation;
  if (!session || (previous && previous !== session)) await alarms.schedule(-1, '[]');
  if (session) return syncReminders();
}
export async function setHour(id, hour) {
  if (!supported || !id || session !== id) throw Error('Please reopen your gardener account.');
  if (hour >= 0) await permission();
  if (session !== id) return;
  await AsyncStorage.setItem(key(id), String(hour));
  return syncReminders();
}
const root = (id) => '/gardens/' + id + '/growth';
const offset = () => -new Date().getTimezoneOffset();
export const growth = {
  list: async (id) => (await api.get(root(id))).data,
  get: async (id, pid, skip) => (await api.get(root(id) + '/' + pid, { params: { skip } })).data,
  plant: async (id, pid, body) =>
    api.post(root(id), { ...body, offset: offset() }, { params: { pid } }),
  entry: async (id, pid, eid, body) =>
    api.post(
      root(id) + '/' + pid + '/entries',
      { ...body, offset: offset() },
      { params: { eid }, timeout: 45000 },
    ),
  finish: async (id, pid, version, finish) =>
    api.put(root(id) + '/' + pid, { version, finish, offset: offset() }),
  remove: async (id, pid, version, eid) =>
    api.delete(root(id) + '/' + pid, { params: { version, eid } }),
  photo: async (id, pid, eid) => (await api.get(root(id) + '/' + pid + '/photo/' + eid)).data.jpeg,
};
