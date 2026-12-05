import { configuredApiUrl } from './api-url';

export const environment = {
  production: true,
  // In production, serve Angular and proxy the Spring Boot paths through the same origin.
  // Development keeps using localhost:8081 in environment.ts.
  apiUrl: configuredApiUrl(''),
};
