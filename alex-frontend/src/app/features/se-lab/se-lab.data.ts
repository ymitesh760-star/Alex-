export interface SeModule {
  id: string;
  number: string;
  category: string;
  title: string;
  definition: string;
  purpose: string;
  alexExample: string;
  formulaTitle?: string;
  formula?: string;
  calculationNote?: string;
  diagramStatus: string;
  advantages: string[];
  viva: Array<{ q: string; a: string }>;
}

export const SE_LAB_MODULES: SeModule[] = [
  {
    id: 'srs',
    number: '01',
    category: 'Requirements',
    title: 'Software Requirements Specification (SRS)',
    definition: 'A formal document describing functional and non-functional requirements, user roles, system scope, and constraints for a software system.',
    purpose: 'Aligns stakeholders, developers, and testers on exact system behavior before implementation.',
    alexExample: 'ALEX specifies Student, Teacher, and Admin roles, JWT authentication, classroom enrollment by code, assignment publishing with Asia/Kolkata deadlines, multipart file submissions, and Gemini AI assistance.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Clear scope', 'Testable requirements', 'Reduces rework'],
    viva: [{ q: 'Difference between functional and non-functional requirements?', a: 'Functional defines what the system does (e.g., upload PDF); non-functional defines quality attributes (e.g., 25MB limit, JWT security, <2s response).' }]
  },
  {
    id: 'wbs',
    number: '02',
    category: 'Planning',
    title: 'Work Breakdown Structure (WBS)',
    definition: 'A hierarchical decomposition of total project scope into manageable phases and work packages.',
    purpose: 'Organizes team effort, estimation, and progress tracking.',
    alexExample: 'ALEX decomposes into: 1. Auth & Security, 2. Classroom & Enrollment, 3. Assignments & Submissions, 4. Grading & Feedback, 5. Admin & AI, 6. Testing & Deployment.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Clear ownership', 'Accurate estimation', 'Prevents scope creep'],
    viva: [{ q: 'What is a work package?', a: 'The lowest-level deliverable in a WBS that can be estimated, assigned, and tracked.' }]
  },
  {
    id: 'pert',
    number: '03',
    category: 'Scheduling',
    title: 'PERT Network Diagram',
    definition: 'Program Evaluation and Review Technique models task dependencies and probabilistic durations.',
    purpose: 'Identifies the critical path and expected completion time under uncertainty.',
    alexExample: 'Auth (O=2, M=3, P=5 days) -> Classroom (O=2, M=4, P=6) -> Assignments & Submissions (O=4, M=6, P=10).',
    formulaTitle: 'PERT Expected Time',
    formula: 'TE = (O + 4M + P) / 6',
    calculationNote: 'Illustrative assumption: For O=4, M=6, P=10, TE = (4 + 24 + 10) / 6 = 6.33 days.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Handles uncertainty', 'Highlights critical path'],
    viva: [{ q: 'What is the Critical Path?', a: 'The longest path of dependent tasks determining minimum project duration; zero slack.' }]
  },
  {
    id: 'gantt',
    number: '04',
    category: 'Scheduling',
    title: 'Gantt Chart',
    definition: 'A horizontal bar chart illustrating project tasks, start/end dates, durations, and milestones.',
    purpose: 'Visualizes schedule progress and parallel workstreams.',
    alexExample: 'Week 1: Schema & JWT; Week 2: Classrooms & Enrollment; Week 3: File Submissions & Grading; Week 4: AI, Admin & Testing.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Easy to read', 'Shows overlapping tasks', 'Tracks milestones'],
    viva: [{ q: 'What is a milestone?', a: 'A zero-duration checkpoint marking completion of a major phase.' }]
  },
  {
    id: 'dfd',
    number: '05',
    category: 'Analysis',
    title: 'Data Flow Diagrams (DFD)',
    definition: 'Graphical representation of data movement through external entities, processes, and data stores.',
    purpose: 'Clarifies how inputs are transformed and persisted.',
    alexExample: 'Level 0: Student/Teacher/Admin <-> [ALEX System]. Level 1: Student -> [Submit Assignment] -> (submissions table + /tmp/alex-submissions).',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Implementation-independent', 'Clear data boundaries'],
    viva: [{ q: 'What are the 4 DFD symbols?', a: 'External Entity, Process, Data Flow, and Data Store.' }]
  },
  {
    id: 'use-case',
    number: '06',
    category: 'Analysis',
    title: 'Use Case Diagrams',
    definition: 'UML behavioral diagrams showing actors and their interactions with system use cases.',
    purpose: 'Captures user goals across Authentication, Class Management, Learning Content, Assignments & Grading, and Administration.',
    alexExample: 'Actors: Student (Join Class, Upload Submission, View Grade), Teacher (Create Class, Publish Assignment, Grade & Return), Admin (Manage Users, View Overview).',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['User-centric', 'Defines system boundary'],
    viva: [{ q: 'Difference between <<include>> and <<extend>>?', a: '<<include>> is mandatory sub-behavior; <<extend>> is optional/conditional behavior.' }]
  },
  {
    id: 'erd',
    number: '07',
    category: 'Database',
    title: 'Entity Relationship Diagram (ERD)',
    definition: 'Models database entities, attributes, primary/foreign keys, and cardinalities.',
    purpose: 'Guides normalized MySQL schema design.',
    alexExample: 'users (1) -> (N) enrollments (N) <- (1) classes (1) -> (N) assignments (1) -> (N) submissions (unique on assignment_id, student_id).',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Prevents redundancy', 'Enforces referential integrity'],
    viva: [{ q: 'How is duplicate submission prevented in ALEX?', a: 'Unique constraint uk_submissions_assignment_student on (assignment_id, student_id) plus upsert logic.' }]
  },
  {
    id: 'class-diagram',
    number: '08',
    category: 'Design',
    title: 'Class Diagram',
    definition: 'UML structural diagram showing classes, attributes, methods, and relationships.',
    purpose: 'Documents object-oriented backend and frontend architecture.',
    alexExample: 'Entities: User, Classroom, Enrollment, Assignment, Submission; Controllers: StudentController, TeacherWorkflowController, AdminController.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Blueprints code structure', 'Shows coupling'],
    viva: [{ q: 'Why use DTOs instead of exposing JPA entities?', a: 'Prevents over-posting, lazy-loading serialization issues, and leaking internal fields.' }]
  },
  {
    id: 'sequence',
    number: '09',
    category: 'Design',
    title: 'Sequence Diagrams',
    definition: 'UML interaction diagram showing time-ordered message exchanges between objects.',
    purpose: 'Traces exact request/response flows.',
    alexExample: 'Student -> Angular -> JwtInterceptor -> StudentController -> Disk Storage -> SubmissionRepository -> MySQL -> 201 Created.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Reveals race conditions', 'Clarifies transaction order'],
    viva: [{ q: 'Why write the file to disk before saving the DB row?', a: 'So status never becomes SUBMITTED without a stored file; if DB save fails, the file is deleted.' }]
  },
  {
    id: 'collaboration',
    number: '10',
    category: 'Design',
    title: 'Collaboration Diagram',
    definition: 'UML communication diagram emphasizing structural links and numbered message flows between objects.',
    purpose: 'Shows both object relationships and interaction order.',
    alexExample: '1: Teacher -> TeacherWorkflowController.gradeSubmission() -> 2: SubmissionRepository.save() -> 3: MySQL.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Compact view of object links'],
    viva: [{ q: 'How does it differ from a Sequence Diagram?', a: 'Sequence emphasizes time order; Collaboration emphasizes structural links with numbered messages.' }]
  },
  {
    id: 'activity',
    number: '11',
    category: 'Design',
    title: 'Activity Diagrams',
    definition: 'Flowchart-like UML diagram modeling workflows, decisions, and parallel actions.',
    purpose: 'Visualizes business logic such as login, joining a class, file upload validation, and grading.',
    alexExample: 'Select File -> [Size <= 25MB & Allowed Ext?] -> Yes: Upload -> [DB Commit OK?] -> Mark SUBMITTED.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Clear decision branches'],
    viva: [{ q: 'What happens if an assignment is past due?', a: 'If allowLateSubmissions is true, it is marked LATE; otherwise rejected with HTTP 400.' }]
  },
  {
    id: 'state',
    number: '12',
    category: 'Design',
    title: 'State Diagram',
    definition: 'Models the lifecycle states of an entity and valid transitions.',
    purpose: 'Prevents invalid state transitions.',
    alexExample: 'Assignment: DRAFT -> PUBLISHED -> ARCHIVED. Submission: Pending -> SUBMITTED / LATE -> GRADED.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Enforces valid lifecycle rules'],
    viva: [{ q: 'Can a student replace a file after GRADED?', a: 'No, ALEX blocks file replacement once status is GRADED.' }]
  },
  {
    id: 'cocomo',
    number: '13',
    category: 'Estimation',
    title: 'COCOMO Model',
    definition: 'Constructive Cost Model estimates software effort (Person-Months) and development time from KLOC.',
    purpose: 'Provides quantitative effort and staffing estimates.',
    alexExample: 'Assumed input (not measured): 8 KLOC, Organic mode (a=2.4, b=1.05, c=2.5, d=0.38).',
    formulaTitle: 'Basic COCOMO (Organic)',
    formula: 'Effort = a * (KLOC)^b   |   TDEV = c * (Effort)^d',
    calculationNote: 'Illustrative assumption (8 KLOC): Effort = 2.4 * (8)^1.05 = 21.3 PM; TDEV = 2.5 * (21.3)^0.38 = 7.99 months.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Standardized estimation'],
    viva: [{ q: 'What are the 3 COCOMO modes?', a: 'Organic, Semi-detached, and Embedded.' }]
  },
  {
    id: 'object-point',
    number: '14',
    category: 'Estimation',
    title: 'Object Point Estimation',
    definition: 'Estimates effort using counts of screens, reports, and 3GL components weighted by complexity.',
    purpose: 'Useful early in development before LOC is known.',
    alexExample: 'Assumed counts: 8 screens (medium=2) + 3 reports (medium=5) = 31 Object Points. At PROD=13, Effort = 31/13 = 2.38 PM.',
    formulaTitle: 'Object Point Effort',
    formula: 'Effort (PM) = NOP / PROD',
    calculationNote: 'Illustrative assumption only, not measured project effort.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Works before coding starts'],
    viva: [{ q: 'What is NOP?', a: 'New Object Points, adjusted for % reuse.' }]
  },
  {
    id: 'eva',
    number: '15',
    category: 'Tracking',
    title: 'Earned Value Analysis (EVA)',
    definition: 'Measures project performance by comparing Planned Value (PV), Earned Value (EV), and Actual Cost (AC).',
    purpose: 'Detects schedule and cost variances early.',
    alexExample: 'Illustrative example: PV=100, EV=95, AC=90 -> SV=-5, CV=+5, SPI=0.95, CPI=1.06.',
    formulaTitle: 'EVA Formulas',
    formula: 'SV = EV - PV  |  CV = EV - AC  |  SPI = EV / PV  |  CPI = EV / AC',
    calculationNote: 'Illustrative values only, not actual measured project financials.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Objective progress tracking'],
    viva: [{ q: 'What does CPI > 1 mean?', a: 'Project is under budget (getting more value per unit cost).' }]
  },
  {
    id: 'testing',
    number: '16',
    category: 'Quality Assurance',
    title: 'Test Case Design',
    definition: 'Structured specification of preconditions, inputs, steps, and expected results to verify requirements.',
    purpose: 'Ensures regressions and security boundaries are caught automatically.',
    alexExample: '17 JUnit/MockMvc tests in alex-backend: StudentSubmissionFileTest, FacultyGradingWorkflowTest, FacultyEnrollmentTest, AdminAuthorizationTest, AiServiceTest.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Repeatable verification', 'Catches regressions'],
    viva: [{ q: 'Difference between 401 and 403?', a: '401 = unauthenticated/invalid token; 403 = authenticated but lacks role or ownership.' }]
  },
  {
    id: 'deployment',
    number: '17',
    category: 'Architecture',
    title: 'Deployment Diagram',
    definition: 'UML diagram showing physical/runtime nodes and how artifacts are deployed.',
    purpose: 'Documents runtime topology and network boundaries.',
    alexExample: 'Browser (:4200 Angular) --HTTPS/JWT--> Spring Boot (:8080) --> MySQL (:3306 alex_db) + Local Storage (/tmp/alex-submissions).',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Clarifies port and storage boundaries'],
    viva: [{ q: 'Why store uploads outside the source tree?', a: 'Prevents accidental git commits, rebuild wipes, and static web exposure.' }]
  },
  {
    id: 'architecture',
    number: '18',
    category: 'Architecture',
    title: 'Project Architecture',
    definition: 'High-level organization of frontend, backend, security, and persistence layers.',
    purpose: 'Ensures maintainability, separation of concerns, and security.',
    alexExample: 'Angular 21 standalone components + Signals -> JwtInterceptor -> Spring Security 7 filter chain -> Controllers -> Repositories -> MySQL.',
    diagramStatus: 'Diagram not available (.drawio source not found in workspace)',
    advantages: ['Clean separation of concerns', 'Stateless JWT scaling'],
    viva: [{ q: 'How does Angular download protected files?', a: 'Via HttpClient with responseType: "blob" so JwtInterceptor attaches the Bearer token.' }]
  }
];

export interface AuditModuleItem {
  module: string;
  rating: number;
  status: 'PASS' | 'PARTIAL';
  evidence: string;
  missing: string;
  phase2Status: string;
}

export const AUDIT_MODULES: AuditModuleItem[] = [
  { module: 'Authentication', rating: 8.5, status: 'PASS', evidence: 'BCrypt, JwtService fail-fast JWT_SECRET, SecurityConfig, CustomUserDetailsService', missing: 'Live browser login not automated here.', phase2Status: 'Complete' },
  { module: 'Classroom Management', rating: 8.5, status: 'PASS', evidence: 'ClassService studentCount, FacultyEnrollmentTest passed, roster endpoint', missing: 'Live browser click-through not automated.', phase2Status: 'Complete' },
  { module: 'Student Dashboard', rating: 8.0, status: 'PASS', evidence: 'StudentController dueAt/overdue/fileName/grade/feedback, regression test passed', missing: 'No automated Angular e2e test suite.', phase2Status: 'Pending Angular e2e' },
  { module: 'Faculty Dashboard', rating: 8.5, status: 'PASS', evidence: 'Submissions nav fixed, FacultyEnrollmentTest & FacultyGradingWorkflowTest passed', missing: 'Inline PDF/image preview in browser not added.', phase2Status: 'Pending inline preview' },
  { module: 'Assignment Management', rating: 8.5, status: 'PASS', evidence: 'Due Date + Due Time (Asia/Kolkata -> UTC), Max Marks, Late toggle, Draft/Publish', missing: 'Edit assignment UI form not added (backend PUT exists).', phase2Status: 'Pending Edit UI' },
  { module: 'Submission Workflow', rating: 9.0, status: 'PASS', evidence: 'Multipart upload, progress bar, UUID storage, uk_submissions_assignment_student', missing: 'Live browser F5 check pending manual verification.', phase2Status: 'Complete' },
  { module: 'Grading & Feedback', rating: 8.5, status: 'PASS', evidence: 'View Submissions, filters, search, Download, Grade & Return, gradedBy/gradedAt', missing: 'None.', phase2Status: 'Complete' },
  { module: 'Admin Panel', rating: 7.5, status: 'PASS', evidence: 'AdminController overview, user list, self-demotion & last-admin guards', missing: 'Pagination & audit-event table not added.', phase2Status: 'Pending pagination/audit' },
  { module: 'ALEX AI', rating: 8.0, status: 'PARTIAL', evidence: 'Direct Gemini gemini-2.5-flash HTTP 200; AiChatService trims key/model, 503/429', missing: 'Conversation history not persisted in MySQL.', phase2Status: 'Pending DB history' },
  { module: 'Software Engineering Lab', rating: 8.0, status: 'PASS', evidence: '/software-engineering-lab lazy-loaded, 18 modules, Draw.io XML viewer', missing: '.drawio file not yet placed in public/diagrams/.', phase2Status: 'Pending .drawio file' },
  { module: 'UI/UX', rating: 8.0, status: 'PASS', evidence: 'Consistent dark navy + indigo theme, loading/empty/error states', missing: 'Visual mobile/desktop QA pending manual check.', phase2Status: 'Pending visual QA' },
  { module: 'Security', rating: 9.0, status: 'PASS', evidence: 'Stateless JWT, 401/403 separation, DispatcherType.ERROR, nosniff downloads', missing: 'None.', phase2Status: 'Complete' },
  { module: 'Performance', rating: 8.5, status: 'PASS', evidence: 'Lazy-loaded routes reduced initial bundle from 513.41 kB to 391.08 kB', missing: 'None.', phase2Status: 'Complete' }
];
