/** What the browser says of its connection (the Network Information API, where there is one). */
export interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/** Whether the visitor asks to spare data, or the connection is slow: then only what is light and next is fetched. */
export function sparing(connection: Connection | undefined): boolean {
  if (!connection) return false;
  return connection.saveData === true || ['slow-2g', '2g', '3g'].includes(connection.effectiveType ?? '');
}

/** This browser's connection, if it tells. */
export function connection(): Connection | undefined {
  return (navigator as Navigator & { connection?: Connection }).connection;
}
