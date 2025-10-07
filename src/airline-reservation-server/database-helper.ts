import { spawn } from 'child_process';
import * as path from 'path';

export interface Flight {
  id: number;
  flight_number: string;
  airline_name: string;
  departure_city: string;
  arrival_city: string;
  departure_time: string;
  arrival_time: string;
  price: number;
  available_seats: number;
}

export interface Booking {
  id: number;
  flight_id: number;
  passenger_name: string;
  passenger_email: string;
  booking_date: string;
  status: string;
  flight_details?: Flight;
}

// Path to the airline reservation system directory
const AIRLINE_SYSTEM_DIR = '/Users/srinip/Desktop/airline_reservation_system';

export async function executePythonScript(scriptPath: string, args: string[] = []): Promise<string> {
  return new Promise((resolve, reject) => {
    const python = spawn('python3', [
      path.join(AIRLINE_SYSTEM_DIR, scriptPath),
      ...args
    ], {
      cwd: AIRLINE_SYSTEM_DIR,
    });

    let stdout = '';
    let stderr = '';

    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    python.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Python script exited with code ${code}: ${stderr}`));
      } else {
        resolve(stdout.trim());
      }
    });

    python.on('error', (error) => {
      reject(new Error(`Failed to execute Python script: ${error.message}`));
    });
  });
}

export async function searchFlights(
  departureCity: string,
  arrivalCity: string,
  departureDate: string
): Promise<Flight[]> {
  try {
    const result = await executePythonScript('scripts/search_flights.py', [
      departureCity,
      arrivalCity,
      departureDate.replace(/[\[\]"]/g, '')
    ]);

    if (!result || result.trim() === '[]' || result.trim() === 'null') {
      return [];
    }

    const parsed = JSON.parse(result);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Error searching flights:', error);
    throw new Error(`Failed to search flights: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function getFlightDetails(flightId: number): Promise<Flight | null> {
  try {
    const result = await executePythonScript('scripts/get_flight_details.py', [flightId.toString()]);

    if (!result || result.trim() === 'null' || result.trim() === 'None') {
      return null;
    }

    const parsed = JSON.parse(result.replace(/'/g, '"').replace(/True/g, 'true').replace(/False/g, 'false'));
    return parsed;
  } catch (error) {
    console.error('Error getting flight details:', error);
    throw new Error(`Failed to get flight details: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function createBooking(
  username: string,
  flightId: number,
  passengerName: string,
  passengerEmail: string
): Promise<Booking> {
  try {
    const result = await executePythonScript('scripts/create_booking.py', [
      username,
      flightId.toString(),
      passengerName,
      passengerEmail
    ]);

    if (!result) {
      throw new Error('No response from booking creation script');
    }

    const parsed = JSON.parse(result.replace(/'/g, '"').replace(/True/g, 'true').replace(/False/g, 'false'));
    return parsed;
  } catch (error) {
    console.error('Error creating booking:', error);
    throw new Error(`Failed to create booking: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function getUserBookings(username: string): Promise<Booking[]> {
  try {
    const result = await executePythonScript('scripts/get_user_bookings.py', [username]);

    if (!result || result.trim() === '[]' || result.trim() === 'null') {
      return [];
    }

    const parsed = JSON.parse(result);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Error getting user bookings:', error);
    throw new Error(`Failed to get user bookings: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function cancelBooking(bookingId: number): Promise<boolean> {
  try {
    const result = await executePythonScript('scripts/cancel_booking.py', [bookingId.toString()]);
    return result.toLowerCase() === 'true';
  } catch (error) {
    console.error('Error canceling booking:', error);
    throw new Error(`Failed to cancel booking: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
