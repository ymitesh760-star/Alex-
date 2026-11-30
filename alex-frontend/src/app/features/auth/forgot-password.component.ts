import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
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
          <h1>Account Recovery</h1>
          <p>Request a password reset link for your ALEX classroom account.</p>
        </div>
        <div class="brand-footer">ALEX Security &amp; Identity</div>
      </section>

      <section class="auth-form-panel">
        <div class="auth-card">
          <h2>Forgot password</h2>
          <p class="auth-subtitle">Enter your registered email to request a reset.</p>

          @if (statusMessage()) {
            <div class="alert-info">{{ statusMessage() }}</div>
          }
          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label for="email">Email address</label>
              <input id="email" type="email" class="form-control" formControlName="email" placeholder="you@alex.edu" />
            </div>

            <button type="submit" class="btn btn-primary full-width" [disabled]="loading()">
              {{ loading() ? 'Sending request...' : 'Send reset link' }}
            </button>
          </form>

          <div class="auth-links">
            <a routerLink="/login">Back to Sign in</a>
          </div>
        </div>
      </section>
    </div>
  `
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  readonly loading = signal(false);
  readonly statusMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.statusMessage.set(null);
    this.errorMessage.set(null);

    this.authService.forgotPassword(this.form.getRawValue().email).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.statusMessage.set(res.message || 'Password reset instructions sent.');
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 404 || err.status === 501) {
          this.errorMessage.set('Password reset endpoint (/api/v1/auth/forgot-password) is not yet enabled on the backend.');
        } else if (err.status === 0) {
          this.errorMessage.set('Backend server is unreachable. Please try again in a moment.');
        } else {
          this.errorMessage.set(err.error?.error || 'Unable to process password reset request.');
        }
      }
    });
  }
}
