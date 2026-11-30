import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';

export interface ClassroomItem {
  id: number;
  name: string;
  code: string;
  teacherName?: string;
  studentCount?: number;
}

export interface AssignmentItem {
  id: number;
  title: string;
  className: string;
  dueDate: string;
  dueAt?: string;
  overdue?: boolean;
  allowLateSubmissions?: boolean;
  maxMarks?: number;
  status?: string;
  grade?: string;
  feedback?: string;
  fileName?: string;
  fileSize?: number;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  className: string;
  createdAt: string;
}

export interface AdminOverview {
  totalStudents: number;
  totalTeachers: number;
  activeClasses: number;
}

@Injectable({ providedIn: 'root' })
export class ClassroomApiService {
  private readonly baseUrl = API_BASE_URL;
  private readonly http = inject(HttpClient);

  getHealth(): Observable<{ status: string; application: string }> {
    return this.http.get<{ status: string; application: string }>(`${this.baseUrl}/health`);
  }

  getStudentClasses(): Observable<ClassroomItem[]> {
    return this.http.get<ClassroomItem[]>(`${this.baseUrl}/student/classes`);
  }

  joinStudentClass(code: string): Observable<ClassroomItem> {
    return this.http.post<ClassroomItem>(`${this.baseUrl}/student/classes/join`, { code });
  }

  getStudentAssignments(): Observable<AssignmentItem[]> {
    return this.http.get<AssignmentItem[]>(`${this.baseUrl}/student/assignments`);
  }

  getStudentAnnouncements(): Observable<AnnouncementItem[]> {
    return this.http.get<AnnouncementItem[]>(`${this.baseUrl}/student/announcements`);
  }

  getTeacherClasses(): Observable<ClassroomItem[]> {
    return this.http.get<ClassroomItem[]>(`${this.baseUrl}/teacher/classes`);
  }

  createTeacherClass(payload: { name: string; description: string }): Observable<ClassroomItem> {
    return this.http.post<ClassroomItem>(`${this.baseUrl}/teacher/classes`, payload);
  }

  getTeacherAssignments(): Observable<AssignmentItem[]> {
    return this.http.get<AssignmentItem[]>(`${this.baseUrl}/teacher/assignments`);
  }

  createTeacherAssignment(payload: {
    classId: number;
    title: string;
    dueDate: string;
    dueTime?: string;
    maxMarks?: number;
    instructions?: string;
    allowLateSubmissions?: boolean;
    status?: string;
  }): Observable<AssignmentItem> {
    return this.http.post<AssignmentItem>(`${this.baseUrl}/teacher/assignments`, payload);
  }

  submitStudentAssignment(assignmentId: number, content: string): Observable<{ id: number; status: string }> {
    return this.http.post<{ id: number; status: string }>(
      `${this.baseUrl}/student/assignments/${assignmentId}/submit`,
      { content }
    );
  }

  submitStudentAssignmentWithFile(assignmentId: number, content: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('content', content);
    formData.append('file', file);
    return this.http.post<any>(`${this.baseUrl}/student/assignments/${assignmentId}/submission`, formData, {
      reportProgress: true,
      observe: 'events'
    });
  }

  downloadStudentSubmission(assignmentId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/student/assignments/${assignmentId}/submission/download`, {
      responseType: 'blob'
    });
  }

  downloadTeacherSubmission(submissionId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/teacher/submissions/${submissionId}/download`, {
      responseType: 'blob'
    });
  }

  getAssignmentSubmissions(assignmentId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/teacher/assignments/${assignmentId}/submissions`);
  }

  gradeSubmission(submissionId: number, grade: number, feedback: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/teacher/submissions/${submissionId}/grade`, { grade, feedback });
  }

  getAdminOverview(): Observable<AdminOverview> {
    return this.http.get<AdminOverview>(`${this.baseUrl}/admin/overview`);
  }

  getAdminUsers(): Observable<Array<{ id: number; fullName: string; email: string; role: string; enabled: boolean }>> {
    return this.http.get<Array<{ id: number; fullName: string; email: string; role: string; enabled: boolean }>>(
      `${this.baseUrl}/admin/users`
    );
  }

  toggleAdminUserStatus(id: number): Observable<{ id: number; enabled: boolean }> {
    return this.http.patch<{ id: number; enabled: boolean }>(`${this.baseUrl}/admin/users/${id}/status`, {});
  }

  updateAdminUserRole(id: number, role: string): Observable<{ id: number; role: string }> {
    return this.http.patch<{ id: number; role: string }>(`${this.baseUrl}/admin/users/${id}/role`, { role });
  }

  getClassroomOverview(classId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/classes/${classId}/overview`);
  }

  uploadClassroomMaterial(classId: string, title: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('file', file);
    return this.http.post<any>(`${this.baseUrl}/classes/${classId}/materials`, formData);
  }
}
