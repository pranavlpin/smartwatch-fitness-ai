export interface MockDevice {
  id: string;
  userId: string;
  deviceType: string;
  manufacturer: string | null;
  model: string | null;
  osVersion: string | null;
  lastSyncAt: Date | null;
  createdAt: Date;
}

let deviceCounter = 0;

/**
 * Create a mock device.
 */
export function createMockDevice(overrides: Partial<MockDevice> = {}): MockDevice {
  deviceCounter++;
  return {
    id: `device-${deviceCounter}`,
    userId: 'user-1',
    deviceType: 'smartwatch',
    manufacturer: 'Samsung',
    model: 'Galaxy Watch 6',
    osVersion: 'Wear OS 4',
    lastSyncAt: new Date('2025-06-14T20:00:00Z'),
    createdAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

/**
 * Create an Apple Watch device.
 */
export function createMockAppleWatch(overrides: Partial<MockDevice> = {}): MockDevice {
  return createMockDevice({
    deviceType: 'smartwatch',
    manufacturer: 'Apple',
    model: 'Apple Watch Series 9',
    osVersion: 'watchOS 10',
    ...overrides,
  });
}

/**
 * Create a Fitbit device.
 */
export function createMockFitbit(overrides: Partial<MockDevice> = {}): MockDevice {
  return createMockDevice({
    deviceType: 'fitness_tracker',
    manufacturer: 'Fitbit',
    model: 'Charge 6',
    osVersion: 'Fitbit OS 5',
    ...overrides,
  });
}
