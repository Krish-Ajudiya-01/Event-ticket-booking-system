import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Ticket count must be a whole number' })
    .int('Ticket count must be a whole number')
    .min(1, 'Minimum ticket count is 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
