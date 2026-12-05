import { TestBed } from '@angular/core/testing';
import { AppearanceService } from '../../services/appearance.service';
import { Home } from './home';

describe('Home landing page', () => {
  const appearance = { load: vi.fn() };

  beforeEach(async () => {
    appearance.load.mockReset();
    await TestBed.configureTestingModule({
      declarations: [Home],
      providers: [{ provide: AppearanceService, useValue: appearance }],
    }).overrideComponent(Home, { set: { template: '' } }).compileComponents();
  });

  it('restores the saved appearance when the public landing is opened directly', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    expect(appearance.load).toHaveBeenCalledOnce();
  });

  it('opens and closes the mobile navigation, including Escape handling', () => {
    const component = TestBed.createComponent(Home).componentInstance;
    expect(component.menuOpen).toBe(false);
    component.toggleMenu();
    expect(component.menuOpen).toBe(true);
    component.closeMenuOnEscape();
    expect(component.menuOpen).toBe(false);
  });
});
