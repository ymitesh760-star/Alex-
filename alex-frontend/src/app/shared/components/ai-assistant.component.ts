import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../core/config/api.config';
import { AuthService } from '../../core/services/auth.service';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (!open()) {
      <button
        type="button"
        class="btn btn-primary"
        style="position: fixed; right: 16px; bottom: 16px; z-index: 900; border-radius: 999px; padding: 12px 18px; box-shadow: var(--shadow-md);"
        (click)="open.set(true)">
        <span>ALEX AI</span>
      </button>
    }

    @if (open()) {
      <div
        class="card fade-in"
        style="position: fixed; right: 16px; bottom: 16px; width: min(400px, calc(100vw - 24px)); height: min(520px, 75vh); z-index: 900; display: flex; flex-direction: column; padding: 0; overflow: hidden; box-shadow: var(--shadow-md);">
        <div style="flex-shrink: 0; padding: 14px 16px; background: var(--navy-950); color: #fff; display: flex; justify-content: space-between; align-items: center;">
          <div>
            <div style="font-weight: 700; font-size: 0.95rem;">ALEX AI</div>
            <div style="font-size: 0.75rem; color: #94a3b8;">Your Personal Learning Assistant</div>
          </div>
          <div style="display: flex; gap: 6px;">
            <button type="button" class="btn btn-secondary" style="padding: 4px 8px; font-size: 0.74rem;" (click)="clearChat()">Clear</button>
            <button type="button" class="btn btn-secondary" style="padding: 4px 8px; font-size: 0.74rem;" (click)="open.set(false)">Close</button>
          </div>
        </div>

        <div style="flex: 1; min-height: 0; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px;">
          @if (messages().length === 0) {
            <div style="font-size: 0.86rem; color: var(--text-secondary);">
              Ask me about DSA, Java, SQL, exam prep, debugging, or any academic topic.
            </div>
            <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 6px;">
              @for (q of suggestedQuestions(); track q) {
                <button
                  type="button"
                  class="btn btn-secondary"
                  style="justify-content: flex-start; text-align: left; font-size: 0.8rem;"
                  (click)="send(q)">
                  {{ q }}
                </button>
              }
            </div>
          }

          @for (msg of messages(); track $index) {
            <div
              [style.align-self]="msg.role === 'user' ? 'flex-end' : 'flex-start'"
              [style.background]="msg.role === 'user' ? 'var(--blue-600)' : 'var(--bg-subtle)'"
              [style.color]="msg.role === 'user' ? '#ffffff' : 'var(--text-primary)'"
              style="max-width: 85%; padding: 10px 12px; border-radius: 10px; font-size: 0.86rem; white-space: pre-wrap;">
              {{ msg.text }}
              @if (msg.role === 'assistant') {
                <div style="margin-top: 6px; display: flex; gap: 8px;">
                  <button
                    type="button"
                    style="background: transparent; border: none; color: var(--text-muted); font-size: 0.74rem; cursor: pointer; padding: 0;"
                    (click)="copyText(msg.text)">
                    Copy
                  </button>
                </div>
              }
            </div>
          }

          @if (loading()) {
            <div style="font-size: 0.82rem; color: var(--text-muted);">ALEX AI is thinking...</div>
          }
          @if (error()) {
            <div style="padding: 8px 10px; border-radius: 6px; background: var(--danger-bg); color: var(--danger-text); font-size: 0.82rem; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
              <span>{{ error() }}</span>
              @if (lastPrompt()) {
                <button type="button" class="btn btn-secondary" style="padding: 3px 8px; font-size: 0.74rem;" (click)="retry()">Retry</button>
              }
            </div>
          }
        </div>

        <form (submit)="$event.preventDefault()" style="padding: 10px 12px; border-top: 1px solid var(--border-subtle); display: flex; gap: 8px; align-items: flex-end;">
          <textarea
            rows="1"
            placeholder="Ask ALEX AI... (Enter to send, Shift+Enter for newline)"
            [value]="draft()"
            (input)="draft.set($any($event.target).value)"
            (keydown)="onKeydown($event)"
            style="flex: 1; padding: 8px 10px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font-size: 0.86rem; font-family: inherit; resize: none;"></textarea>
          <button type="button" class="btn btn-primary" [disabled]="loading() || !draft().trim()" (click)="send(draft())">Send</button>
        </form>
      </div>
    }
  `
})
export class AiAssistantComponent {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);

  readonly open = signal(false);
  readonly loading = signal(false);
  readonly draft = signal('');
  readonly error = signal<string | null>(null);
  readonly lastPrompt = signal<string | null>(null);
  readonly conversationId = signal<string | null>(null);
  readonly messages = signal<ChatMessage[]>([]);

  readonly suggestedQuestions = computed(() => {
    if (this.authService.currentUser()?.role === 'TEACHER') {
      return [
        'Draft a 5-question quiz on Binary Search Trees',
        'Create a lesson outline for Java Spring Boot REST APIs',
        'Summarize how to grade coding assignments fairly'
      ];
    }
    return [
      'Explain binary search step by step',
      'How do SQL INNER JOIN and LEFT JOIN differ?',
      'Give me 3 Java OOP practice questions'
    ];
  });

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
          this.error.set(
            err.status === 0
              ? 'Backend server is unreachable. Please try again in a moment.'
              : err.error?.error || 'Unable to get a response from ALEX AI.'
          );
        }
      });
  }

  retry(): void {
    const prompt = this.lastPrompt();
    if (prompt) {
      this.send(prompt, true);
    }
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
