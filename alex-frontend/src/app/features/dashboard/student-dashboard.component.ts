import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DashboardShellComponent } from '../../shared/components/dashboard-shell.component';
import { AuthService } from '../../core/services/auth.service';
import {
  AnnouncementItem,
  AssignmentItem,
  ClassroomApiService,
  ClassroomItem
} from '../../core/services/classroom-api.service';

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DashboardShellComponent],
  styleUrl: '../../shared/components/dashboard-shell.css',
  template: `
    <app-dashboard-shell
      title="Student Workspace"
      [navItems]="navItems"
      [activeSection]="activeSection()"
      (sectionChange)="activeSection.set($event)"
      (searchChange)="searchQuery.set($event)">
      @if (apiNotice()) {
        <div class="api-banner">{{ apiNotice() }}</div>
      }

      <div class="hero-banner">
        <div>
          <span class="badge" style="background: rgba(255,255,255,0.14); color: #fff;">Fall Semester 2026</span>
          <h2 style="margin: 10px 0 4px; font-size: 1.5rem;">Welcome back, {{ authService.currentUser()?.fullName }}</h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 0.9rem;">
            {{ classes().length }} enrolled courses &bull; {{ assignments().length }} assignments tracked
          </p>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
          <input
            type="text"
            placeholder="Class code (e.g. ALEX-XXXXXX)"
            [value]="joinCode()"
            (input)="joinCode.set($any($event.target).value)"
            style="padding: 9px 12px; border: 1px solid rgba(255,255,255,0.2); border-radius: var(--radius-sm); background: rgba(255,255,255,0.08); color: #fff; font-size: 0.86rem;" />
          <button type="button" class="btn btn-primary" (click)="joinClass()" [disabled]="joining()">
            {{ joining() ? 'Joining...' : 'Join Class' }}
          </button>
          <a routerLink="/dashboard/assignments" class="btn btn-secondary">View Assignments</a>
        </div>
      </div>

      <div class="split-layout">
        <section class="card">
          <h2 class="section-title">Enrolled Courses</h2>
          @if (loading()) {
            <div class="skeleton" style="height: 110px;"></div>
          } @else if (filteredClasses().length === 0) {
            <div class="empty-state">No enrolled courses yet. Ask your teacher for a class code to join.</div>
          } @else {
            <div style="display: grid; gap: 12px;">
              @for (item of filteredClasses(); track item.id) {
                <div style="border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 14px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <a [routerLink]="['/dashboard/classroom', item.id]" style="font-weight: 600;">{{ item.name }}</a>
                    <span class="badge badge-blue">{{ item.code }}</span>
                  </div>
                  <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 4px;">
                    {{ item.teacherName || 'Assigned Faculty' }}
                  </div>
                  <div style="margin-top: 10px; height: 6px; background: var(--bg-subtle); border-radius: 999px; overflow: hidden;">
                    <div style="width: 65%; height: 100%; background: var(--blue-600);"></div>
                  </div>
                </div>
              }
            </div>
          }
        </section>

        <section class="card">
          <h2 class="section-title">Upcoming Assignments &amp; Grades</h2>
          @if (loading()) {
            <div class="skeleton" style="height: 110px;"></div>
          } @else if (assignments().length === 0) {
            <div class="empty-state">No upcoming assignments right now.</div>
          } @else {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                @for (task of assignments(); track task.id) {
                  <tr>
                    <td><a routerLink="/dashboard/assignments">{{ task.title }}</a></td>
                    <td>{{ task.dueDate }}</td>
                    <td><span class="badge badge-warning">{{ task.status || 'Pending' }}</span></td>
                    <td>{{ task.grade || '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
      </div>

      <div class="section-grid" style="margin-top: 20px;">
        <section class="card">
          <h2 class="section-title">Weekly Learning Activity</h2>
          <div style="display: flex; align-items: flex-end; gap: 12px; height: 110px; padding-top: 12px;">
            @for (day of weeklyActivity; track day.label) {
              <div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px;">
                <div [style.height.%]="day.pct" style="width: 100%; max-width: 28px; background: var(--blue-600); border-radius: 6px 6px 0 0; min-height: 8px;"></div>
                <span style="font-size: 0.74rem; color: var(--text-muted);">{{ day.label }}</span>
              </div>
            }
          </div>
        </section>

        <section class="card">
          <h2 class="section-title">Recent Announcements</h2>
          @if (announcements().length === 0) {
            <div class="empty-state">No recent announcements.</div>
          } @else {
            @for (note of announcements(); track note.id) {
              <div style="padding: 10px 0; border-bottom: 1px solid var(--border-subtle);">
                <strong>{{ note.title }}</strong>
                <p style="margin: 4px 0 0; color: var(--text-secondary); font-size: 0.86rem;">{{ note.content }}</p>
              </div>
            }
          }
        </section>
      </div>
    </app-dashboard-shell>
  `
})
export class StudentDashboardComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly api = inject(ClassroomApiService);

  readonly navItems = ['Overview', 'Courses', 'Assignments', 'Grades & Feedback', 'Announcements'];
  readonly activeSection = signal('Overview');
  readonly searchQuery = signal('');
  readonly joinCode = signal('');
  readonly joining = signal(false);
  readonly loading = signal(true);
  readonly apiNotice = signal<string | null>(null);

  readonly classes = signal<ClassroomItem[]>([]);
  readonly assignments = signal<AssignmentItem[]>([]);
  readonly announcements = signal<AnnouncementItem[]>([]);

  readonly filteredClasses = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.classes();
    return this.classes().filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q));
  });

  readonly weeklyActivity = [
    { label: 'Mon', pct: 35 },
    { label: 'Tue', pct: 60 },
    { label: 'Wed', pct: 45 },
    { label: 'Thu', pct: 80 },
    { label: 'Fri', pct: 55 },
    { label: 'Sat', pct: 25 },
    { label: 'Sun', pct: 20 }
  ];

  ngOnInit(): void {
    this.loadStudentData();
  }

  loadStudentData(): void {
    this.loading.set(true);
    this.api.getStudentClasses().subscribe({
      next: (data) => {
        this.classes.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.apiNotice.set(
          err.status === 404
            ? 'Student classroom endpoints (/api/v1/student/*) are not yet implemented on the backend.'
            : 'Unable to load student classroom data from the backend.'
        );
      }
    });

    this.api.getStudentAssignments().subscribe({
      next: (data) => this.assignments.set(data),
      error: (err) =>
        this.apiNotice.set(
          err.status === 401
            ? 'Your session has expired. Please sign out and sign in again.'
            : err.status === 403
              ? 'Access denied. Please ensure you are signed in with a Student account.'
              : err.error?.error || `Unable to load assignments (HTTP ${err.status}).`
        )
    });

    this.api.getStudentAnnouncements().subscribe({
      next: (data) => this.announcements.set(data),
      error: () => {}
    });
  }

  joinClass(): void {
    const code = this.joinCode().trim();
    if (!code || this.joining()) return;
    this.joining.set(true);
    this.apiNotice.set(null);
    this.api.joinStudentClass(code).subscribe({
      next: () => {
        this.joining.set(false);
        this.joinCode.set('');
        this.loadStudentData();
      },
      error: (err) => {
        this.joining.set(false);
        this.apiNotice.set(err.error?.error || 'Unable to join class with that code.');
      }
    });
  }
}
