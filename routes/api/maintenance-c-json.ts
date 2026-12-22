import { defineHandler } from 'void';

export const GET = defineHandler((c) => {
  c.status(503);
  c.header('Retry-After', '120');
  return c.json({ message: 'Down for maintenance' });
});
