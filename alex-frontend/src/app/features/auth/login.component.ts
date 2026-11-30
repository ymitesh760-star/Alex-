import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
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
          <h1>Smart Classroom Learning &amp; Management</h1>
          <p>
            Organize courses, assignments, grading, and classroom announcements in one unified academic workspace.
          </p>
        </div>
        <div class="brand-footer">ALEX Education Platform &bull; Spring Boot + Angular</div>
      </section>

      <section class="auth-form-panel">
        <div class="auth-card">
          <h2>Sign in to ALEX</h2>
          <p class="auth-subtitle">Enter your institutional email and password.</p>

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label for="email">Email address</label>
              <input id="email" type="email" class="form-control" formControlName="email" placeholder="you@alex.edu" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <div class="field-error">Please enter a valid email address.</div>
              }
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input id="password" type="password" class="form-control" formControlName="password" placeholder="••••••••" />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <div class="field-error">Password is required.</div>
              }
            </div>

            <button type="submit" class="btn btn-primary full-width" [disabled]="loading()">
              {{ loading() ? 'Signing in...' : 'Sign in' }}
            </button>
          </form>

          <div class="auth-links">
            <a routerLink="/forgot-password">Forgot password?</a>
            <span>
              New student? <a routerLink="/register/student">Create student account</a>
            </span>
            <span>
              Faculty member? <a routerLink="/register/teacher">Create teacher account</a>
            </span>
          </div>
        </div>
      </section>
    </div>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.router.navigate([this.authService.getDashboardRoute(res.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 0) {
          this.errorMessage.set('Backend server is unreachable. Please try again in a moment.');
        } else {
          this.errorMessage.set(err.error?.error || 'Invalid email or password.');
        }
      }
    });
  }
}
