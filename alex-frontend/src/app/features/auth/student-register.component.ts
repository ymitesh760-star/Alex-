import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-student-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  styleUrl: './auth.css',
  template: `
    <div class="auth-shell fade-in">
      <section class="auth-brand-panel">
        <div class="brand-mark">
          <span class="brand-badge">A</span>
          <span>ALEX</span>
        </div>
        <div class="brand-copy">
          <h1>Student Registration</h1>
          <p>Join your classes, access learning materials, submit assignments, and track grades in real time.</p>
        </div>
        <div class="brand-footer">ALEX Student Portal</div>
      </section>

      <section class="auth-form-panel">
        <div class="auth-card">
          <h2>Create student account</h2>
          <p class="auth-subtitle">Register with your academic email address.</p>

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label for="fullName">Full name</label>
              <input id="fullName" type="text" class="form-control" formControlName="fullName" placeholder="Aarav Sharma" />
              @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
                <div class="field-error">Full name is required (max 100 characters).</div>
              }
            </div>

            <div class="form-group">
              <label for="email">Email address</label>
              <input id="email" type="email" class="form-control" formControlName="email" placeholder="student@alex.edu" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <div class="field-error">Please enter a valid academic email address.</div>
              }
            </div>

            <div class="form-group">
              <label for="password">Password (min 8 characters)</label>
              <input id="password" type="password" class="form-control" formControlName="password" placeholder="••••••••" />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <div class="field-error">Password must be at least 8 characters.</div>
              }
            </div>

            <button type="submit" class="btn btn-primary full-width" [disabled]="loading()">
              {{ loading() ? 'Creating account...' : 'Register as Student' }}
            </button>
          </form>

          <div class="auth-links">
            <span>Already have an account? <a routerLink="/login">Sign in</a></span>
            <span>Are you a teacher? <a routerLink="/register/teacher">Register as Teacher</a></span>
          </div>
        </div>
      </section>
    </div>
  `
})
export class StudentRegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  onSubmit(): void {
    if (this.loading()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.register({ ...this.form.getRawValue(), role: 'STUDENT' }).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 0) {
          this.errorMessage.set('Backend server is unreachable. Please try again in a moment.');
          return;
        }
        const details = err.error?.details;
        if (details && typeof details === 'object') {
          const firstDetail = Object.values(details)[0];
          this.errorMessage.set(String(firstDetail));
          return;
        }
        this.errorMessage.set(err.error?.error || 'Registration failed.');
      }
    });
  }
}
