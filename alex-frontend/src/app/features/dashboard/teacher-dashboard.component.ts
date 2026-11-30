import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DashboardShellComponent } from '../../shared/components/dashboard-shell.component';
import { IconComponent } from '../../shared/components/icon.component';
import { AssignmentItem, ClassroomApiService, ClassroomItem } from '../../core/services/classroom-api.service';

@Component({
  selector: 'app-teacher-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, DashboardShellComponent, IconComponent],
  styleUrl: '../../shared/components/dashboard-shell.css',
  template: `
    <app-dashboard-shell
      title="Faculty Workspace"
      [navItems]="navItems"
      [activeSection]="activeSection()"
      (sectionChange)="onNavChange($event)"
      (searchChange)="searchQuery.set($event)">
      @if (apiError()) {
        <div class="api-banner" style="background: var(--danger-bg); color: var(--danger-text); display: flex; justify-content: space-between; align-items: center; gap: 12px;">
          <span>{{ apiError() }}</span>
          <button type="button" class="btn btn-secondary" style="padding: 5px 10px; font-size: 0.78rem;" (click)="loadClasses()">
            <app-icon name="refresh" [size]="14" /> Retry
          </button>
        </div>
      }
      @if (successMessage()) {
        <div class="api-banner" style="background: var(--success-bg); color: var(--success-text);">
          {{ successMessage() }}
        </div>
      }

      <div class="stats-grid">
        <div class="card card-interactive fade-in">
          <div class="stat-label">Total Classes</div>
          <div class="stat-value">{{ classes().length }}</div>
        </div>
        <div class="card card-interactive fade-in">
          <div class="stat-label">Enrolled Students</div>
          <div class="stat-value">{{ totalStudents() }}</div>
        </div>
        <div class="card card-interactive fade-in">
          <div class="stat-label">Active Assignments</div>
          <div class="stat-value">{{ assignments().length }}</div>
        </div>
        <div class="card card-interactive fade-in">
          <div class="stat-label">Pending Grading</div>
          <div class="stat-value">0</div>
        </div>
      </div>

      <div class="section-grid">
        <section class="card">
          <h2 class="section-title">Create Class</h2>
          <form [formGroup]="classForm" (ngSubmit)="createClass()">
            <div style="margin-bottom: 12px;">
              <label for="className" style="display:block; font-size:0.84rem; font-weight:600; margin-bottom:6px;">
                Class Name
              </label>
              <input
                id="className"
                type="text"
                formControlName="name"
                placeholder="CS 301 - Data Structures"
                style="width:100%; padding:9px 12px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
              @if (classForm.controls.name.touched && classForm.controls.name.invalid) {
                <div style="margin-top:4px; font-size:0.78rem; color:var(--danger-text);">
                  Class name is required (max 120 characters).
                </div>
              }
            </div>
            <div style="margin-bottom: 14px;">
              <label for="classDesc" style="display:block; font-size:0.84rem; font-weight:600; margin-bottom:6px;">
                Description
              </label>
              <input
                id="classDesc"
                type="text"
                formControlName="description"
                placeholder="Fall Semester"
                style="width:100%; padding:9px 12px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 10px;">
              <button type="submit" class="btn btn-primary" [disabled]="creating()">
                <app-icon name="plus" [size]="16" />
                {{ creating() ? 'Creating...' : 'Create Class' }}
              </button>
              <a routerLink="/dashboard/assignments" class="btn btn-secondary">Manage Assignments</a>
            </div>
          </form>
        </section>

        <section class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
            <h2 class="section-title" style="margin: 0;">My Classes</h2>
            <span class="badge badge-blue">{{ sortedClasses().length }} total</span>
          </div>
          @if (loadingClasses()) {
            <div class="skeleton" style="height: 130px;"></div>
          } @else if (sortedClasses().length === 0) {
            <div class="empty-state">No classes match your filter. Use the form to create a new class.</div>
          } @else {
            <div style="overflow-x: auto;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="cursor: pointer;" (click)="toggleSort('name')">Class Name</th>
                    <th style="cursor: pointer;" (click)="toggleSort('code')">Class Code</th>
                    <th style="cursor: pointer;" (click)="toggleSort('studentCount')">Students</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (cls of sortedClasses(); track cls.id) {
                    <tr>
                      <td style="font-weight: 500;">{{ cls.name }}</td>
                      <td>
                        <div style="display: inline-flex; align-items: center; gap: 6px;">
                          <span class="badge badge-blue">{{ cls.code }}</span>
                          <button
                            type="button"
                            class="icon-btn"
                            style="width: 26px; height: 26px;"
                            (click)="copyCode(cls.code)"
                            [title]="copiedCode() === cls.code ? 'Copied!' : 'Copy class code'">
                            <app-icon [name]="copiedCode() === cls.code ? 'check' : 'copy'" [size]="13" />
                          </button>
                        </div>
                      </td>
                      <td>{{ cls.studentCount ?? 0 }}</td>
                      <td><a [routerLink]="['/dashboard/classroom', cls.id]">Manage</a></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      </div>

      <div class="section-grid" style="margin-top: 20px;">
        <section class="card">
          <h2 class="section-title">Recent Activity</h2>
          @if (classes().length === 0) {
            <div class="empty-state">No recent classroom activity yet.</div>
          } @else {
            @for (cls of classes().slice(0, 4); track cls.id) {
              <div style="padding: 10px 0; border-bottom: 1px solid var(--border-subtle); display: flex; justify-content: space-between; font-size: 0.86rem;">
                <span>Created class <strong>{{ cls.name }}</strong></span>
                <span class="badge badge-blue">{{ cls.code }}</span>
              </div>
            }
          }
        </section>

        <section class="card">
          <h2 class="section-title">Upcoming Deadlines</h2>
          @if (assignments().length === 0) {
            <div class="empty-state">No upcoming assignment deadlines.</div>
          } @else {
            @for (task of assignments().slice(0, 4); track task.id) {
              <div style="padding: 10px 0; border-bottom: 1px solid var(--border-subtle); display: flex; justify-content: space-between; font-size: 0.86rem;">
                <span>{{ task.title }}</span>
                <span class="badge badge-warning">{{ task.dueDate }}</span>
              </div>
            }
          }
        </section>
      </div>
    </app-dashboard-shell>
  `
})
export class TeacherDashboardComponent implements OnInit {
  private readonly api = inject(ClassroomApiService);
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);

  readonly navItems = ['My Classes', 'Create Class', 'Assignments', 'Submissions', 'Announcements'];
  readonly activeSection = signal('My Classes');
  readonly searchQuery = signal('');
  readonly sortKey = signal<'name' | 'code' | 'studentCount'>('name');
  readonly sortAsc = signal(true);
  readonly copiedCode = signal<string | null>(null);
  readonly loadingClasses = signal(true);
  readonly creating = signal(false);
  readonly apiError = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly classes = signal<ClassroomItem[]>([]);
  readonly assignments = signal<AssignmentItem[]>([]);

  readonly sortedClasses = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const key = this.sortKey();
    const asc = this.sortAsc();
    return this.classes()
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
      .sort((a, b) => {
        const av = key === 'studentCount' ? (a.studentCount ?? 0) : a[key].toLowerCase();
        const bv = key === 'studentCount' ? (b.studentCount ?? 0) : b[key].toLowerCase();
        if (av < bv) return asc ? -1 : 1;
        if (av > bv) return asc ? 1 : -1;
        return 0;
      });
  });

  readonly totalStudents = computed(() =>
    this.classes().reduce((sum, c) => sum + (c.studentCount ?? 0), 0)
  );

  readonly classForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', [Validators.maxLength(500)]]
  });

  ngOnInit(): void {
    this.loadClasses();
    this.api.getTeacherAssignments().subscribe({
      next: (data) => this.assignments.set(data),
      error: () => {}
    });
  }

  onNavChange(item: string): void {
    this.activeSection.set(item);
    if (item === 'Assignments' || item === 'Submissions') {
      this.router.navigate(['/dashboard/assignments']);
    }
  }

  toggleSort(key: 'name' | 'code' | 'studentCount'): void {
    if (this.sortKey() === key) {
      this.sortAsc.set(!this.sortAsc());
    } else {
      this.sortKey.set(key);
      this.sortAsc.set(true);
    }
  }

  copyCode(code: string): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      this.copiedCode.set(code);
      setTimeout(() => this.copiedCode.set(null), 1500);
    }
  }

  loadClasses(): void {
    this.loadingClasses.set(true);
    this.apiError.set(null);
    this.api.getTeacherClasses().subscribe({
      next: (data) => {
        this.classes.set(data);
        this.loadingClasses.set(false);
      },
      error: (err) => {
        this.loadingClasses.set(false);
        this.apiError.set(
          err.status === 0
            ? 'Backend server is unreachable. Please try again in a moment.'
            : err.error?.error || 'Unable to load your classes.'
        );
      }
    });
  }

  createClass(): void {
    if (this.classForm.invalid) {
      this.classForm.markAllAsTouched();
      return;
    }

    this.creating.set(true);
    this.apiError.set(null);
    this.successMessage.set(null);

    this.api.createTeacherClass(this.classForm.getRawValue()).subscribe({
      next: (created) => {
        this.creating.set(false);
        this.successMessage.set(`Class "${created.name}" created with code ${created.code}.`);
        this.classForm.reset();
        this.loadClasses();
      },
      error: (err) => {
        this.creating.set(false);
        this.apiError.set(
          err.status === 0
            ? 'Backend server is unreachable. Please try again in a moment.'
            : err.error?.error || 'Failed to create class.'
        );
      }
    });
  }
}
