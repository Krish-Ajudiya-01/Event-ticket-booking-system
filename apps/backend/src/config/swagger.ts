import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'EventHub – Event Ticket Booking API',
      version: '1.0.0',
      description:
        'RESTful API for the Event Ticket Booking System built with Express, TypeScript, Prisma, and PostgreSQL.',
    },
    servers: [
      {
        url: '/api',
        description: 'API Base Path',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                details: { nullable: true },
              },
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['USER', 'ADMIN'] },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Event: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            eventCode: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string', nullable: true },
            venue: { type: 'string' },
            category: { type: 'string' },
            imageUrl: { type: 'string', nullable: true },
            startsAt: { type: 'string', format: 'date-time' },
            ticketPrice: { type: 'string', example: '95.00' },
            seatsAvailable: { type: 'integer' },
            archivedAt: { type: 'string', format: 'date-time', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Booking: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            userId: { type: 'string', format: 'uuid' },
            eventId: { type: 'string', format: 'uuid' },
            tickets: { type: 'integer' },
            ticketPriceAtBooking: { type: 'string', example: '95.00' },
            totalPrice: { type: 'string', example: '190.00' },
            bookedAt: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: ['CONFIRMED', 'CANCELLED'] },
          },
        },
      },
    },
    paths: {
      '/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register a new user',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name', 'email', 'password'],
                  properties: {
                    name: { type: 'string' },
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 8 },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: 'User registered' },
            409: { description: 'Email already registered' },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Log in and receive JWT token',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Authenticated' },
            401: { description: 'Invalid credentials' },
          },
        },
      },
      '/admin/dashboard': {
        get: {
          tags: ['Admin'],
          summary: 'Get global event, inventory, and booking metrics (Admin only)',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'Aggregated dashboard metrics' },
            403: { description: 'Forbidden' },
          },
        },
      },
      '/events': {
        get: {
          tags: ['Events'],
          summary: 'List all upcoming events',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'List of upcoming events' },
            401: { description: 'Unauthorized' },
          },
        },
        post: {
          tags: ['Events'],
          summary: 'Create a new event (Admin only)',
          security: [{ bearerAuth: [] }],
          responses: {
            201: { description: 'Event created' },
            403: { description: 'Forbidden' },
            409: { description: 'Duplicate event code' },
          },
        },
      },
      '/events/search': {
        get: {
          tags: ['Events'],
          summary: 'Search events with filters, pagination, and sorting',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'name', in: 'query', schema: { type: 'string' } },
            { name: 'venue', in: 'query', schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'minPrice', in: 'query', schema: { type: 'number' } },
            { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
          ],
          responses: {
            200: { description: 'Paginated matching events' },
          },
        },
      },
      '/events/{id}': {
        put: {
          tags: ['Events'],
          summary: 'Update event details (Admin only)',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Event updated' } },
        },
        delete: {
          tags: ['Events'],
          summary: 'Delete an event without booking history (Admin only)',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            200: { description: 'Event deleted' },
            409: { description: 'Event has booking history; archive it instead' },
          },
        },
      },
      '/events/{id}/archive': {
        post: {
          tags: ['Events'],
          summary: 'Archive an event while preserving booking history (Admin only)',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Event archived' } },
        },
      },
      '/events/{id}/add-seats': {
        post: {
          tags: ['Events'],
          summary: 'Add seats to an event (Admin only)',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Seats added' } },
        },
      },
      '/events/{id}/book': {
        post: {
          tags: ['Bookings'],
          summary: 'Book tickets for an event',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 201: { description: 'Booking confirmed' } },
        },
      },
      '/bookings/me': {
        get: {
          tags: ['Bookings'],
          summary: 'Get bookings for the authenticated user',
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: 'User bookings list' } },
        },
      },
      '/bookings/{id}/cancel': {
        post: {
          tags: ['Bookings'],
          summary: 'Cancel a confirmed booking before event start',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Booking cancelled and seats restored' } },
        },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
