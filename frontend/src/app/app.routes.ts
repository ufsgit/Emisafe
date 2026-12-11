import { Routes } from '@angular/router';
import { authGuard, adminGuard, nonExaminerGuard, adminLandingGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // 1. Public Verification Page (Server-Side Rendered on "/")
  {
    path: '',
    loadComponent: () => import('./public/verify/verify.component').then(m => m.VerifyComponent),
    pathMatch: 'full'
  },

  // 2. Admin Authentication
  {
    path: 'admin/login',
    loadComponent: () => import('./admin/login/login.component').then(m => m.LoginComponent),
    canActivate: [guestGuard]
  },

  // 2b. Print-friendly certificate documents (auth-protected, NO navbar; blocked for examiners)
  {
    path: 'admin/certificates/:id/print',
    loadComponent: () => import('./admin/certificates/certificate-print.component').then(m => m.CertificatePrintComponent),
    canActivate: [authGuard, nonExaminerGuard]
  },
  {
    path: 'admin/certificates/:id/alternate',
    loadComponent: () => import('./admin/certificates/certificate-alternate.component').then(m => m.CertificateAlternateComponent),
    canActivate: [authGuard, nonExaminerGuard]
  },
  {
    path: 'admin/certificates/:id/card',
    redirectTo: 'admin/certificates/:id/alternate',
    pathMatch: 'full'
  },

  // 3. Admin Protected Shell
  {
    path: 'admin',
    loadComponent: () => import('./admin/layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [adminLandingGuard],
        loadComponent: () => import('./admin/candidates/candidates.component').then(m => m.CandidatesComponent)
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./admin/dashboard/dashboard.component').then(m => m.DashboardComponent),
        canActivate: [adminGuard]
      },
      {
        path: 'candidates',
        loadComponent: () => import('./admin/candidates/candidates.component').then(m => m.CandidatesComponent)
      },
      {
        path: 'candidates/:id',
        loadComponent: () => import('./admin/candidates/candidate-detail.component').then(m => m.CandidateDetailComponent),
        canActivate: [nonExaminerGuard]
      },
      {
        path: 'scopes',
        loadComponent: () => import('./admin/scopes/scopes.component').then(m => m.ScopesComponent),
        canActivate: [nonExaminerGuard]
      },
      {
        path: 'certificates',
        loadComponent: () => import('./admin/certificates/certificates.component').then(m => m.CertificatesComponent)
      },
      {
        path: 'reports',
        loadComponent: () => import('./admin/reports/reports.component').then(m => m.ReportsComponent),
        canActivate: [adminGuard]
      },
      {
        path: 'users',
        loadComponent: () => import('./admin/users/users.component').then(m => m.UsersComponent),
        canActivate: [adminGuard]
      },
      {
        path: 'login-history',
        loadComponent: () => import('./admin/login-history/login-history.component').then(m => m.LoginHistoryComponent),
        canActivate: [adminGuard]
      }
    ]
  },

  // Wildcard fallback
  {
    path: '**',
    redirectTo: ''
  }
];
