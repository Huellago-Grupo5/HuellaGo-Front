import { configuredApiUrl } from './api-url';

describe('runtime API base URL', () => {
  const original = window.HUELLAGO_API_URL;
  afterEach(() => { window.HUELLAGO_API_URL = original; });

  it('uses the development backend fallback when the runtime config is empty', () => {
    window.HUELLAGO_API_URL = '';
    expect(configuredApiUrl('http://localhost:8081')).toBe('http://localhost:8081');
  });

  it('uses a configured AWS API URL without a trailing slash', () => {
    window.HUELLAGO_API_URL = 'https://api.huellago.example/';
    expect(configuredApiUrl('')).toBe('https://api.huellago.example');
  });

  it('keeps the production same-origin proxy when no runtime URL is configured', () => {
    window.HUELLAGO_API_URL = '';
    expect(configuredApiUrl('')).toBe('');
  });
});
