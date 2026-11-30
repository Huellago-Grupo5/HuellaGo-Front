import { HttpErrorResponse } from '@angular/common/http';
import { locationError, requestError, validCoordinates } from './ambiente-ui';

describe('environmental UI helpers', () => {
  it('validates coordinate boundaries', () => {
    expect(validCoordinates(-90, 180)).toBe(true);
    expect(validCoordinates(90.01, 0)).toBe(false);
    expect(validCoordinates(Number.NaN, 0)).toBe(false);
  });

  it('distinguishes location and provider errors', () => {
    expect(locationError({ code: 1 } as GeolocationPositionError)).toBe('locationDenied');
    expect(locationError({ code: 3 } as GeolocationPositionError)).toBe('locationTimeout');
    expect(requestError(new HttpErrorResponse({ status: 429 }))).toBe('limitReached');
    expect(requestError(new HttpErrorResponse({ status: 502 }))).toBe('serviceUnavailable');
    expect(requestError(new HttpErrorResponse({ status: 0 }))).toBe('connectionError');
  });
});
