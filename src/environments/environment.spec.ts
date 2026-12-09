import { environment } from './environment';

describe('environment', () => {
  it('define apiUrl', () => {
    expect(environment.apiUrl).toBeTruthy();
  });
});
