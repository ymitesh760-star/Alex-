import { Component, OnInit, computed, inject, signal, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpEventType } from '@angular/common/http';
import { DashboardShellComponent } from '../../shared/components/dashboard-shell.component';
import { AuthService } from '../../core/services/auth.service';
import { AssignmentItem, ClassroomApiService, ClassroomItem } from '../../core/services/classroom-api.service';

@Component({
  selector: 'app-assignments',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DashboardShellComponent],
  styleUrl: '../../shared/components/dashboard-shell.css',
  template: `
    <app-dashboard-shell
      title="Assignments"
      [showBack]="true"
      [navItems]="['All', 'Pending', 'SUBMITTED', 'GRADED']"
      [activeSection]="activeTab()"
      (sectionChange)="activeTab.set($event)">
      @if (notice()) {
        <div class="api-banner" style="background: var(--success-bg); color: var(--success-text);">{{ notice() }}</div>
      }
      @if (error()) {
        <div class="api-banner" style="background: var(--danger-bg); color: var(--danger-text);">{{ error() }}</div>
      }

      @if (isTeacher()) {
        <div class="split-layout">
          <section class="card">
            <h2 class="section-title">Published Assignments</h2>
            @if (loading()) {
              <div class="skeleton" style="height: 120px;"></div>
            } @else if (assignments().length === 0) {
              <div class="empty-state">No assignments published yet.</div>
            } @else {
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Class</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (a of assignments(); track a.id) {
                    <tr>
                      <td style="font-weight: 500;">{{ a.title }}</td>
                      <td>{{ a.className }}</td>
                      <td>{{ formatDeadline(a) }}</td>
                      <td><span class="badge badge-blue">{{ a.status || 'Published' }}</span></td>
                      <td>
                        <button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:0.78rem;" (click)="viewTeacherSubmissions(a)">
                          View Submissions
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>

          <section class="card">
            <h2 class="section-title">Create Assignment</h2>
            <form [formGroup]="form" (ngSubmit)="createAssignment()">
              <div style="margin-bottom: 10px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Class</label>
                <select formControlName="classId" style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);">
                  <option value="">Select class...</option>
                  @for (c of teacherClasses(); track c.id) {
                    <option [value]="c.id">{{ c.name }} ({{ c.code }})</option>
                  }
                </select>
              </div>
              <div style="margin-bottom: 10px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Title</label>
                <input type="text" formControlName="title" placeholder="Lab 1: Binary Search" style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
              </div>
              <div style="margin-bottom: 10px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Due Date</label>
                <input type="date" formControlName="dueDate" style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
              </div>
              <div style="margin-bottom: 10px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Due Time (Asia/Kolkata)</label>
                <input type="time" formControlName="dueTime" style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
              </div>
              <div style="margin-bottom: 10px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Maximum Marks</label>
                <input type="number" formControlName="maxMarks" min="1" style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary);" />
              </div>
              <div style="margin-bottom: 12px;">
                <label style="display:block; font-size:0.82rem; font-weight:600; margin-bottom:4px;">Instructions</label>
                <textarea rows="3" formControlName="instructions" placeholder="Describe requirements..." style="width:100%; padding:8px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary); font-family:inherit;"></textarea>
              </div>
              <div style="margin-bottom: 12px;">
                <label style="display:flex; align-items:center; gap:8px; font-size:0.85rem; cursor:pointer;">
                  <input type="checkbox" formControlName="allowLateSubmissions" />
                  Allow Late Submissions
                </label>
              </div>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn-secondary" [disabled]="submitting()" (click)="createAssignment('DRAFT')">
                  Save Draft
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="submitting()">
                  {{ submitting() ? 'Publishing...' : 'Publish Assignment' }}
                </button>
              </div>
            </form>
          </section>
        </div>

        @if (managingAssignment(); as managed) {
          <section class="card" style="margin-top: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px;">
              <div>
                <h2 class="section-title" style="margin-bottom:4px;">Submissions — {{ managed.title }}</h2>
                <div style="font-size:0.84rem; color:var(--text-secondary);">
                  Submitted: <strong>{{ teacherSubmittedCount() }}</strong> &bull;
                  Pending: <strong>{{ teacherPendingCount() }}</strong> &bull;
                  Total Enrolled: <strong>{{ teacherSubmissions().length }}</strong>
                </div>
              </div>
              <button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:0.78rem;" (click)="closeTeacherSubmissions()">Close</button>
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; justify-content:space-between; margin-bottom:12px;">
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                @for (f of ['All', 'Submitted', 'Pending', 'Late', 'Graded', 'Not Graded']; track f) {
                  <button type="button" class="btn" [class.btn-primary]="submissionFilter() === f" [class.btn-secondary]="submissionFilter() !== f" style="padding:4px 10px; font-size:0.78rem;" (click)="submissionFilter.set(f)">
                    {{ f }}
                  </button>
                }
              </div>
              <input type="text" [value]="submissionSearch()" (input)="submissionSearch.set($any($event.target).value)" placeholder="Search student name or email..." style="padding:5px 10px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); background:var(--bg-surface); color:var(--text-primary); font-size:0.82rem; min-width:220px;" />
            </div>

            @if (loadingSubmissions()) {
              <div class="skeleton" style="height: 100px;"></div>
            } @else if (filteredTeacherSubmissions().length === 0) {
              <div class="empty-state">No submissions match this filter.</div>
            } @else {
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Submitted At</th>
                    <th>File</th>
                    <th>Grade &amp; Feedback</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of filteredTeacherSubmissions(); track s.studentId) {
                    <tr>
                      <td>
                        <div style="font-weight:500;">{{ s.studentName }}</div>
                        <div style="font-size:0.78rem; color:var(--text-secondary);">{{ s.studentEmail }}</div>
                      </td>
                      <td><span class="badge badge-blue">{{ s.status }}</span></td>
                      <td>{{ s.submittedAt ? formatInstant(s.submittedAt) : '—' }}</td>
                      <td>
                        @if (s.fileName && s.id) {
                          <div style="font-size:0.82rem;">{{ s.fileName }} ({{ formatBytes(s.fileSize || 0) }})</div>
                          <button type="button" class="btn btn-secondary" style="padding:3px 8px; font-size:0.75rem; margin-top:4px;" (click)="downloadSubmissionAsTeacher(s)">
                            Download
                          </button>
                        } @else {
                          <span>—</span>
                        }
                      </td>
                      <td>
                        @if (s.id) {
                          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                            <input type="number" min="0" [max]="s.maxMarks || 100" [value]="s.grade ?? ''" #gradeInput placeholder="Marks" style="width:72px; padding:4px 6px; border:1px solid var(--border-strong); border-radius:var(--radius-sm);" />
                            <input type="text" [value]="s.feedback ?? ''" #feedbackInput placeholder="Feedback" style="width:140px; padding:4px 6px; border:1px solid var(--border-strong); border-radius:var(--radius-sm);" />
                            <button type="button" class="btn btn-primary" style="padding:4px 8px; font-size:0.75rem;" (click)="gradeAndReturn(s.id, gradeInput.value, feedbackInput.value)">
                              Grade &amp; Return
                            </button>
                          </div>
                        } @else {
                          <span>Not submitted</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        }
      } @else {
        <section class="card">
          <h2 class="section-title">My Assignments ({{ activeTab() }})</h2>
          @if (loading()) {
            <div class="skeleton" style="height: 120px;"></div>
          } @else if (filteredStudentAssignments().length === 0) {
            <div class="empty-state">No assignments in this view.</div>
          } @else {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Grade</th>
                  <th>Submit</th>
                </tr>
              </thead>
              <tbody>
                @for (a of filteredStudentAssignments(); track a.id) {
                  <tr>
                    <td style="font-weight: 500;">{{ a.title }}</td>
                    <td>{{ formatDeadline(a) }}</td>
                    <td>
                      <span class="badge badge-blue">{{ a.status || 'Pending' }}</span>
                      @if (a.overdue && a.status !== 'SUBMITTED' && a.status !== 'GRADED' && a.status !== 'LATE') {
                        <span class="badge badge-warning" style="margin-left:4px;">Overdue</span>
                      }
                    </td>
                    <td>{{ a.grade || '—' }}</td>
                    <td>
                      <button type="button" class="btn btn-secondary" style="padding: 5px 10px; font-size: 0.78rem;" (click)="openAssignment(a)">
                        {{ a.status === 'SUBMITTED' || a.status === 'GRADED' ? 'View / Resubmit' : 'Open' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>

        @if (selectedAssignment(); as current) {
          <section class="card" style="margin-top: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
              <div>
                <h2 class="section-title" style="margin-bottom:4px;">{{ current.title }}</h2>
                <div style="font-size:0.84rem; color:var(--text-secondary);">
                  Due {{ current.dueDate }} &bull; {{ current.maxMarks || 100 }} pts &bull;
                  <span class="badge badge-blue">{{ current.status || 'Pending' }}</span>
                </div>
              </div>
              <button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:0.78rem;" (click)="closeAssignment()">Close</button>
            </div>

            <p style="margin:12px 0; color:var(--text-primary); white-space:pre-line;">{{ current.instructions || 'No instructions provided.' }}</p>

            @if (current.grade) {
              <div class="alert alert-success" style="margin-bottom:12px;">
                Grade: <strong>{{ current.grade }}</strong>{{ current.feedback ? ' — ' + current.feedback : '' }}
              </div>
            }

            @if (current.fileName) {
              <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 12px; border:1px solid var(--border-strong); border-radius:var(--radius-sm); margin-bottom:12px; background:var(--bg-surface);">
                <div>
                  <div style="font-weight:600; font-size:0.88rem;">Submitted file: {{ current.fileName }}</div>
                  @if (current.fileSize) {
                    <div style="font-size:0.78rem; color:var(--text-secondary);">{{ formatBytes(current.fileSize) }}</div>
                  }
                </div>
                <button type="button" class="btn btn-secondary" style="padding:5px 10px; font-size:0.8rem;" (click)="downloadSubmittedFile(current)">
                  Download
                </button>
              </div>
            }

            <div style="position:relative; display:inline-block; margin-bottom:12px;">
              <button type="button" class="btn btn-secondary" (click)="toggleAddMenu()">
                + Add or Create
              </button>
              @if (showAddMenu()) {
                <div style="position:absolute; top:100%; left:0; margin-top:4px; min-width:180px; background:var(--bg-surface); border:1px solid var(--border-strong); border-radius:var(--radius-sm); box-shadow:0 4px 12px rgba(0,0,0,0.12); z-index:20;">
                  <button type="button" style="display:block; width:100%; text-align:left; padding:10px 12px; background:none; border:none; cursor:pointer; color:var(--text-primary); font-size:0.88rem;" (click)="triggerFilePicker()">
                    File upload
                  </button>
                </div>
              }
            </div>

            <input #fileInput type="file" hidden accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.jpg,.jpeg,.png,.py,.java,.c,.cpp,.js,.ts,.ipynb,.md" (change)="onFileSelected($event)" />

            @if (selectedFile(); as file) {
              <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 12px; border:1px dashed var(--border-strong); border-radius:var(--radius-sm); margin-bottom:12px;">
                <div>
                  <div style="font-weight:600; font-size:0.88rem;">{{ file.name }}</div>
                  <div style="font-size:0.78rem; color:var(--text-secondary);">{{ formatBytes(file.size) }}</div>
                </div>
                <button type="button" class="btn btn-secondary" style="padding:4px 10px; font-size:0.78rem;" (click)="removeSelectedFile()" [disabled]="uploading()">
                  Remove
                </button>
              </div>
            }

            @if (uploading()) {
              <div style="margin-bottom:12px;">
                <div style="font-size:0.82rem; margin-bottom:4px;">Uploading... {{ uploadProgress() }}%</div>
                <div style="height:6px; background:var(--border-strong); border-radius:4px; overflow:hidden;">
                  <div [style.width.%]="uploadProgress()" style="height:100%; background:var(--accent-primary, #2563eb); transition:width 0.15s;"></div>
                </div>
              </div>
            }

            <div>
              <button type="button" class="btn btn-primary" [disabled]="!selectedFile() || uploading()" (click)="submitSelectedFile(current.id)">
                {{ uploading() ? 'Submitting...' : (current.status === 'SUBMITTED' ? 'Resubmit' : 'Submit') }}
              </button>
            </div>
          </section>
        }
      }
    </app-dashboard-shell>
  `
})
export class AssignmentsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly api = inject(ClassroomApiService);
  private readonly fb = inject(FormBuilder);

  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  readonly activeTab = signal('All');
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly uploading = signal(false);
  readonly uploadProgress = signal(0);
  readonly showAddMenu = signal(false);
  readonly selectedAssignment = signal<any | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly notice = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly assignments = signal<AssignmentItem[]>([]);
  readonly teacherClasses = signal<ClassroomItem[]>([]);
  readonly managingAssignment = signal<AssignmentItem | null>(null);
  readonly teacherSubmissions = signal<any[]>([]);
  readonly loadingSubmissions = signal(false);
  readonly submissionFilter = signal('All');
  readonly submissionSearch = signal('');

  readonly teacherSubmittedCount = computed(() =>
    this.teacherSubmissions().filter((s) => s.status !== 'Pending').length
  );
  readonly teacherPendingCount = computed(() =>
    this.teacherSubmissions().filter((s) => s.status === 'Pending').length
  );
  readonly filteredTeacherSubmissions = computed(() => {
    const f = this.submissionFilter();
    const q = this.submissionSearch().trim().toLowerCase();
    return this.teacherSubmissions().filter((s) => {
      const status = (s.status || 'Pending').toUpperCase();
      const matchesFilter =
        f === 'All' ||
        (f === 'Not Graded' ? status !== 'GRADED' : status === f.toUpperCase());
      const matchesQuery =
        !q ||
        (s.studentName || '').toLowerCase().includes(q) ||
        (s.studentEmail || '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  });

  readonly isTeacher = computed(() => this.authService.currentUser()?.role === 'TEACHER');

  readonly filteredStudentAssignments = computed(() => {
    const tab = this.activeTab();
    if (tab === 'All') return this.assignments();
    return this.assignments().filter((a) => (a.status || 'Pending').toUpperCase() === tab.toUpperCase());
  });

  readonly form = this.fb.nonNullable.group({
    classId: ['', [Validators.required]],
    title: ['', [Validators.required]],
    dueDate: ['', [Validators.required]],
    dueTime: ['23:59', [Validators.required]],
    maxMarks: [100, [Validators.required, Validators.min(1)]],
    instructions: [''],
    allowLateSubmissions: [true]
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    if (this.isTeacher()) {
      this.api.getTeacherClasses().subscribe({ next: (c) => this.teacherClasses.set(c), error: () => {} });
      this.api.getTeacherAssignments().subscribe({
        next: (data) => {
          this.assignments.set(data);
          this.loading.set(false);
        },
        error: () => this.loading.set(false)
      });
    } else {
      this.api.getStudentAssignments().subscribe({
        next: (data) => {
          this.assignments.set(data);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(
            err.status === 401
              ? 'Your session has expired. Please sign out and sign in again.'
              : err.status === 403
                ? 'Access denied. Please ensure you are signed in with a Student account.'
                : err.error?.error || `Unable to load assignments (HTTP ${err.status}).`
          );
        }
      });
    }
  }

  createAssignment(status: 'PUBLISHED' | 'DRAFT' = 'PUBLISHED'): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.notice.set(null);
    const val = this.form.getRawValue();
    this.api
      .createTeacherAssignment({
        classId: Number(val.classId),
        title: val.title,
        dueDate: val.dueDate,
        dueTime: val.dueTime,
        maxMarks: Number(val.maxMarks) || 100,
        instructions: val.instructions,
        allowLateSubmissions: val.allowLateSubmissions,
        status
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.notice.set(
            status === 'DRAFT'
              ? `Draft "${created.title}" saved.`
              : `Assignment "${created.title}" published.`
          );
          this.form.reset({
            classId: '',
            title: '',
            dueDate: '',
            dueTime: '23:59',
            maxMarks: 100,
            instructions: '',
            allowLateSubmissions: true
          });
          this.loadData();
        },
        error: (err) => {
          this.submitting.set(false);
          this.error.set(err.error?.error || 'Failed to publish assignment.');
        }
      });
  }

  formatDeadline(a: AssignmentItem): string {
    if (a.dueAt) {
      try {
        return new Intl.DateTimeFormat('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Kolkata'
        }).format(new Date(a.dueAt));
      } catch {
        return a.dueDate;
      }
    }
    return a.dueDate;
  }

  openAssignment(assignment: any): void {
    this.selectedAssignment.set(assignment);
    this.selectedFile.set(null);
    this.showAddMenu.set(false);
    this.uploadProgress.set(0);
    this.error.set(null);
    this.notice.set(null);
  }

  closeAssignment(): void {
    this.selectedAssignment.set(null);
    this.selectedFile.set(null);
    this.showAddMenu.set(false);
  }

  toggleAddMenu(): void {
    this.showAddMenu.update((v) => !v);
  }

  triggerFilePicker(): void {
    this.showAddMenu.set(false);
    this.fileInput?.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      this.error.set('File must be under 25MB.');
      input.value = '';
      return;
    }
    this.error.set(null);
    this.selectedFile.set(file);
    input.value = '';
  }

  removeSelectedFile(): void {
    this.selectedFile.set(null);
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  submitSelectedFile(assignmentId: number): void {
    const file = this.selectedFile();
    if (!file || this.uploading()) return;
    if (!window.confirm(`Submit "${file.name}" for this assignment?`)) {
      return;
    }
    this.uploading.set(true);
    this.uploadProgress.set(0);
    this.error.set(null);
    this.notice.set(null);

    this.api.submitStudentAssignmentWithFile(assignmentId, '', file).subscribe({
      next: (event: any) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress.set(Math.round((100 * event.loaded) / event.total));
        } else if (event.type === HttpEventType.Response) {
          this.uploading.set(false);
          this.uploadProgress.set(100);
          this.selectedFile.set(null);
          this.notice.set(`File "${file.name}" uploaded and assignment submitted.`);
          this.loadData();
          const current = this.selectedAssignment();
          if (current && current.id === assignmentId) {
            this.selectedAssignment.set({
              ...current,
              status: 'SUBMITTED',
              fileName: file.name,
              fileSize: file.size
            });
          }
        }
      },
      error: (err) => {
        this.uploading.set(false);
        if (err.status === 401) {
          this.error.set('Your session has expired. Please sign out and sign in again.');
        } else if (err.status === 403) {
          this.error.set('You are not allowed to submit to this assignment');
        } else if (err.status === 413) {
          this.error.set('File is too large (max 25 MB)');
        } else if (err.status === 400) {
          this.error.set(err.error?.error || 'This file type is not allowed');
        } else if (err.status === 0) {
          this.error.set('Could not reach the server');
        } else {
          this.error.set('Something went wrong on the server, please try again');
        }
      }
    });
  }

  downloadSubmittedFile(assignment: any): void {
    this.api.downloadStudentSubmission(assignment.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = assignment.fileName || 'submission';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.error.set('Unable to download submitted file.')
    });
  }

  viewTeacherSubmissions(assignment: AssignmentItem): void {
    this.managingAssignment.set(assignment);
    this.loadingSubmissions.set(true);
    this.submissionFilter.set('All');
    this.error.set(null);
    this.api.getAssignmentSubmissions(assignment.id).subscribe({
      next: (rows) => {
        this.teacherSubmissions.set(rows);
        this.loadingSubmissions.set(false);
      },
      error: (err) => {
        this.loadingSubmissions.set(false);
        this.error.set(err.error?.error || 'Unable to load submissions.');
      }
    });
  }

  closeTeacherSubmissions(): void {
    this.managingAssignment.set(null);
    this.teacherSubmissions.set([]);
  }

  downloadSubmissionAsTeacher(sub: any): void {
    this.api.downloadTeacherSubmission(sub.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = sub.fileName || 'submission';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.error.set('Unable to download student submission.')
    });
  }

  gradeAndReturn(submissionId: number, gradeVal: string, feedback: string): void {
    const grade = Number(gradeVal);
    if (Number.isNaN(grade) || gradeVal.trim() === '') {
      this.error.set('Please enter valid numeric marks.');
      return;
    }
    this.error.set(null);
    this.notice.set(null);
    this.api.gradeSubmission(submissionId, grade, feedback).subscribe({
      next: () => {
        this.notice.set('Submission graded and returned to student.');
        const current = this.managingAssignment();
        if (current) {
          this.viewTeacherSubmissions(current);
        }
      },
      error: (err) => this.error.set(err.error?.error || 'Unable to grade submission.')
    });
  }

  formatInstant(iso: string): string {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }
}
