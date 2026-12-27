import AsyncStorage from '@react-native-async-storage/async-storage';
let owner = null;
export function switchGarden(id) {
  owner = id || null;
}
export const activeOwner = () => owner;
const prefix = (u) => 'ag:plan6:' + u + ':';
const read = async (key) => JSON.parse((await AsyncStorage.getItem(key)) || 'null');
export async function remember(u, id, data) {
  if (!u || owner !== u) return;
  const key = prefix(u) + id;
  if (!data?.saved) return AsyncStorage.removeItem(key);
  const { name, version } = data.garden;
  await AsyncStorage.setItem(
    key,
    JSON.stringify({
      id,
      name,
      version,
      stale: data.stale,
      at: Date.now(),
      result: data.saved.result,
    }),
  );
}
export async function copies(u) {
  if (!u) return [];
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(prefix(u)));
  return (await AsyncStorage.multiGet(keys))
    .map(([, v]) => JSON.parse(v))
    .filter(Boolean)
    .sort((a, b) => b.at - a.at);
}
export async function suggest(u, row, data) {
  if (!u || owner !== u) return;
  const best = data.items.find((x) => x.status === 'match' || x.issues?.length === 0);
  const key = 'ag:pick6:' + u;
  if (!best) return AsyncStorage.removeItem(key);
  await AsyncStorage.setItem(
    key,
    JSON.stringify({
      id: row.id,
      name: best.name,
      garden: row.name,
      note: best.note,
      at: Date.now(),
    }),
  );
}
export async function pick(u) {
  if (!u) return null;
  const value = await read('ag:pick6:' + u);
  return value && Date.now() - value.at >= 0 && Date.now() - value.at < 12 * 3600000 ? value : null;
}
export async function invalidate(u, id) {
  if (!u) return;
  await AsyncStorage.removeItem(prefix(u) + id);
  if ((await pick(u))?.id === id) await AsyncStorage.removeItem('ag:pick6:' + u);
}
