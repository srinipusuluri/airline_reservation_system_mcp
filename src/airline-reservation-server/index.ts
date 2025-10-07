#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

import {
  searchFlights,
  getFlightDetails,
  createBooking,
  getUserBookings,
  cancelBooking,
  type Flight,
  type Booking
} from './database-helper.js';

class AirlineReservationServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'airline-reservation-server',
        version: '0.1.0',
      },
      {
        capabilities: {
          resources: {},
          tools: {},
        },
      }
    );

    this.setupToolHandlers();

    // Error handling
    this.server.onerror = (error) => console.error('[MCP Error]', error);
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  private isValidFlightSearchArgs(args: any): args is { departureCity: string; arrivalCity: string; departureDate: string } {
    return typeof args === 'object' &&
           args !== null &&
           typeof args.departureCity === 'string' &&
           typeof args.arrivalCity === 'string' &&
           typeof args.departureDate === 'string';
  }

  private isValidGetFlightArgs(args: any): args is { flightId: number } {
    return typeof args === 'object' &&
           args !== null &&
           typeof args.flightId === 'number';
  }

  private isValidCreateBookingArgs(args: any): args is { username: string; flightId: number; passengerName: string; passengerEmail: string } {
    return typeof args === 'object' &&
           args !== null &&
           typeof args.username === 'string' &&
           typeof args.flightId === 'number' &&
           typeof args.passengerName === 'string' &&
           typeof args.passengerEmail === 'string';
  }

  private isValidGetUserBookingsArgs(args: any): args is { username: string } {
    return typeof args === 'object' &&
           args !== null &&
           typeof args.username === 'string';
  }

  private isValidCancelBookingArgs(args: any): args is { bookingId: number } {
    return typeof args === 'object' &&
           args !== null &&
           typeof args.bookingId === 'number';
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'search_flights',
          description: 'Search for available flights between departure and arrival cities on a specific date',
          inputSchema: {
            type: 'object',
            properties: {
              departureCity: {
                type: 'string',
                description: 'Departure city (e.g., "New York")',
              },
              arrivalCity: {
                type: 'string',
                description: 'Arrival city (e.g., "Los Angeles")',
              },
              departureDate: {
                type: 'string',
                description: 'Departure date in YYYY-MM-DD format',
              },
            },
            required: ['departureCity', 'arrivalCity', 'departureDate'],
          },
        },
        {
          name: 'get_flight_details',
          description: 'Get detailed information about a specific flight',
          inputSchema: {
            type: 'object',
            properties: {
              flightId: {
                type: 'number',
                description: 'Flight ID to get details for',
              },
            },
            required: ['flightId'],
          },
        },
        {
          name: 'create_booking',
          description: 'Create a new flight booking for a user',
          inputSchema: {
            type: 'object',
            properties: {
              username: {
                type: 'string',
                description: 'Username of the user making the booking',
              },
              flightId: {
                type: 'number',
                description: 'Flight ID to book',
              },
              passengerName: {
                type: 'string',
                description: 'Full name of the passenger',
              },
              passengerEmail: {
                type: 'string',
                description: 'Email address of the passenger',
              },
            },
            required: ['username', 'flightId', 'passengerName', 'passengerEmail'],
          },
        },
        {
          name: 'get_user_bookings',
          description: 'Get all flight bookings for a specific user',
          inputSchema: {
            type: 'object',
            properties: {
              username: {
                type: 'string',
                description: 'Username to get bookings for',
              },
            },
            required: ['username'],
          },
        },
        {
          name: 'cancel_booking',
          description: 'Cancel an existing flight booking',
          inputSchema: {
            type: 'object',
            properties: {
              bookingId: {
                type: 'number',
                description: 'Booking ID to cancel',
              },
            },
            required: ['bookingId'],
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        switch (request.params.name) {
          case 'search_flights': {
            if (!this.isValidFlightSearchArgs(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid search_flights arguments');
            }

            const { departureCity, arrivalCity, departureDate } = request.params.arguments!;
            const flights = await searchFlights(departureCity, arrivalCity, departureDate);

            return {
              content: [
                {
                  type: 'text',
                  text: `Found ${flights.length} flight(s):\n\n${JSON.stringify(flights, null, 2)}`,
                },
              ],
            };
          }

          case 'get_flight_details': {
            if (!this.isValidGetFlightArgs(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid get_flight_details arguments');
            }

            const { flightId } = request.params.arguments!;
            const flight = await getFlightDetails(flightId);

            if (!flight) {
              return {
                content: [
                  {
                    type: 'text',
                    text: `Flight with ID ${flightId} not found.`,
                  },
                ],
              };
            }

            return {
              content: [
                {
                  type: 'text',
                  text: `Flight Details:\n\n${JSON.stringify(flight, null, 2)}`,
                },
              ],
            };
          }

          case 'create_booking': {
            if (!this.isValidCreateBookingArgs(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid create_booking arguments');
            }

            const { username, flightId, passengerName, passengerEmail } = request.params.arguments!;
            const booking = await createBooking(username, flightId, passengerName, passengerEmail);

            return {
              content: [
                {
                  type: 'text',
                  text: `Booking created successfully:\n\n${JSON.stringify(booking, null, 2)}`,
                },
              ],
            };
          }

          case 'get_user_bookings': {
            if (!this.isValidGetUserBookingsArgs(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid get_user_bookings arguments');
            }

            const { username } = request.params.arguments!;
            const bookings = await getUserBookings(username);

            return {
              content: [
                {
                  type: 'text',
                  text: `Found ${bookings.length} booking(s) for user ${username}:\n\n${JSON.stringify(bookings, null, 2)}`,
                },
              ],
            };
          }

          case 'cancel_booking': {
            if (!this.isValidCancelBookingArgs(request.params.arguments)) {
              throw new McpError(ErrorCode.InvalidParams, 'Invalid cancel_booking arguments');
            }

            const { bookingId } = request.params.arguments!;
            const success = await cancelBooking(bookingId);

            return {
              content: [
                {
                  type: 'text',
                  text: success
                    ? `Booking ${bookingId} cancelled successfully.`
                    : `Failed to cancel booking ${bookingId}. It may not exist or already be cancelled.`,
                },
              ],
            };
          }

          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${request.params.name}`
            );
        }
      } catch (error) {
        console.error(`Error executing tool ${request.params.name}:`, error);

        if (error instanceof McpError) {
          throw error;
        }

        // Handle other errors
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${errorMessage}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Airline Reservation MCP server running on stdio');
  }
}

const server = new AirlineReservationServer();
server.run().catch(console.error);
