import { configuredApiUrl } from './api-url';

export const environment = {
  production: false,
  apiUrl: configuredApiUrl('http://localhost:8081'),
};
