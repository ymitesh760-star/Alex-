import { Component, OnInit, computed, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { SE_LAB_MODULES, SeModule, AUDIT_MODULES, AuditModuleItem } from './se-lab.data';

interface DrawioPage {
  id: string;
  name: string;
  xml: string;
}

@Component({
  selector: 'app-se-lab',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div style="min-height:100vh; background:var(--bg-page, #0f172a); color:var(--text-primary, #f8fafc); display:flex; flex-direction:column;">
      <header style="padding:16px 24px; border-bottom:1px solid var(--border-strong, rgba(148,163,184,0.2)); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; background:var(--bg-surface, #1e293b);">
        <div>
          <div style="font-size:0.75rem; letter-spacing:0.12em; text-transform:uppercase; color:var(--accent-primary, #6366f1); font-weight:600;">
            ALEX Academic Suite &bull; {{ modules.length }} Modules
          </div>
          <h1 style="margin:2px 0 0; font-size:1.4rem; color:var(--text-primary, #f8fafc);">ALEX Software Engineering Lab</h1>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" (click)="sidebarOpen.set(!sidebarOpen())" class="btn btn-secondary" style="padding:6px 12px; font-size:0.82rem;">
            {{ sidebarOpen() ? 'Hide Sidebar' : 'Show Sidebar' }}
          </button>
          <button type="button" (click)="printPage()" class="btn btn-secondary" style="padding:6px 12px; font-size:0.82rem;">
            Print View
          </button>
          <a routerLink="/dashboard/student" class="btn btn-primary" style="padding:6px 12px; text-decoration:none; font-size:0.82rem;">
            Back to Dashboard
          </a>
        </div>
      </header>

      <div style="display:flex; flex:1; min-height:0; flex-wrap:wrap;">
        @if (sidebarOpen()) {
          <aside style="width:280px; max-width:100%; border-right:1px solid var(--border-strong, rgba(148,163,184,0.2)); padding:16px; background:var(--bg-surface, #1e293b); overflow-y:auto;">
          <input
            type="text"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
            placeholder="Search modules..."
            style="width:100%; padding:8px 10px; margin-bottom:12px; border-radius:var(--radius-sm, 6px); border:1px solid var(--border-strong, rgba(148,163,184,0.25)); background:var(--bg-page, #0f172a); color:var(--text-primary, #f8fafc); font-size:0.85rem;"
          />
          <div style="display:flex; flex-direction:column; gap:6px;">
            @for (m of filteredModules(); track m.id) {
              <button
                type="button"
                (click)="selectModule(m)"
                [style.background]="activeModule().id === m.id ? 'rgba(99,102,241,0.18)' : 'transparent'"
                [style.border-color]="activeModule().id === m.id ? 'var(--accent-primary, #6366f1)' : 'transparent'"
                style="text-align:left; padding:10px 12px; border:1px solid transparent; border-radius:var(--radius-sm, 6px); color:var(--text-primary, #f8fafc); cursor:pointer; display:flex; gap:10px; align-items:flex-start; transition:background 0.15s;"
              >
                <span style="color:var(--accent-primary, #818cf8); font-weight:700; font-size:0.8rem;">{{ m.number }}</span>
                <span style="font-size:0.85rem; line-height:1.3;">{{ m.title }}</span>
              </button>
            }
          </div>
        </aside>
        }

        <main style="flex:1; min-width:280px; padding:24px; overflow-y:auto;">
          <section class="card" style="margin-bottom:20px; width:100%;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
              <div>
                <div style="font-size:0.74rem; text-transform:uppercase; letter-spacing:0.1em; color:var(--accent-primary, #818cf8); font-weight:600;">
                  Project Quality Assessment &amp; Implementation Review
                </div>
                <h2 style="margin:4px 0 0; font-size:1.35rem;">ALEX — Software Engineering Quality Audit</h2>
              </div>
              <span class="badge badge-blue">Audit Date: 2026-11-30</span>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-bottom:14px;">
              <div style="padding:10px 12px; border:1px solid var(--border-strong); border-radius:6px; background:var(--bg-page);">
                <div style="font-size:0.75rem; color:var(--text-secondary);">Overall Average Rating</div>
                <div style="font-size:1.3rem; font-weight:700; color:#818cf8;">8.35 / 10</div>
              </div>
              <div style="padding:10px 12px; border:1px solid var(--border-strong); border-radius:6px; background:var(--bg-page);">
                <div style="font-size:0.75rem; color:var(--text-secondary);">Total Modules</div>
                <div style="font-size:1.3rem; font-weight:700;">{{ auditModules.length }}</div>
              </div>
              <div style="padding:10px 12px; border:1px solid var(--border-strong); border-radius:6px; background:var(--bg-page);">
                <div style="font-size:0.75rem; color:var(--text-secondary);">Passed Modules</div>
                <div style="font-size:1.3rem; font-weight:700; color:#34d399;">12</div>
              </div>
              <div style="padding:10px 12px; border:1px solid var(--border-strong); border-radius:6px; background:var(--bg-page);">
                <div style="font-size:0.75rem; color:var(--text-secondary);">Partial Modules</div>
                <div style="font-size:1.3rem; font-weight:700; color:#fbbf24;">1</div>
              </div>
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              <input type="text" [value]="auditSearch()" (input)="auditSearch.set($any($event.target).value)" placeholder="Search audit modules..." style="padding:6px 10px; border:1px solid var(--border-strong); border-radius:6px; background:var(--bg-page); color:var(--text-primary); font-size:0.82rem; min-width:200px;" />
              @for (st of ['ALL', 'PASS', 'PARTIAL']; track st) {
                <button type="button" class="btn" [class.btn-primary]="auditStatusFilter() === st" [class.btn-secondary]="auditStatusFilter() !== st" style="padding:4px 10px; font-size:0.78rem;" (click)="auditStatusFilter.set(st)">{{ st }}</button>
              }
            </div>

            <div style="overflow-x:auto;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Rating /10</th>
                    <th>Status</th>
                    <th>Evidence</th>
                    <th>Missing / Limitations</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of filteredAuditModules(); track row.module) {
                    <tr (click)="selectedAudit.set(row)" style="cursor:pointer;">
                      <td style="font-weight:600;">{{ row.module }}</td>
                      <td>{{ row.rating }} / 10</td>
                      <td>
                        <span class="badge" [style.background]="row.status === 'PASS' ? 'rgba(52,211,153,0.18)' : 'rgba(251,191,36,0.18)'" [style.color]="row.status === 'PASS' ? '#34d399' : '#fbbf24'">
                          {{ row.status }}
                        </span>
                      </td>
                      <td style="font-size:0.82rem;">{{ row.evidence }}</td>
                      <td style="font-size:0.82rem; color:var(--text-secondary);">{{ row.missing }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (selectedAudit(); as detail) {
              <div style="margin-top:12px; padding:12px; border:1px solid var(--accent-primary, #6366f1); border-radius:6px; background:var(--bg-page);">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong>{{ detail.module }} — {{ detail.rating }}/10 ({{ detail.phase2Status }})</strong>
                  <button type="button" class="btn btn-secondary" style="padding:2px 8px; font-size:0.75rem;" (click)="selectedAudit.set(null)">Close</button>
                </div>
                <p style="margin:6px 0 0; font-size:0.84rem;"><strong>Evidence:</strong> {{ detail.evidence }}</p>
                <p style="margin:4px 0 0; font-size:0.84rem; color:var(--text-secondary);"><strong>Missing:</strong> {{ detail.missing }}</p>
              </div>
            }
          </section>

          @if (activeModule(); as mod) {
            <div style="width:100%;">
              <div style="font-size:0.78rem; text-transform:uppercase; letter-spacing:0.1em; color:var(--accent-primary, #818cf8); font-weight:600;">
                Module {{ mod.number }} &bull; {{ mod.category }}
              </div>
              <h2 style="margin:6px 0 18px; font-size:1.65rem; color:var(--text-primary, #f8fafc);">{{ mod.title }}</h2>

              <section class="card" style="margin-bottom:14px;">
                <h3 style="margin:0 0 6px; font-size:0.95rem; color:var(--accent-primary, #818cf8);">Definition</h3>
                <p style="margin:0; line-height:1.6;">{{ mod.definition }}</p>
              </section>

              <section class="card" style="margin-bottom:14px;">
                <h3 style="margin:0 0 6px; font-size:0.95rem; color:var(--accent-primary, #818cf8);">Purpose</h3>
                <p style="margin:0; line-height:1.6;">{{ mod.purpose }}</p>
              </section>

              <section class="card" style="margin-bottom:14px;">
                <h3 style="margin:0 0 6px; font-size:0.95rem; color:#38bdf8;">ALEX Real-World Example</h3>
                <p style="margin:0; line-height:1.6;">{{ mod.alexExample }}</p>
              </section>

              @if (mod.formula) {
                <section class="card" style="margin-bottom:14px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <h3 style="margin:0; font-size:0.95rem; color:var(--accent-primary, #818cf8);">{{ mod.formulaTitle || 'Formula' }}</h3>
                    <button type="button" (click)="copyFormula(mod.formula!)" class="btn btn-secondary" style="padding:4px 10px; font-size:0.76rem;">
                      {{ copied() ? 'Copied' : 'Copy Formula' }}
                    </button>
                  </div>
                  <code style="display:block; padding:10px; background:var(--bg-page, #0f172a); border-radius:6px; font-size:0.9rem;">{{ mod.formula }}</code>
                  @if (mod.calculationNote) {
                    <p style="margin:8px 0 0; font-size:0.84rem; color:var(--text-secondary, #94a3b8);">{{ mod.calculationNote }}</p>
                  }
                </section>
              }

              <section class="card" style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                  <h3 style="margin:0; font-size:0.95rem; color:var(--accent-primary, #818cf8);">
                    Interactive Diagram Viewer (ALEX_Missing_Diagrams_Software_Developement.drawio)
                  </h3>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" (click)="prevDrawioPage()">&larr; Prev</button>
                    <button type="button" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" (click)="nextDrawioPage()">Next &rarr;</button>
                    <button type="button" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" (click)="zoomOut()">-</button>
                    <button type="button" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" (click)="resetZoom()">{{ zoomPercent() }}%</button>
                    <button type="button" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" (click)="zoomIn()">+</button>
                    <button type="button" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem;" (click)="toggleFullscreen()">
                      {{ isFullscreen() ? 'Exit Fullscreen' : 'Fullscreen' }}
                    </button>
                    <a href="/diagrams/ALEX_Missing_Diagrams_Software_Developement.drawio" download="ALEX_Missing_Diagrams_Software_Developement.drawio" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem; text-decoration:none;">
                      Download .drawio
                    </a>
                    <a href="https://app.diagrams.net/" target="_blank" rel="noopener" class="btn btn-secondary" style="padding:4px 8px; font-size:0.75rem; text-decoration:none;">
                      Open diagrams.net
                    </a>
                  </div>
                </div>

                @if (diagramLoading()) {
                  <div class="skeleton" style="height:260px;"></div>
                } @else if (diagramError()) {
                  <div class="alert alert-error" style="margin:0;">{{ diagramError() }}</div>
                } @else if (drawioPages().length === 0) {
                  <div class="empty-state">No diagram pages found in ALEX_Missing_Diagrams.drawio.</div>
                } @else {
                  <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
                    @for (p of drawioPages(); track p.id) {
                      <button
                        type="button"
                        class="btn"
                        [class.btn-primary]="selectedPage()?.id === p.id"
                        [class.btn-secondary]="selectedPage()?.id !== p.id"
                        style="padding:4px 10px; font-size:0.76rem;"
                        (click)="selectDrawioPage(p)"
                      >
                        {{ p.name }}
                      </button>
                    }
                  </div>
                  <div
                    [style.position]="isFullscreen() ? 'fixed' : 'relative'"
                    [style.inset]="isFullscreen() ? '0' : 'auto'"
                    [style.z-index]="isFullscreen() ? '1000' : 'auto'"
                    [style.height]="isFullscreen() ? '100vh' : '460px'"
                    style="background:#0f172a; border:1px solid var(--border-strong); border-radius:6px; overflow:auto;"
                  >
                    @if (viewerUrl(); as url) {
                      <iframe
                        [src]="url"
                        [style.transform]="'scale(' + (zoomPercent() / 100) + ')'"
                        style="width:100%; height:100%; border:none; transform-origin:top left;"
                        title="Draw.io Diagram Viewer"
                      ></iframe>
                    }
                  </div>
                }
              </section>

              <section class="card" style="margin-bottom:14px;">
                <h3 style="margin:0 0 8px; font-size:0.95rem; color:var(--accent-primary, #818cf8);">Advantages</h3>
                <ul style="margin:0; padding-left:18px; line-height:1.6;">
                  @for (adv of mod.advantages; track adv) {
                    <li>{{ adv }}</li>
                  }
                </ul>
              </section>

              <section class="card" style="margin-bottom:20px;">
                <h3 style="margin:0 0 8px; font-size:0.95rem; color:var(--accent-primary, #818cf8);">Viva Questions &amp; Answers</h3>
                @for (v of mod.viva; track v.q) {
                  <div style="margin-bottom:8px;">
                    <div style="font-weight:600; font-size:0.88rem;">Q: {{ v.q }}</div>
                    <div style="font-size:0.85rem; color:var(--text-secondary, #94a3b8); margin-top:2px;">A: {{ v.a }}</div>
                  </div>
                }
              </section>

              <div style="display:flex; justify-content:space-between; gap:12px;">
                <button type="button" [disabled]="!hasPrev()" (click)="prevModule()" class="btn btn-secondary">
                  &larr; Previous Module
                </button>
                <button type="button" [disabled]="!hasNext()" (click)="nextModule()" class="btn btn-primary">
                  Next Module &rarr;
                </button>
              </div>
            </div>
          }
        </main>
      </div>
    </div>
  `
})
export class SeLabComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly platformId = inject(PLATFORM_ID);

  readonly modules = SE_LAB_MODULES;
  readonly sidebarOpen = signal(true);
  readonly auditModules = AUDIT_MODULES;
  readonly auditSearch = signal('');
  readonly auditStatusFilter = signal('ALL');
  readonly selectedAudit = signal<AuditModuleItem | null>(null);
  readonly filteredAuditModules = computed(() => {
    const q = this.auditSearch().trim().toLowerCase();
    const st = this.auditStatusFilter();
    return this.auditModules.filter((m) => {
      const matchStatus = st === 'ALL' || m.status === st;
      const matchQuery = !q || m.module.toLowerCase().includes(q) || m.evidence.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  });
  readonly searchQuery = signal('');
  readonly activeModule = signal<SeModule>(this.modules[0]);
  readonly copied = signal(false);

  readonly drawioPages = signal<DrawioPage[]>([]);
  readonly selectedPage = signal<DrawioPage | null>(null);
  readonly diagramLoading = signal(false);
  readonly diagramError = signal<string | null>(null);
  readonly zoomPercent = signal(100);
  readonly isFullscreen = signal(false);

  readonly viewerUrl = computed<SafeResourceUrl | null>(() => {
    const page = this.selectedPage();
    if (!page) return null;
    const wrappedXml = `<mxfile>${page.xml}</mxfile>`;
    const url = `https://viewer.diagrams.net/?highlight=0000ff&nav=1&title=${encodeURIComponent(page.name)}#R${encodeURIComponent(wrappedXml)}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.loadDrawioFile();
    }
  }

  loadDrawioFile(): void {
    this.diagramLoading.set(true);
    this.diagramError.set(null);
    this.http.get('/diagrams/ALEX_Missing_Diagrams_Software_Developement.drawio', { responseType: 'text' }).subscribe({
      next: (xmlText) => {
        try {
          const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
          const nodes = Array.from(doc.querySelectorAll('mxfile > diagram'));
          const pages: DrawioPage[] = nodes.map((el, idx) => ({
            id: el.getAttribute('id') || `page-${idx}`,
            name: el.getAttribute('name') || `Page ${idx + 1}`,
            xml: new XMLSerializer().serializeToString(el)
          }));
          this.drawioPages.set(pages);
          if (pages.length > 0) {
            this.selectedPage.set(pages[0]);
          }
        } catch {
          this.diagramError.set('Failed to parse ALEX_Missing_Diagrams.drawio XML.');
        }
        this.diagramLoading.set(false);
      },
      error: () => {
        this.diagramLoading.set(false);
        this.diagramError.set(
          'Diagram source file not found at /diagrams/ALEX_Missing_Diagrams.drawio. Place the .drawio file in alex-frontend/public/diagrams/ to view all pages.'
        );
      }
    });
  }

  selectDrawioPage(page: DrawioPage): void {
    this.selectedPage.set(page);
  }

  prevDrawioPage(): void {
    const pages = this.drawioPages();
    const cur = this.selectedPage();
    if (!cur || pages.length === 0) return;
    const idx = pages.findIndex((p) => p.id === cur.id);
    if (idx > 0) this.selectedPage.set(pages[idx - 1]);
  }

  nextDrawioPage(): void {
    const pages = this.drawioPages();
    const cur = this.selectedPage();
    if (!cur || pages.length === 0) return;
    const idx = pages.findIndex((p) => p.id === cur.id);
    if (idx < pages.length - 1) this.selectedPage.set(pages[idx + 1]);
  }

  zoomIn(): void {
    this.zoomPercent.update((z) => Math.min(200, z + 20));
  }

  zoomOut(): void {
    this.zoomPercent.update((z) => Math.max(40, z - 20));
  }

  resetZoom(): void {
    this.zoomPercent.set(100);
  }

  toggleFullscreen(): void {
    this.isFullscreen.update((v) => !v);
  }

  readonly filteredModules = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.modules;
    return this.modules.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.number.includes(q)
    );
  });

  readonly currentIndex = computed(() =>
    this.modules.findIndex((m) => m.id === this.activeModule().id)
  );
  readonly hasPrev = computed(() => this.currentIndex() > 0);
  readonly hasNext = computed(() => this.currentIndex() < this.modules.length - 1);

  selectModule(m: SeModule): void {
    this.activeModule.set(m);
  }

  prevModule(): void {
    const idx = this.currentIndex();
    if (idx > 0) this.activeModule.set(this.modules[idx - 1]);
  }

  nextModule(): void {
    const idx = this.currentIndex();
    if (idx < this.modules.length - 1) this.activeModule.set(this.modules[idx + 1]);
  }

  copyFormula(text: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    }
  }

  printPage(): void {
    if (typeof window !== 'undefined') window.print();
  }
}
