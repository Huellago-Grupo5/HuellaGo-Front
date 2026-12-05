import { Component, HostListener, OnInit } from '@angular/core';
import { AppearanceService } from '../../services/appearance.service';

@Component({
  selector: 'app-home',
  standalone: false,
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  menuOpen = false;

  constructor(private readonly appearance: AppearanceService) {}

  ngOnInit(): void {
    this.appearance.load();
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  @HostListener('document:keydown.escape')
  closeMenuOnEscape(): void {
    this.closeMenu();
  }
}
