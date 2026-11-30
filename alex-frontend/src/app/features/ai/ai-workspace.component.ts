import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../core/config/api.config';
import { DashboardShellComponent } from '../../shared/components/dashboard-shell.component';
import { AuthService } from '../../core/services/auth.service';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

@Component({
  selector: 'app-ai-workspace',
  standalone: true,
  imports: [CommonModule, DashboardShellComponent],
  styleUrl: '../../shared/components/dashboard-shell.css',
  template: `
    <app-dashboard-shell
      title="ALEX AI"
      [showBack]="true"
      [navItems]="['Chat', 'Study Prompts', 'History']"
      [activeSection]="activeTab()"
      (sectionChange)="activeTab.set($event)">
      <div class="card" style="display: flex; flex-direction: column; height: calc(100vh - 140px); padding: 0; overflow: hidden;">
        <div style="padding: 16px 20px; border-bottom: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h2 style="margin: 0; font-size: 1.05rem;">ALEX AI — Your Intelligent Learning Companion</h2>
            <p style="margin: 2px 0 0; font-size: 0.82rem; color: var(--text-muted);">Powered by Google Gemini</p>
          </div>
          <button type="button" class="btn btn-secondary" (click)="clearChat()">Clear Conversation</button>
        </div>

        <div style="flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 12px;">
          @if (messages().length === 0) {
            <div style="max-width: 640px; margin: 24px auto; text-align: center;">
              <h3 style="margin: 0 0 8px;">How can ALEX AI help you today?</h3>
              <p style="color: var(--text-muted); font-size: 0.9rem; margin: 0 0 18px;">
                Ask about algorithms, Java, SQL, debugging, exam prep, or lesson planning.
              </p>
              <div style="display: grid; gap: 8px;">
                @for (q of suggestedQuestions(); track q) {
                  <button type="button" class="btn btn-secondary" (click)="send(q)">{{ q }}</button>
                }
              </div>
            </div>
          }

          @for (msg of messages(); track $index) {
            <div
              [style.align-self]="msg.role === 'user' ? 'flex-end' : 'flex-start'"
              [style.background]="msg.role === 'user' ? 'var(--indigo-600, #5546FF)' : 'var(--bg-subtle)'"
              [style.color]="msg.role === 'user' ? '#ffffff' : 'var(--text-primary)'"
              style="max-width: 78%; padding: 12px 14px; border-radius: 10px; font-size: 0.9rem; white-space: pre-wrap;">
              {{ msg.text }}
              @if (msg.role === 'assistant') {
                <div style="margin-top: 6px;">
                  <button
                    type="button"
                    style="background: transparent; border: none; color: var(--text-muted); font-size: 0.75rem; cursor: pointer; padding: 0;"
                    (click)="copyText(msg.text)">
                    Copy
                  </button>
                </div>
              }
            </div>
          }

          @if (loading()) {
            <div style="font-size: 0.84rem; color: var(--text-muted);">ALEX AI is thinking...</div>
          }
          @if (error()) {
            <div style="padding: 10px 12px; border-radius: 6px; background: var(--danger-bg); color: var(--danger-text); font-size: 0.84rem; display: flex; justify-content: space-between; align-items: center;">
              <span>{{ error() }}</span>
              @if (lastPrompt()) {
                <button type="button" class="btn btn-secondary" style="padding: 4px 10px; font-size: 0.76rem;" (click)="retry()">Retry</button>
              }
            </div>
          }
        </div>

        <form (submit)="$event.preventDefault()" style="padding: 14px 18px; border-top: 1px solid var(--border-subtle); display: flex; gap: 10px; align-items: flex-end;">
          <textarea
            rows="1"
            placeholder="Ask ALEX AI... (Enter to send, Shift+Enter for newline)"
            [value]="draft()"
            (input)="draft.set($any($event.target).value)"
            (keydown)="onKeydown($event)"
            style="flex: 1; padding: 10px 12px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font-size: 0.9rem; font-family: inherit; resize: none;"></textarea>
          <button type="button" class="btn btn-primary" [disabled]="loading() || !draft().trim()" (click)="send(draft())">Send</button>
        </form>
      </div>
    </app-dashboard-shell>
  `
})
export class AiWorkspaceComponent {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);

  readonly activeTab = signal('Chat');
  readonly loading = signal(false);
  readonly draft = signal('');
  readonly error = signal<string | null>(null);
  readonly lastPrompt = signal<string | null>(null);
  readonly conversationId = signal<string | null>(null);
  readonly messages = signal<ChatMessage[]>([]);

  readonly suggestedQuestions = computed(() =>
    this.authService.currentUser()?.role === 'TEACHER'
      ? [
          'Draft a 5-question quiz on Binary Search Trees',
          'Create a lesson outline for Java Spring Boot REST APIs',
          'Suggest rubric criteria for a data structures project'
        ]
      : [
          'Explain binary search step by step',
          'How do SQL INNER JOIN and LEFT JOIN differ?',
          'Give me 3 Java OOP practice questions'
        ]
  );

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send(this.draft());
    }
  }

  send(text: string, isRetry = false): void {
    const trimmed = text.trim();
    if (!trimmed || this.loading()) return;
    const history = this.messages().slice(-10);
    if (!isRetry) {
      this.draft.set('');
      this.messages.update((list) => [...list, { role: 'user', text: trimmed }]);
    }
    this.error.set(null);
    this.lastPrompt.set(trimmed);
    this.loading.set(true);

    this.http
      .post<{ reply: string; conversationId: string }>(`${API_BASE_URL}/ai/chat`, {
        message: trimmed,
        conversationId: this.conversationId(),
        history
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.conversationId.set(res.conversationId);
          this.messages.update((list) => [...list, { role: 'assistant', text: res.reply }]);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err.status === 0 ? 'Backend server is unreachable.' : err.error?.error || 'Unable to get AI response.');
        }
      });
  }

  retry(): void {
    const prompt = this.lastPrompt();
    if (prompt) this.send(prompt, true);
  }

  clearChat(): void {
    this.messages.set([]);
    this.conversationId.set(null);
    this.error.set(null);
    this.lastPrompt.set(null);
  }

  copyText(text: string): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
  }
}
