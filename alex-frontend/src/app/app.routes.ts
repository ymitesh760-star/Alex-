import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/auth/login.component';
import { StudentRegisterComponent } from './features/auth/student-register.component';
import { TeacherRegisterComponent } from './features/auth/teacher-register.component';
import { ForgotPasswordComponent } from './features/auth/forgot-password.component';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'register/student', component: StudentRegisterComponent },
  { path: 'register/teacher', component: TeacherRegisterComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  {
    path: 'dashboard/student',
    loadComponent: () =>
      import('./features/dashboard/student-dashboard.component').then((m) => m.StudentDashboardComponent),
    canActivate: [authGuard],
    data: { role: 'STUDENT' }
  },
  {
    path: 'dashboard/teacher',
    loadComponent: () =>
      import('./features/dashboard/teacher-dashboard.component').then((m) => m.TeacherDashboardComponent),
    canActivate: [authGuard],
    data: { role: 'TEACHER' }
  },
  {
    path: 'dashboard/admin',
    loadComponent: () =>
      import('./features/dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
    canActivate: [authGuard],
    data: { role: 'ADMIN' }
  },
  {
    path: 'dashboard/classroom/:id',
    loadComponent: () =>
      import('./features/classroom/classroom-detail.component').then((m) => m.ClassroomDetailComponent),
    canActivate: [authGuard]
  },
  {
    path: 'dashboard/assignments',
    loadComponent: () =>
      import('./features/assignments/assignments.component').then((m) => m.AssignmentsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'dashboard/ai',
    loadComponent: () =>
      import('./features/ai/ai-workspace.component').then((m) => m.AiWorkspaceComponent),
    canActivate: [authGuard]
  },
  {
    path: 'software-engineering-lab',
    loadComponent: () =>
      import('./features/se-lab/se-lab.component').then((m) => m.SeLabComponent),
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: 'login' }
];
