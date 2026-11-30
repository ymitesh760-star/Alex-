import { Component, EventEmitter, HostListener, Input, Output, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, Location, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from './icon.component';
import { AiAssistantComponent } from './ai-assistant.component';

@Component({
  selector: 'app-dashboard-shell',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent, AiAssistantComponent],
  styleUrl: './dashboard-shell.css',
  template: `
    <div class="shell">
      <header class="topbar">
        <div class="brand-left">
          <button type="button" class="mobile-menu-btn" (click)="mobileOpen.set(!mobileOpen())" aria-label="Menu">
            <app-icon name="menu" [size]="18" />
          </button>
          @if (showBack) {
            <button type="button" class="btn btn-secondary" style="padding: 5px 10px; font-size: 0.78rem;" (click)="goBack()">
              <app-icon name="chevron-left" [size]="14" /> Back
            </button>
          }
          <span class="sidebar-logo">A</span>
          <span>ALEX</span>
        </div>

        <nav class="nav-strip" aria-label="Workspace navigation">
          @for (item of navItems; track item) {
            <button
              type="button"
              class="nav-pill"
              [class.active]="activeSection === item"
              (click)="selectSection(item)">
              {{ item }}
            </button>
          }
          <a routerLink="/dashboard/ai" class="nav-pill" style="text-decoration: none;">ALEX AI</a>
          <a routerLink="/software-engineering-lab" class="nav-pill" style="text-decoration: none;">Software Engineering Lab</a>
        </nav>

        <div class="topbar-actions">
          <div class="search-box">
            <app-icon name="search" [size]="15" />
            <input
              type="search"
              placeholder="Search..."
              (input)="searchChange.emit($any($event.target).value)" />
          </div>

          <button
            type="button"
            class="icon-btn"
            (click)="paletteOpen.set(true)"
            title="Command Palette (Cmd/Ctrl + K)">
            <app-icon name="command" [size]="15" />
          </button>

          <button type="button" class="icon-btn" (click)="toggleTheme()" title="Toggle theme">
            <app-icon [name]="darkMode() ? 'sun' : 'moon'" [size]="15" />
          </button>

          <div class="dropdown-wrap">
            <button type="button" class="icon-btn" (click)="notifOpen.set(!notifOpen()); profileOpen.set(false)" title="Notifications">
              <app-icon name="bell" [size]="15" />
              <span class="unread-dot"></span>
            </button>
            @if (notifOpen()) {
              <div class="dropdown-menu fade-in">
                <div style="font-weight: 600; font-size: 0.86rem; margin-bottom: 6px;">Notifications</div>
                <div style="font-size: 0.82rem; color: var(--text-muted);">
                  You are caught up. New class updates and grades will appear here.
                </div>
              </div>
            }
          </div>

          <div class="dropdown-wrap">
            <button type="button" class="profile-btn" (click)="profileOpen.set(!profileOpen()); notifOpen.set(false)">
              <span class="avatar">{{ initials() }}</span>
              <span>{{ authService.currentUser()?.fullName }}</span>
            </button>
            @if (profileOpen()) {
              <div class="dropdown-menu fade-in" style="width: 210px;">
                <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 10px;">
                  {{ authService.currentUser()?.email }}
                </div>
                <button type="button" class="btn btn-secondary" style="width: 100%;" (click)="logout()">
                  Sign out
                </button>
              </div>
            }
          </div>
        </div>
      </header>

      @if (mobileOpen()) {
        <div class="card fade-in" style="margin: 12px 18px 0; display: flex; flex-wrap: wrap; gap: 8px;">
          @for (item of navItems; track item) {
            <button
              type="button"
              class="btn"
              [class.btn-primary]="activeSection === item"
              [class.btn-secondary]="activeSection !== item"
              (click)="selectSection(item)">
              {{ item }}
            </button>
          }
          <a routerLink="/dashboard/ai" class="btn btn-secondary">ALEX AI</a>
          <a routerLink="/software-engineering-lab" class="btn btn-secondary">SE Lab</a>
        </div>
      }

      <main class="content fade-in">
        <ng-content />
      </main>
    </div>

    <app-ai-assistant />

    @if (paletteOpen()) {
      <div
        style="position: fixed; inset: 0; background: rgba(16, 20, 38, 0.6); z-index: 100; display: grid; place-items: start center; padding-top: 12vh;"
        (click)="paletteOpen.set(false)">
        <div class="card fade-in" style="width: min(500px, 92vw); padding: 16px;" (click)="$event.stopPropagation()">
          <div style="display: flex; align-items: center; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid var(--border-subtle);">
            <app-icon name="search" [size]="16" />
            <input
              type="text"
              placeholder="Jump to section..."
              style="border: none; background: transparent; width: 100%; outline: none; color: var(--text-primary); font-size: 0.92rem;"
              (input)="paletteQuery.set($any($event.target).value)"
              autofocus />
            <button type="button" class="btn btn-secondary" style="padding: 4px 8px; font-size: 0.75rem;" (click)="paletteOpen.set(false)">ESC</button>
          </div>
          <div style="margin-top: 10px; display: flex; flex-direction: column; gap: 4px;">
            @for (item of filteredCommands(); track item) {
              <button
                type="button"
                class="btn btn-secondary"
                style="justify-content: flex-start;"
                (click)="selectSection(item); paletteOpen.set(false)">
                {{ item }}
              </button>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class DashboardShellComponent {
  readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  @Input({ required: true }) title = '';
  @Input({ required: true }) navItems: string[] = [];
  @Input() activeSection = '';
  @Input() showBack = false;
  @Output() sectionChange = new EventEmitter<string>();
  @Output() searchChange = new EventEmitter<string>();

  readonly mobileOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly profileOpen = signal(false);
  readonly darkMode = signal(false);
  readonly paletteOpen = signal(false);
  readonly paletteQuery = signal('');

  readonly filteredCommands = computed(() => {
    const q = this.paletteQuery().trim().toLowerCase();
    return this.navItems.filter((item) => !q || item.toLowerCase().includes(q));
  });

  @HostListener('window:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.paletteOpen.set(!this.paletteOpen());
    } else if (event.key === 'Escape' && this.paletteOpen()) {
      this.paletteOpen.set(false);
    }
  }

  initials(): string {
    const name = this.authService.currentUser()?.fullName || 'A';
    return name
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  toggleTheme(): void {
    const next = !this.darkMode();
    this.darkMode.set(next);
    if (isPlatformBrowser(this.platformId)) {
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    }
  }

  selectSection(item: string): void {
    this.sectionChange.emit(item);
    this.mobileOpen.set(false);
  }

  logout(): void {
    this.authService.logout();
  }

  goBack(): void {
    if (isPlatformBrowser(this.platformId) && window.history.length > 1) {
      this.location.back();
    } else {
      const role = this.authService.currentUser()?.role ?? 'STUDENT';
      this.router.navigate([this.authService.getDashboardRoute(role)]);
    }
  }
}
