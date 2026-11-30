import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DashboardShellComponent } from '../../shared/components/dashboard-shell.component';
import { ClassroomApiService } from '../../core/services/classroom-api.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-classroom-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, DashboardShellComponent],
  styleUrl: '../../shared/components/dashboard-shell.css',
  template: `
    <app-dashboard-shell
      title="Classroom"
      [showBack]="true"
      [navItems]="['Stream', 'Classwork', 'People']"
      [activeSection]="activeTab()"
      (sectionChange)="activeTab.set($event)">
      @if (error()) {
        <div class="api-banner" style="background: var(--danger-bg); color: var(--danger-text);">{{ error() }}</div>
      }
      @if (notice()) {
        <div class="api-banner" style="background: var(--success-bg); color: var(--success-text);">{{ notice() }}</div>
      }

      <div class="hero-banner">
        <div>
          <span class="badge" style="background: rgba(255,255,255,0.16); color: #fff;">
            {{ overview()?.code || 'Class #' + classId() }}
          </span>
          <h2 style="margin: 10px 0 4px; font-size: 1.5rem;">{{ overview()?.name || 'Classroom Workspace' }}</h2>
          <p style="margin: 0; color: #cbd5e1; font-size: 0.9rem;">
            Faculty: {{ overview()?.teacherName || 'Assigned Faculty' }}
            @if (overview()?.description) {
              &bull; {{ overview()?.description }}
            }
          </p>
        </div>
        <a routerLink="/dashboard/assignments" class="btn btn-primary">Open Assignments</a>
      </div>

      @if (loading()) {
        <div class="skeleton" style="height: 160px;"></div>
      } @else if (activeTab() === 'Stream') {
        <section class="card">
          <h2 class="section-title">Course Stream &amp; Announcements</h2>
          @if ((overview()?.announcements?.length || 0) === 0) {
            <div class="empty-state">No announcements posted in this classroom yet.</div>
          } @else {
            @for (a of overview()?.announcements; track a.id) {
              <div style="padding: 12px 0; border-bottom: 1px solid var(--border-subtle);">
                <strong>{{ a.title }}</strong>
                <p style="margin: 4px 0 0; color: var(--text-secondary); font-size: 0.88rem;">{{ a.content }}</p>
              </div>
            }
          }
        </section>
      } @else if (activeTab() === 'Classwork') {
        <div class="split-layout">
          <section class="card">
            <h2 class="section-title">Learning Materials &amp; Assignments</h2>
            @if ((overview()?.materials?.length || 0) === 0 && (overview()?.assignments?.length || 0) === 0) {
              <div class="empty-state">No materials or assignments uploaded yet.</div>
            } @else {
              @for (m of overview()?.materials; track m.id) {
                <div style="padding: 10px 0; border-bottom: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                  <div>
                    <strong>{{ m.title }}</strong>
                    <div style="font-size: 0.78rem; color: var(--text-muted);">{{ m.fileName }}</div>
                  </div>
                  <a
                    [href]="'http://localhost:8080/api/v1/classes/' + classId() + '/materials/' + m.id + '/download'"
                    target="_blank"
                    class="btn btn-secondary"
                    style="padding: 5px 10px; font-size: 0.78rem;">
                    Download
                  </a>
                </div>
              }
              @for (a of overview()?.assignments; track a.id) {
                <div style="padding: 10px 0; border-bottom: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center;">
                  <span><strong>Assignment:</strong> {{ a.title }}</span>
                  <span class="badge badge-warning">Due {{ a.dueDate }}</span>
                </div>
              }
            }
          </section>

          @if (isTeacher()) {
            <section class="card">
              <h2 class="section-title">Upload Learning Material</h2>
              <div style="margin-bottom: 10px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Title</label>
                <input
                  type="text"
                  [value]="materialTitle()"
                  (input)="materialTitle.set($any($event.target).value)"
                  placeholder="Lecture 1 Slides"
                  style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
              </div>
              <div style="margin-bottom: 12px;">
                <input type="file" (change)="onFileSelected($event)" />
              </div>
              <button type="button" class="btn btn-primary" [disabled]="uploading() || !selectedFile()" (click)="uploadMaterial()">
                {{ uploading() ? 'Uploading...' : 'Upload Material' }}
              </button>
            </section>
          }
        </div>
      } @else {
        <section class="card">
          <h2 class="section-title">People &amp; Roster</h2>
          @if ((overview()?.students?.length || 0) === 0) {
            <div class="empty-state">No students enrolled in this class yet.</div>
          } @else {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                @for (s of overview()?.students; track s.id) {
                  <tr>
                    <td>{{ s.fullName }}</td>
                    <td>{{ s.email }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
      }
    </app-dashboard-shell>
  `
})
export class ClassroomDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ClassroomApiService);
  private readonly authService = inject(AuthService);

  readonly classId = signal('');
  readonly activeTab = signal('Stream');
  readonly loading = signal(true);
  readonly uploading = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly overview = signal<any>(null);
  readonly materialTitle = signal('');
  readonly selectedFile = signal<File | null>(null);

  readonly isTeacher = computed(() => this.authService.currentUser()?.role === 'TEACHER');

  ngOnInit(): void {
    this.classId.set(this.route.snapshot.paramMap.get('id') || '1');
    this.loadOverview();
  }

  loadOverview(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getClassroomOverview(this.classId()).subscribe({
      next: (data) => {
        this.overview.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.error || 'Unable to load classroom details.');
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile.set(input.files?.[0] ?? null);
  }

  uploadMaterial(): void {
    const file = this.selectedFile();
    if (!file || this.uploading()) return;
    this.uploading.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.uploadClassroomMaterial(this.classId(), this.materialTitle() || file.name, file).subscribe({
      next: () => {
        this.uploading.set(false);
        this.materialTitle.set('');
        this.selectedFile.set(null);
        this.notice.set('Learning material uploaded successfully.');
        this.loadOverview();
      },
      error: (err) => {
        this.uploading.set(false);
        this.error.set(err.error?.error || 'Failed to upload learning material.');
      }
    });
  }
}
