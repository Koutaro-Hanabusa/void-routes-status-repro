import { defineHandler, type InferProps } from 'void';

export const loader = defineHandler((c) => {
  c.status(503);
  c.header('Retry-After', '120');
  return { message: 'Down for maintenance' };
});

export type Props = InferProps<typeof loader>;
