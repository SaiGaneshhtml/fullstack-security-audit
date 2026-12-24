import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, defer, of } from 'rxjs';
import { apiBase } from '../core/api';
import { DemoLog } from '../core/demo';
import { AuthService } from './auth.service';

export interface AuditLog {
  id: string;
  action: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  ipAddress?: string;
  userAgent?: string;
  status: 'SUCCESS' | 'FAILED';
  details?: { email?: string; error?: string; [key: string]: unknown } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  results: T[];
  page: number;
  limit: number;
  totalPages: number;
  totalResults: number;
}

export interface LogQuery {
  action?: string;
  status?: 'SUCCESS' | 'FAILED';
  user?: string;
  sortBy?: string;
  limit?: number;
  page?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuditService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = `${apiBase()}/audit-logs`;
  private demo: DemoLog | null = null;

  /** In the demo, time moves on: one more visitor arrives. With a real server there is nothing to do. */
  advance(): void { if (this.auth.isDemo) this.demo?.tick(); }

  getLogs(params: LogQuery): Observable<PaginatedResult<AuditLog>> {
    if (this.auth.isDemo) return defer(() => of((this.demo ??= new DemoLog()).query(params)));

    let httpParams = new HttpParams();
    if (params.action) httpParams = httpParams.set('action', params.action);
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.user) httpParams = httpParams.set('user', params.user);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.limit) httpParams = httpParams.set('limit', params.limit.toString());
    if (params.page) httpParams = httpParams.set('page', params.page.toString());

    return this.http.get<PaginatedResult<AuditLog>>(this.apiUrl, { params: httpParams });
  }
}
