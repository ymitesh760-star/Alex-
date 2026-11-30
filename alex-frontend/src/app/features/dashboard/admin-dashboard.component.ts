import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardShellComponent } from '../../shared/components/dashboard-shell.component';
import { AdminOverview, ClassroomApiService } from '../../core/services/classroom-api.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, DashboardShellComponent],
  styleUrl: '../../shared/components/dashboard-shell.css',
  template: `
    <app-dashboard-shell
      title="Admin Console"
      [navItems]="navItems"
      [activeSection]="activeSection()"
      (sectionChange)="activeSection.set($event)"
      (searchChange)="searchQuery.set($event)">
      @if (apiNotice()) {
        <div class="api-banner">{{ apiNotice() }}</div>
      }

      <div class="stats-grid">
        <div class="card card-interactive">
          <div class="stat-label">Total Students</div>
          <div class="stat-value">{{ overview()?.totalStudents ?? 0 }}</div>
        </div>
        <div class="card card-interactive">
          <div class="stat-label">Total Teachers</div>
          <div class="stat-value">{{ overview()?.totalTeachers ?? 0 }}</div>
        </div>
        <div class="card card-interactive">
          <div class="stat-label">Active Classes</div>
          <div class="stat-value">{{ overview()?.activeClasses ?? 0 }}</div>
        </div>
      </div>

      <section class="card">
        <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px;">
          <h2 class="section-title" style="margin: 0;">User &amp; Role Management</h2>
          <div style="display: flex; gap: 8px;">
            @for (role of ['ALL', 'STUDENT', 'TEACHER', 'ADMIN']; track role) {
              <button
                type="button"
                class="btn"
                [class.btn-primary]="roleFilter() === role"
                [class.btn-secondary]="roleFilter() !== role"
                (click)="roleFilter.set(role)">
                {{ role }}
              </button>
            }
          </div>
        </div>

        @if (filteredUsers().length === 0) {
          <div class="empty-state">No matching user records found.</div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              @for (user of filteredUsers(); track user.id) {
                <tr>
                  <td>{{ user.fullName }}</td>
                  <td>{{ user.email }}</td>
                  <td>
                    <select
                      [value]="user.role"
                      (change)="changeRole(user.id, $any($event.target).value)"
                      style="padding: 4px 8px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font-size: 0.78rem;">
                      <option value="STUDENT">STUDENT</option>
                      <option value="TEACHER">TEACHER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td>
                    <span class="badge" [class.badge-success]="user.enabled" [class.badge-danger]="!user.enabled">
                      {{ user.enabled ? 'Active' : 'Disabled' }}
                    </span>
                  </td>
                  <td>
                    <button type="button" class="btn btn-secondary" style="padding: 4px 10px; font-size: 0.76rem;" (click)="toggleStatus(user.id)">
                      {{ user.enabled ? 'Disable' : 'Enable' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    </app-dashboard-shell>
  `
})
export class AdminDashboardComponent implements OnInit {
  private readonly api = inject(ClassroomApiService);

  readonly navItems = ['Platform Overview', 'User Management', 'Classes', 'Reports'];
  readonly activeSection = signal('Platform Overview');
  readonly searchQuery = signal('');
  readonly roleFilter = signal('ALL');
  readonly apiNotice = signal<string | null>(null);

  readonly overview = signal<AdminOverview | null>(null);
  readonly users = signal<Array<{ id: number; fullName: string; email: string; role: string; enabled: boolean }>>([]);

  readonly filteredUsers = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const role = this.roleFilter();
    return this.users().filter((u) => {
      const matchesRole = role === 'ALL' || u.role === role;
      const matchesQuery = !q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  });

  ngOnInit(): void {
    this.api.getAdminOverview().subscribe({
      next: (data) => this.overview.set(data),
      error: (err) => {
        this.apiNotice.set(
          err.status === 404
            ? 'Admin endpoints (/api/v1/admin/*) are not yet implemented on the backend.'
            : 'Unable to load admin overview from the backend.'
        );
      }
    });

    this.api.getAdminUsers().subscribe({
      next: (data) => this.users.set(data),
      error: () => {}
    });
  }

  toggleStatus(userId: number): void {
    this.api.toggleAdminUserStatus(userId).subscribe({
      next: (res) => {
        this.users.update((list) =>
          list.map((u) => (u.id === res.id ? { ...u, enabled: res.enabled } : u))
        );
      },
      error: () => this.apiNotice.set('Unable to update user status.')
    });
  }

  changeRole(userId: number, role: string): void {
    this.api.updateAdminUserRole(userId, role).subscribe({
      next: (res) => {
        this.users.update((list) =>
          list.map((u) => (u.id === res.id ? { ...u, role: res.role } : u))
        );
      },
      error: () => this.apiNotice.set('Unable to update user role.')
    });
  }
}
