import Storage from 'expo-sqlite/kv-store';
export const read = () => Storage.getItemSync('nishta');
export const write = (v: string) => Storage.setItemSync('nishta', v);
